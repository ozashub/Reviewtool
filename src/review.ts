import { AI } from './openAI.js';
import { codeAuditInstructions, codeAuditPrompt } from './prompt.js';
import { Git } from './git.js';
import type { Findings } from './reviewTypes.js';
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

  private static printFindings(findings: Findings['findings']): void {
    for (const finding of findings) {
      console.log(
        `${finding.category}: ${finding.issue} at (${finding.functionName})`,
      );
      console.log(`Suggestion: ${finding.suggestion}`);
      if (finding.sources.length > 0) {
        console.log(`Sources: ${finding.sources.join(', ')}`);
      }
      console.log();
    }
  }

  public static async runDiff(): Promise<void> {
    const diff = Git.getDiff().trim();

    if (!diff) {
      console.log('No git changes found to audit.');
      return;
    }

    const userPrompt = `${codeAuditPrompt}\n\n# GIT DIFF TO AUDIT\n\n${diff}`;

    console.log(`Sending git diff to: ${AI.aiModel}`);
    const output = await AI.prompt(userPrompt, codeAuditInstructions);

    if (!output) {
      console.log('Output missing; Function CodeAudit.run');
      return;
    }

    const cleanJson = this.cleanAndReviewJson(output)!;

    const parsed = JSON.parse(cleanJson) as Findings;

    if (!parsed.findings || parsed.findings.length === 0) {
      console.log('No real errors or performance bottlenecks found.');
      return;
    }

    this.printFindings(parsed.findings);
  }

  public static async runAllFiles(): Promise<void> {
    function fixSlashes(paths: string[]): string[] {
      return paths.map((p) => p.replaceAll('\\', '/'));
    }

    Git.ensureValidRepo();

    const ig = ignore();
    ig.add(['.git', 'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']);
    ig.add(fs.readFileSync('.gitignore', 'utf-8'));

    const allowedExtensions = [
      '.ts',
      '.tsx',
      '.js',
      '.jsx',
      '.json',
      '.html',
      '.css',
      '.md',
    ];

    const allFiles: string[] = fs.readdirSync('.', {
      recursive: true,
      encoding: 'utf-8',
    });

    const files = ig
      .filter(fixSlashes(allFiles))
      .filter(
        (item) =>
          fs.statSync(item).isFile() &&
          allowedExtensions.includes(path.extname(item).toLowerCase()),
      );

    if (files.length === 0) {
      console.log(`No matching code files to audit`);
      return;
    }

    const allFilesText = files
      .map(
        (file) => `\n--- FILE: ${file} ---\n${fs.readFileSync(file, 'utf-8')}`,
      )
      .join('\n');

    const userPrompt = `${codeAuditPrompt}\n\n# PROJECT FILES TO AUDIT\n${allFilesText}`;

    console.log(`Sending ${files.length} to ${AI.aiModel}...`);

    const output = await AI.prompt(userPrompt, codeAuditInstructions);
    const cleanJson = this.cleanAndReviewJson(output)!;
    const parsed = JSON.parse(cleanJson) as Findings;

    if (!parsed.findings || parsed.findings.length === 0) {
      console.log('No real errors or performance bottlenecks found.');
      return;
    }

    this.printFindings(parsed.findings);
  }
}
