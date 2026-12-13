import { Command } from 'commander';
import { Audit } from './review.js';

const program = new Command();

program
  .name('reviewtool')
  .description('Automated git code reviewer and commit crafter')
  .version('1.0.0');

program
  .command('review')
  .description('Review current local git diff changes')
  .action(Audit.run);

program.parse();
