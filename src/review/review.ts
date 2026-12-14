import { AI } from '../ai/openAI.js';
import { codeAuditInstructions, getCodeAuditPrompt } from './prompt.js';
import { Git } from './git.js';
import type { Findings } from './reviewTypes.js';
import { Renderer } from './render.js';
import { codingExtensions } from './codingExtensions.js';
import ignore from 'ignore';
import fs from 'fs';
import path from 'node:path';

export class Review {
  public static cleanAndReviewJson(json: string): string | undefined {
    const cleanJson = json
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();

    if (!cleanJson.startsWith('{') || !cleanJson.endsWith('}')) {
      console.log('ERROR: Invalid JSON output; Function Review.runAllFiles');
      return;
    }

    return cleanJson;
  }

  public static async runDiff(codeSuggestions = true): Promise<void> {
    const diff = Git.getDiff().trim();

    if (!diff) {
      console.log('No git changes found to audit.');
      return;
    }

    const userPrompt = `${getCodeAuditPrompt(codeSuggestions)}\n\n# GIT DIFF TO AUDIT\n\n${diff}`;

    console.log(`Sending git diff to: ${AI.aiModel}`);
    const result = await AI.prompt(userPrompt, codeAuditInstructions);

    if (!result.text) {
      console.log('Output missing; Function CodeAudit.run');
      Renderer.printUsage(result.usage);
      return;
    }

    const cleanJson = this.cleanAndReviewJson(result.text)!;

    const parsed = JSON.parse(cleanJson) as Findings;

    if (!parsed.findings || parsed.findings.length === 0) {
      console.log('No real errors or performance bottlenecks found.');
      Renderer.printUsage(result.usage);
      return;
    }

    await Renderer.printFindings(parsed.findings, result.usage);
  }

  public static async runAllFiles(codeSuggestions = true): Promise<void> {
    function fixSlashes(paths: string[]): string[] {
      return paths.map((p) => p.replaceAll('\\', '/'));
    }

    Git.ensureValidRepo();

    const ig = ignore();
    ig.add(['.git', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']);
    ig.add(fs.readFileSync('.gitignore', 'utf-8'));

    const allFiles: string[] = fs.readdirSync('.', {
      recursive: true,
      encoding: 'utf-8',
    });

    const files = ig
      .filter(fixSlashes(allFiles))
      .filter(
        (item) =>
          fs.statSync(item).isFile() &&
          codingExtensions.includes(path.extname(item).toLowerCase()),
      );

    if (files.length === 0) {
      console.log(`No matching code files to audit`);
      return;
    }

    const allFilesText = files
      .map((file) => {
        const content = fs.readFileSync(file, 'utf-8');
        const lines = content.split(/\r\n|\n|\r/);

        if (content.endsWith('\n') || content.endsWith('\r')) {
          lines.pop();
        }

        const numberedLines = lines
          .map((line, index) => `${index + 1} | ${line}`)
          .join('\n');

        return `\n--- FILE: ${file} ---\n${numberedLines}`;
      })
      .join('\n');

    const userPrompt = `${getCodeAuditPrompt(codeSuggestions)}\n\n# PROJECT FILES TO AUDIT\n${allFilesText}`;

    console.log(`Sending ${files.length} files to ${AI.aiModel}...`);

    const result = await AI.prompt(userPrompt, codeAuditInstructions);
    const cleanJson = this.cleanAndReviewJson(result.text)!;
    const parsed = JSON.parse(cleanJson) as Findings;

    if (!parsed.findings || parsed.findings.length === 0) {
      console.log('No real errors or performance bottlenecks found.');
      Renderer.printUsage(result.usage);
      return;
    }

    await Renderer.printFindings(parsed.findings, result.usage);
  }
}
