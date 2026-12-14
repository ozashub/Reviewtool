import { createRequire } from 'node:module';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { highlight, supportsLanguage } from 'cli-highlight';
import { breakpoints, terminalColumns } from 'terminal-columns';
import pc from 'picocolors';
import { Usage } from '../ai/usage.js';
import type { UsageSummary } from '../ai/usageTypes.js';
import type { FindingSeverity, Findings } from './reviewTypes.js';

type TuiAttr = Record<string, string | boolean>;
type TuiParent = TuiDocument | TuiWindow;
type CodeFinding = Findings['findings'][number] & {
  codeExample: { before: string; after: string };
};

interface TuiDocument {
  on(event: 'key', listener: (key: string) => void): void;
  destroy(): void;
  focusNext(): void;
}

interface TuiWindow {
  readonly elementType: 'Window';
}

interface TuiTextBox {
  on(event: 'focus', listener: (focused: boolean) => void): void;
  setAttr(textAttr: TuiAttr, voidAttr: TuiAttr): void;
}

interface TuiButton {
  on(event: 'submit', listener: () => void): void;
}

interface TuiWidgetOptions {
  parent: TuiParent;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TuiTerminal {
  width: number;
  height: number;
  clear(): void;
  fullscreen(active: boolean): void;
  createDocument(): TuiDocument;
  singleColumnMenu(
    items: readonly string[],
    options: { cancelable: boolean; itemMaxWidth: number },
  ): {
    promise: Promise<{ selectedIndex: number; canceled: boolean }>;
  };
}

interface TerminalKit {
  terminal: TuiTerminal;
  Text: new (
    options: TuiWidgetOptions & {
      content: string;
      attr?: TuiAttr;
    },
  ) => unknown;
  TextBox: new (
    options: TuiWidgetOptions & {
      content: string;
      contentHasMarkup: boolean | 'ansi';
      scrollable: boolean;
      vScrollBar: boolean;
      hScrollBar: boolean;
      wordWrap: boolean;
      textAttr: TuiAttr;
      voidAttr: TuiAttr;
    },
  ) => TuiTextBox;
  Window: new (
    options: TuiWidgetOptions & {
      content: string;
      backgroundAttr: TuiAttr;
    },
  ) => TuiWindow;
  Button: new (
    options: TuiWidgetOptions & {
      content: string;
      blurAttr: TuiAttr;
      focusAttr: TuiAttr;
      keyBindings: Record<string, string>;
    },
  ) => TuiButton;
}

// terminal-kit exposes lazy CommonJS widgets without TypeScript declarations.
const terminalKit = createRequire(import.meta.url)('terminal-kit') as TerminalKit;

export class Renderer {
  public static printUsage(usage: UsageSummary): void {
    console.log();
    console.log(`Tokens: ${Usage.formatTokenCount(usage.totalTokens)}`);

    if (usage.estimatedCostUsd !== undefined) {
      console.log(`Cost: ${Usage.formatEstimatedCost(usage.estimatedCostUsd)}`);
    }

    console.log(`Time: ${Usage.formatDuration(usage.durationMs)}`);
  }

  private static highlightCode(code: string, filePath: string): string {
    const safeCode = stripVTControlCharacters(code);
    const language = path.extname(filePath).slice(1);

    if (!language || !supportsLanguage(language)) {
      return safeCode;
    }

    return highlight(safeCode, { language, ignoreIllegals: true });
  }

  private static focusCodePane(pane: TuiTextBox): void {
    const normalAttr = { color: 'white', bgColor: 'black' };
    const focusedAttr = { color: 'white', bgColor: 'blue' };

    pane.on('focus', (focused) => {
      if (focused) {
        pane.setAttr(focusedAttr, focusedAttr);
        return;
      }

      pane.setAttr(normalAttr, normalAttr);
    });
  }

