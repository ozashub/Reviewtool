import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { getCodeAuditPrompt } from '../dist/review/prompt.js';
import { Renderer } from '../dist/review/render.js';

const entryPoint = fileURLToPath(new URL('../dist/main.js', import.meta.url));

test('review help includes the no-code-suggestion option', () => {
  const result = spawnSync(
    process.execPath,
    [entryPoint, 'review', '--help'],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--no-code-suggestion/);
});

test('review exits with a message when no interactive terminal is available', () => {
  const result = spawnSync(process.execPath, [entryPoint, 'review'], {
    encoding: 'utf8',
  });

  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /interactive terminal/i);
});

test('review prompt disables code examples without disabling prose fixes', () => {
  const prompt = getCodeAuditPrompt(false);

  assert.match(prompt, /Do not include codeExample/);
  assert.match(prompt, /Keep prose suggestions/);
});

test('prose-only findings do not show a code suggestion control', async (t) => {
  const output = [];
  t.mock.method(console, 'log', (...values) => output.push(values.join(' ')));

  await Renderer.printFindings(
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

  assert.doesNotMatch(output.join('\n'), /CODE CHANGE SUGGESTIONS/);
});
