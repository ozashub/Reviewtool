import { execFileSync } from 'node:child_process';

export function getDiff(): string {
  const args = [
    'diff',
    'HEAD',
    '-W',
    '-w',
    '--no-color',
    '--',
    '.',
    ':(exclude)package-lock.json',
    ':(exclude)yarn.lock',
    ':(exclude)pnpm-lock.yaml',
    ':(exclude)dist/*',
  ];

  return execFileSync('git', args, { encoding: 'utf-8' });
}
