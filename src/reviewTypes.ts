export const FINDING_CATEGORIES = [
  'Security issue',
  'Logic bug',
  'Performance',
  'Error handling',
] as const;

export interface Findings {
  findings: {
    category: (typeof FINDING_CATEGORIES)[number];
    functionName: string;
    issue: string;
    suggestion: string;
    sources: string[];
  }[];
}
