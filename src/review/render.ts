import { breakpoints, terminalColumns } from 'terminal-columns';
import pc from 'picocolors';
import { Usage } from '../ai/usage.js';
import type { UsageSummary } from '../ai/usageTypes.js';
import type { FindingSeverity, Findings } from './reviewTypes.js';

export class Renderer {
  public static printUsage(usage: UsageSummary): void {
    console.log();
    console.log(`Tokens: ${Usage.formatTokenCount(usage.totalTokens)}`);

    if (usage.estimatedCostUsd !== undefined) {
      console.log(`Cost: ${Usage.formatEstimatedCost(usage.estimatedCostUsd)}`);
    }

    console.log(`Time: ${Usage.formatDuration(usage.durationMs)}`);
  }

  public static printFindings(
    findings: Findings['findings'],
    usage: UsageSummary,
  ): void {
    const width = process.stdout.columns ?? 80;
    const colorSeverity: Record<FindingSeverity, (text: string) => string> = {
      High: (text) => pc.red(pc.bold(text)),
      Medium: (text) => pc.yellow(pc.bold(text)),
      Low: (text) => pc.green(pc.bold(text)),
    };

    function formatLocation(finding: Findings['findings'][number]): string {
      const pathAndLine = `${finding.location.filePath}:${finding.location.lineNumber}`;
      const styledLocation = pc.blueBright(pc.underline(pathAndLine));

      if (finding.location.side === 'old') {
        return `old: ${styledLocation}`;
      }

      return styledLocation;
    }

    const sourceReferences = new Map<string, number>();
    const rows = [
      ['SEVERITY / LOCATION', 'ISSUE', 'FIX', 'SOURCES'].map((heading) =>
        pc.bold(heading),
      ),
      ...findings.map((finding) => {
        const sourceNumbers = finding.sources.map((source) => {
          let reference = sourceReferences.get(source);

          if (!reference) {
            reference = sourceReferences.size + 1;
            sourceReferences.set(source, reference);
          }

          return `[${reference}]`;
        });

        let sources = sourceNumbers.join(' ');

        if (!sources) {
          sources = 'Code only';
        }

        return [
          `${colorSeverity[finding.severity](finding.severity.toUpperCase())}\nCategory: ${finding.category}\nFunction: ${finding.functionName}\nLocation: ${formatLocation(finding)}`,
          finding.issue,
          finding.suggestion,
          sources,
        ];
      }),
    ];

    const layout = breakpoints({
      '>= 120': {
        columns: [
          { width: '25%', paddingRight: 2, paddingBottom: 1 },
          { width: '24%', paddingRight: 2, paddingBottom: 1 },
          { width: '36%', paddingRight: 2, paddingBottom: 1 },
          { width: '9%', paddingBottom: 1 },
        ],
        stdoutColumns: width,
      },
      '>= 0': {
        columns: [
          { width: '100%', paddingBottom: 1 },
          { width: '100%', paddingBottom: 1 },
          { width: '100%', paddingBottom: 1 },
          { width: '100%', paddingBottom: 1 },
        ],
        stdoutColumns: width,
      },
    })(width);

    const table = terminalColumns(rows, layout);
    console.log();
    console.log(table);

    if (sourceReferences.size > 0) {
      console.log();
      console.log('SOURCES');

      for (const [source, reference] of sourceReferences) {
        const line = `[${reference}] ${pc.blueBright(pc.underline(source))}`;
        console.log(line);
      }
    }

    this.printUsage(usage);
  }
}
