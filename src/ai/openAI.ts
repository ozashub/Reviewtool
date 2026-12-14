import OpenAI from 'openai';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import { performance } from 'node:perf_hooks';
import { stdin as input, stdout as output } from 'node:process';
import { Usage } from './usage.js';
import type { UsageSummary } from './usageTypes.js';

export class AI {
  private static client: OpenAI;
  private static configPath = path.join(os.homedir(), '.reviewtool-key');

  private static proxyUrl =
    process.env.REVIEWTOOL_PROXY_URL ??
    'https://reviewtool-proxy.sunlife453.workers.dev';

  public static aiModel = 'gpt-6.2-sol';

  public static async init(): Promise<void> {
    if (this.client) return;

    let apiKey = this.getApiKey();

    if (!apiKey) {
      console.log('OpenAI API key not found.');
      apiKey = await this.ask('Please enter your OpenAI API key: ');

      if (!apiKey) {
        console.error('No API key entered. Exiting.');
        process.exit(1);
      }

      this.saveApiKey(apiKey);
      console.log(`API key saved to ${this.configPath}\n`);
    }

    this.client = new OpenAI({
      apiKey,
      maxRetries: 3,
      timeout: 240_000,
    });
  }

  private static async ask(question: string): Promise<string> {
    const rl = readline.createInterface({ input, output });
    const answer = await rl.question(question);
    rl.close();
    return answer.trim();
  }

  public static getApiKey(): string {
    if (!fs.existsSync(this.configPath)) return '';
    return fs.readFileSync(this.configPath, 'utf-8').trim();
  }

  private static saveApiKey(apiKey: string): void {
    fs.writeFileSync(this.configPath, apiKey.trim(), {
      mode: 0o600,
    });
  }

  // The key travels in every request, so only https:// is accepted.
  private static proxyBase(): string {
    if (
      !URL.canParse(this.proxyUrl) ||
      new URL(this.proxyUrl).protocol !== 'https:'
    ) {
      console.error(
        'REVIEWTOOL_PROXY_URL must be an https:// address.',
      );
      process.exit(1);
    }

    return this.proxyUrl.replace(/\/+$/, '');
  }

  private static isConnectionReset(error: unknown): boolean {
    while (error instanceof Error) {
      if ('code' in error && error.code === 'ECONNRESET') return true;
      error = error.cause;
    }

    return false;
  }

  public static async prompt(
    userPrompt: string,
    instructions?: string,
    proxy = false,
  ): Promise<{ text: string; usage: UsageSummary }> {
    try {
      return await this.send(userPrompt, instructions, proxy);
    } catch (error) {
      if (proxy || !this.isConnectionReset(error)) {
        throw error;
      }

      const answer = await this.ask(
        'Connection to OpenAI was reset. Retry through the proxy? Whoever runs it can read your API key and code. (y/N) ',
      );

      if (answer.toLowerCase() !== 'y') throw error;

      return this.send(userPrompt, instructions, true);
    }
  }

  private static async send(
    userPrompt: string,
    instructions: string | undefined,
    proxy: boolean,
  ): Promise<{ text: string; usage: UsageSummary }> {
    const base = proxy ? this.proxyBase() : undefined;
    const client = base
      ? this.client.withOptions({ baseURL: `${base}/v1` })
      : this.client;
    const startedAt = performance.now();
    const pricingPromise = Usage.getPricingMarkdown(
      base && `${base}/pricing.md`,
    ).catch(() => {
      console.log('Cost estimate unavailable: pricing page unreachable.');
      return undefined;
    });
    // Streamed because Cloudflare drops a request that stays silent too long.
    const response = await client.responses
      .stream({
        model: this.aiModel,
        reasoning: { effort: 'medium' },
        instructions,
        input: userPrompt,
        tools: [{ type: 'web_search' }],
      })
      .finalResponse();

    if (!response.output_text) {
      console.log('ERROR: AI response missing output_text');
    }

    const usage = response.usage;
    const webSearchCalls = response.output.filter(
      (item) =>
        item.type === 'web_search_call' && item.action.type === 'search',
    ).length;
    const pricing = await pricingPromise;
    let estimatedCostUsd: number | undefined;

    if (usage && pricing) {
      estimatedCostUsd = Usage.estimateApiCost(
        response.model,
        {
          inputTokens: usage.input_tokens,
          outputTokens: usage.output_tokens,
          cachedInputTokens: usage.input_tokens_details.cached_tokens,
          cacheWriteTokens: usage.input_tokens_details.cache_write_tokens,
          cacheWrite30mTokens:
            usage.input_tokens_details.cache_write_tokens_details
              ?.ttl_30m_tokens ?? 0,
          cacheWrite12hTokens:
            usage.input_tokens_details.cache_write_tokens_details
              ?.ttl_12h_tokens ?? 0,
          webSearchCalls,
        },
        pricing,
      );
    }

    return {
      text: response.output_text,
      usage: {
        totalTokens: usage?.total_tokens,
        durationMs: performance.now() - startedAt,
        ...(estimatedCostUsd === undefined ? {} : { estimatedCostUsd }),
      },
    };
  }
}

await AI.init();
