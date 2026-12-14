#!/usr/bin/env node

import { Command } from 'commander';
import { Review } from './review/review.js';
import { AI } from './ai/openAI.js';
import updateNotifier from 'update-notifier';
import packageJson from '../package.json' with { type: 'json' };

const program = new Command();

program
  .name('reviewtool')
  .description('Automated git code reviewer and commit crafter')
  .version('1.0.0');

program
  .command('key')
  .description('Prints your saved OpenAI API key')
  .action(() => {
    console.log(AI.getApiKey());
  });

program
  .command('review')
  .description('Review current local git diff changes, or all project files')
  .option(
    '-a, --all',
    'Review all files in the repository instead of just the git diff',
  )
  .option('--no-code-suggestion', 'Keep prose fixes but omit code examples')
  .action((options: { all?: boolean; codeSuggestion?: boolean }) => {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      console.log('Review requires an interactive terminal.');
      process.exitCode = 1;
      return;
    }

    if (options.all) {
      return Review.runAllFiles(options.codeSuggestion);
    }
    return Review.runDiff(options.codeSuggestion);
  });

updateNotifier({ pkg: packageJson }).notify();
program.parse();
