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
  .command('review [paths...]')
  .description('Review the git diff, given files or folders, or all files')
  .option(
    '-a, --all',
    'Review all files in the repository instead of just the git diff',
  )
  .option('--proxy', 'Send through a proxy, for networks that block OpenAI')
  .action((paths: string[], options: { all?: boolean; proxy?: boolean }) => {
    if (paths.length) {
      return Review.runFiles(paths, options.proxy);
    }
    if (options.all) {
      return Review.runFiles(['.'], options.proxy);
    }
    return Review.runDiff(options.proxy);
  });

updateNotifier({ pkg: packageJson }).notify();
program.parse();
