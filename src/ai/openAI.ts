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

  public static aiModel = 'gpt-6.2-sol';

  public static async init(): Promise<void> {
    if (this.client) return;

    let apiKey = this.getApiKey();

    if (!apiKey) {
      console.log('OpenAI API key not found.');
      const rl = readline.createInterface({ input, output });
      apiKey = (await rl.question('Please enter your OpenAI API key: ')).trim();
      rl.close();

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

  public static getApiKey(): string {
    if (!fs.existsSync(this.configPath)) return '';
    return fs.readFileSync(this.configPath, 'utf-8').trim();
  }

  private static saveApiKey(apiKey: string): void {
    fs.writeFileSync(this.configPath, apiKey.trim(), {
      mode: 0o600,
    });
  }

  public static async prompt(
    userPrompt: string,
    instructions?: string,
  ): Promise<{ text: string; usage: UsageSummary }> {
    const startedAt = performance.now();
    const pricingPromise = Usage.getPricingMarkdown().then(
      undefined,
      (error: unknown) => {
        console.log('Cost estimate unavailable:', error);
        return undefined;
      },
    );
    const response = await this.client.responses.create({
      model: this.aiModel,
      reasoning: { effort: 'medium' },
      instructions,
      input: userPrompt,
      tools: [{ type: 'web_search' }],
    });

    if (!response.output_text) {
      console.log('ERROR: AI response missing output_text');
    }

    const usage = response.usage;
    const webSearchCalls = response.output.filter(
      (item) => item.type === 'web_search_call' && item.action.type === 'search',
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
