import OpenAI from 'openai';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

export class AI {
  private static client: OpenAI;
  private static configPath = path.join(os.homedir(), '.reviewtool-key');

  public static aiModel = 'gpt-6.2-sol';

  public static async init(): Promise<void> {
    if (this.client) return;

    let apiKey = this.loadApiKey();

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

  private static loadApiKey(): string {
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
  ): Promise<string> {
    const response = await this.client.responses.create({
      model: this.aiModel,
      instructions,
      input: userPrompt,
      tools: [{ type: 'web_search' }],
    });

    if (!response.output_text) {
      console.log('ERROR: AI response missing output_text');
    }

    return response.output_text;
  }
}

await AI.init();
