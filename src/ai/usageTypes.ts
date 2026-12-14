export interface UsageSummary {
  totalTokens: number | undefined;
  estimatedCostUsd?: number;
  durationMs: number;
}

export interface UsageDetails {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  cacheWriteTokens: number;
  cacheWrite30mTokens: number;
  cacheWrite12hTokens: number;
  webSearchCalls: number;
}

export interface TokenRates {
  input?: number;
  output?: number;
  cachedInput?: number;
  cacheWrite30m?: number;
  cacheWrite12h?: number;
}

export interface ModelRates {
  short: TokenRates;
  long?: TokenRates;
  contextLimit?: number;
}
