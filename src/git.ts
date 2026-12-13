import { execFileSync } from 'node:child_process';
import * as fs from 'fs';

export class Git {
  public static getDiff(): string {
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

  public static ensureValidRepo(): void {
    const isGitRepo = fs.existsSync('.git');
    const hasGitignore = fs.existsSync('.gitignore');

    if (!isGitRepo || !hasGitignore) {
      console.log(
        'Error: Could not find a .git folder or .gitignore file. Please run this from the root directory of your repository.',
      );
      return;
    }
  }
}
