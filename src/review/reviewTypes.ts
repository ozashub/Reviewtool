export const FINDING_CATEGORIES = [
  'Security issue',
  'Logic bug',
  'Performance',
  'Error handling',
] as const;

export const FINDING_SEVERITIES = ['High', 'Medium', 'Low'] as const;

export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

export interface Findings {
  findings: {
    severity: FindingSeverity;
    category: (typeof FINDING_CATEGORIES)[number];
    functionName: string;
    location: {
      filePath: string;
      lineNumber: number;
      side: 'current' | 'new' | 'old';
    };
    issue: string;
    suggestion: string;
    codeExample?: {
      before: string;
      after: string;
    };
    sources: string[];
  }[];
}