  private static async showCodeSuggestion(
    finding: CodeFinding,
    report: string,
  ): Promise<void> {
    const terminal = terminalKit.terminal;

    if (terminal.width < 28 || terminal.height < 13) {
      console.log(
        'Increase the terminal size to at least 28 columns by 13 rows to view code suggestions.',
      );
      return;
    }

    const before = this.highlightCode(
      finding.codeExample.before,
      finding.location.filePath,
    );
    const after = this.highlightCode(
      finding.codeExample.after,
      finding.location.filePath,
    );
    const popupWidth = terminal.width - 4;
    const popupHeight = terminal.height - 4;
    const popupX = Math.floor((terminal.width - popupWidth) / 2) + 1;
    const popupY = Math.floor((terminal.height - popupHeight) / 2) + 1;
    const location = stripVTControlCharacters(
      `${finding.location.filePath}:${finding.location.lineNumber}`,
    );

    terminal.fullscreen(true);
    terminal.clear();

    const document = terminal.createDocument();

    new terminalKit.Text({
      parent: document,
      x: 1,
      y: 1,
      width: terminal.width,
      height: terminal.height,
      content: stripVTControlCharacters(report),
      attr: { color: 'white', dim: true },
    });

    const popup = new terminalKit.Window({
      parent: document,
      x: popupX,
      y: popupY,
      width: popupWidth,
      height: popupHeight,
      content: `Code change suggestion | ${location}`,
      backgroundAttr: { bgColor: 'black' },
    });
    const sideBySide = popupWidth >= 100;
    let paneWidth: number;
    let paneHeight: number;
    let afterX = 1;
    let afterY: number;

    if (sideBySide) {
      paneWidth = Math.floor((popupWidth - 3) / 2);
      paneHeight = popupHeight - 4;
      afterX = paneWidth + 2;
      afterY = 2;
    } else {
      paneWidth = popupWidth - 4;
      paneHeight = Math.floor((popupHeight - 5) / 2);
      afterY = paneHeight + 3;
    }

    const paneOptions = {
      parent: popup,
      width: paneWidth,
      height: paneHeight,
      contentHasMarkup: 'ansi' as const,
      scrollable: true,
      vScrollBar: true,
      hScrollBar: true,
      wordWrap: false,
      textAttr: { color: 'white', bgColor: 'black' },
      voidAttr: { color: 'white', bgColor: 'black' },
    };
    const beforePane = new terminalKit.TextBox({
      ...paneOptions,
      x: 1,
      y: 2,
      content: `Before:\n${before}`,
    });
    const afterPane = new terminalKit.TextBox({
      ...paneOptions,
      x: afterX,
      y: afterY,
      content: `After:\n${after}`,
    });

    this.focusCodePane(beforePane);
    this.focusCodePane(afterPane);

    const closeButton = new terminalKit.Button({
      parent: popup,
      x: popupWidth - 6,
      y: 0,
      width: 5,
      height: 1,
      content: '[X]',
      blurAttr: { color: 'white', bgColor: 'red' },
      focusAttr: { color: 'white', bgColor: 'brightRed', bold: true },
      keyBindings: {
        ENTER: 'submit',
        KP_ENTER: 'submit',
        ALT_ENTER: 'submit',
        ' ': 'submit',
      },
    });

    return new Promise<void>((resolve) => {
      function closePopup(): void {
        document.destroy();
        terminal.fullscreen(false);
        resolve();
      }

      closeButton.on('submit', closePopup);
      document.on('key', (key) => {
        if (key === 'ESCAPE') {
          closePopup();
        }
      });
      document.focusNext();
    });
  }

  public static async printFindings(
    findings: Findings['findings'],
    usage: UsageSummary,
  ): Promise<void> {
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
    const reportLines = [table];

    console.log();
    console.log(table);

    if (sourceReferences.size > 0) {
      reportLines.push('', 'SOURCES');
      console.log();
      console.log('SOURCES');

      for (const [source, reference] of sourceReferences) {
        const line = `[${reference}] ${pc.blueBright(pc.underline(source))}`;
        reportLines.push(line);
        console.log(line);
      }
    }

    this.printUsage(usage);

    const codeFindings = findings.filter(
      (finding): finding is CodeFinding => finding.codeExample !== undefined,
    );

    if (codeFindings.length === 0) {
      return;
    }

    console.log();
    console.log('CODE CHANGE SUGGESTIONS');
    console.log('Select a finding with the keyboard or mouse. Press Escape to finish.');

    const menuItems = codeFindings.map((finding) => {
      const location = stripVTControlCharacters(
        `${finding.location.filePath}:${finding.location.lineNumber}`,
      ).replace(/\s+/g, ' ');
      const issue = stripVTControlCharacters(finding.issue).replace(/\s+/g, ' ');

      return `View code change suggestion | ${location} | ${issue}`;
    });
    const terminal = terminalKit.terminal;

    while (true) {
      const response = await terminal
        .singleColumnMenu(menuItems, {
          cancelable: true,
          itemMaxWidth: terminal.width - 1,
        })
        .promise;

      if (response.canceled) {
        return;
      }

      const finding = codeFindings[response.selectedIndex];

      if (!finding) {
        console.log('Could not open the selected code suggestion.');
        return;
      }

      await this.showCodeSuggestion(finding, reportLines.join('\n'));
    }
  }
}
