import { AI } from './openAI.js';
import { codeAuditInstructions, codeAuditPrompt } from './prompt.js';
import { getDiff } from './git.js';
import type { Findings } from './reviewTypes.js';


export class Audit {
  public static async run(): Promise<void> {
    const diff = getDiff().trim()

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

    const cleanJson = output
      .replace(/^```json\s*/i, '')
      .replace(/```\s*$/, '')
      .trim();

    if (!cleanJson.startsWith('{') || !cleanJson.endsWith('}')) {
      console.log('ERROR: Invalid JSON output; Function CodeAudit.run');
      return;
    }

    const parsed = JSON.parse(cleanJson) as Findings;

    if (!parsed.findings || parsed.findings.length === 0) {
      console.log('No real errors or performance bottlenecks found.');
      return;
    }

    for (const finding of parsed.findings) {
      console.log(`${finding.category}: ${finding.issue} at (${finding.functionName})`);
      console.log(`Suggestion: ${finding.suggestion}\n`);
    }
  }
}
