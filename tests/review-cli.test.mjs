import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { codeAuditInstructions, codeAuditPrompt } from '../dist/review/prompt.js';
import { Renderer } from '../dist/review/render.js';
import { outputJson } from '../dist/review/schema.js';

const entryPoint = fileURLToPath(new URL('../dist/main.js', import.meta.url));

test('review help does not include a code-suggestion option', () => {
  const result = spawnSync(
    process.execPath,
    [entryPoint, 'review', '--help'],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /code-suggestion/i);
});

test('review prompts require prose fixes and the schema excludes code examples', () => {
  assert.match(codeAuditInstructions, /Never include code examples or code blocks/);
  assert.match(codeAuditPrompt, /Do not include source code, examples, or code blocks/);

  const findingProperties = outputJson.properties.findings.items.properties;
  assert.equal('suggestion' in findingProperties, true);
  assert.equal('codeExample' in findingProperties, false);
});

test('findings table keeps prose suggestions without interactive controls', (t) => {
  const output = [];
  t.mock.method(console, 'log', (...values) => output.push(values.join(' ')));

  Renderer.printFindings(
    [
      {
        severity: 'Low',
        category: 'Logic bug',
        functionName: 'run',
        location: { filePath: 'src/example.ts', lineNumber: 1, side: 'current' },
        issue: 'The condition uses the wrong value.',
        suggestion: 'Compare the intended value.',
        sources: [],
      },
    ],
    { totalTokens: 0, durationMs: 0 },
  );

  const report = output.join('\n');
  assert.match(report, /FIX/);
  assert.match(report, /Compare the intended value\./);
  assert.doesNotMatch(report, /CODE CHANGE SUGGESTIONS|View code change suggestion/);
});
