import type { ModelRates, TokenRates, UsageDetails } from './usageTypes.js';

export class Usage {
  private static readonly pricingUrl =
    'https://developers.openai.com/api/docs/pricing.md';
  private static readonly tokensPerMillion = 1_000_000;

  public static async getPricingMarkdown(): Promise<string | undefined> {
    const response = await fetch(this.pricingUrl);

    if (!response.ok) {
      console.log(
        `Cost estimate unavailable: OpenAI pricing page returned HTTP ${response.status}.`,
      );
      return;
    }

    return response.text();
  }

  private static parseTableRow(line: string): string[] {
    return line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  }

  private static parsePrice(value: string | undefined): number | undefined {
    if (!value) {
      return undefined;
    }

    if (value.toLowerCase() === 'free') {
      return 0;
    }

    const match = value.match(/^\$([\d,.]+)/);
    const price = match?.[1];

    if (price === undefined) {
      return;
    }

    return Number(price.replace(/,/g, ''));
  }

  private static matchesModel(model: string, listedModel: string): boolean {
    const listedName = listedModel.replace(/\s*\([^)]*\)\s*$/, '').trim();

    if (model === listedName) {
      return true;
    }

    const snapshot = model.match(/^(.+)-\d{4}-\d{2}-\d{2}$/);
    return snapshot?.[1] === listedName;
  }

  private static parseModelRates(
    headers: string[],
    values: string[],
    pricing: string,
  ): ModelRates | undefined {
    const hasLongContextRates = headers.includes('long context input');
    const short: TokenRates = {};
    const long: TokenRates = {};
    const fields: [keyof TokenRates, string][] = [
      ['input', 'input'],
      ['output', 'output'],
      ['cachedInput', 'cached input'],
      ['cacheWrite30m', '30m write'],
      ['cacheWrite12h', '12h write'],
    ];

    for (const [field, label] of fields) {
      let shortLabel = label;

      if (hasLongContextRates) {
        shortLabel = `short context ${label}`;
      }

      const shortIndex = headers.indexOf(shortLabel);

      if (shortIndex !== -1) {
        short[field] = this.parsePrice(values[shortIndex]);
      }

      if (hasLongContextRates) {
        const longIndex = headers.indexOf(`long context ${label}`);

        if (longIndex !== -1) {
          long[field] = this.parsePrice(values[longIndex]);
        }
      }
    }

    if (short.input === undefined || short.output === undefined) {
      return undefined;
    }

    if (!hasLongContextRates) {
      return { short };
    }

    const contextLimit = pricing.match(
      /Short context:\s*[≤<]\s*([\d,]+)K input tokens/i,
    );
    const limit = contextLimit?.[1];

    if (limit === undefined) {
      console.log(
        'Cost estimate unavailable: OpenAI pricing page has no recognized context limit.',
      );
      return;
    }

    return {
      short,
      long,
      contextLimit: Number(limit.replace(/,/g, '')) * 1_000,
    };
  }

  private static findModelRates(
    model: string,
    pricing: string,
  ): ModelRates | undefined {
    const standardStart = pricing.indexOf('### Standard pricing data');
    const fastStart = pricing.indexOf('### Fast pricing data', standardStart);

    if (standardStart === -1 || fastStart === -1) {
      console.log(
        'Cost estimate unavailable: OpenAI pricing page has no recognized Standard section.',
      );
      return;
    }

    const lines = pricing.slice(standardStart, fastStart).split(/\r?\n/);

    for (let index = 0; index < lines.length; index++) {
      const headerLine = lines[index];

      if (!headerLine?.startsWith('|')) {
        continue;
      }

      const headers = this.parseTableRow(headerLine).map((header) =>
        header.toLowerCase(),
      );
      const separator = lines[index + 1];

      if (headers[0] !== 'model' || !separator?.startsWith('| ---')) {
        continue;
      }

      for (let row = index + 2; row < lines.length; row++) {
        const rowLine = lines[row];

        if (!rowLine?.startsWith('|')) {
          break;
        }

        const values = this.parseTableRow(rowLine);
        const listedModel = values[0];

        if (listedModel && this.matchesModel(model, listedModel)) {
          return this.parseModelRates(headers, values, pricing);
        }
      }
    }

    return undefined;
  }

  private static getWebSearchRate(pricing: string): number | undefined {
    for (const line of pricing.split(/\r?\n/)) {
      const [tool, details, price] = this.parseTableRow(line);

      if (
        tool !== 'Web search' ||
        !details?.startsWith('Web search (incl. images)')
      ) {
        continue;
      }

      const match = price?.match(/\$([\d,.]+)\s*\/\s*1k calls/i);
      const rate = match?.[1];

      if (rate === undefined) {
        return;
      }

      return Number(rate.replace(/,/g, ''));
    }

    return undefined;
  }

  public static estimateApiCost(
    model: string,
    usage: UsageDetails,
    pricing: string,
  ): number | undefined {
    const modelRates = this.findModelRates(model, pricing);

    if (!modelRates) {
      return undefined;
    }

    let rates = modelRates.short;

    if (
      modelRates.long &&
      modelRates.contextLimit !== undefined &&
      usage.inputTokens > modelRates.contextLimit
    ) {
      rates = modelRates.long;
    }

    const knownCacheWrites =
      usage.cacheWrite30mTokens + usage.cacheWrite12hTokens;

    if (
      usage.inputTokens < usage.cachedInputTokens + usage.cacheWriteTokens ||
      knownCacheWrites !== usage.cacheWriteTokens ||
      rates.input === undefined ||
      rates.output === undefined ||
      (usage.cachedInputTokens > 0 && rates.cachedInput === undefined) ||
      (usage.cacheWrite30mTokens > 0 && rates.cacheWrite30m === undefined) ||
      (usage.cacheWrite12hTokens > 0 && rates.cacheWrite12h === undefined)
    ) {
      return undefined;
    }

    const uncachedInputTokens =
      usage.inputTokens - usage.cachedInputTokens - usage.cacheWriteTokens;
    const inputCost =
      (uncachedInputTokens * rates.input +
        usage.cachedInputTokens * (rates.cachedInput ?? 0) +
        usage.cacheWrite30mTokens * (rates.cacheWrite30m ?? 0) +
        usage.cacheWrite12hTokens * (rates.cacheWrite12h ?? 0)) /
      this.tokensPerMillion;
    const outputCost =
      (usage.outputTokens * rates.output) / this.tokensPerMillion;
    let webSearchRate: number | undefined = 0;

    if (usage.webSearchCalls > 0) {
      webSearchRate = this.getWebSearchRate(pricing);
    }

    if (webSearchRate === undefined) {
      return undefined;
    }

    return (
      inputCost + outputCost + (usage.webSearchCalls * webSearchRate) / 1_000
    );
  }

  public static formatTokenCount(tokens: number | undefined): string {
    if (tokens === undefined) {
      return 'unavailable';
    }

    if (tokens < 1_000) {
      return tokens.toString();
    }

    return `${(tokens / 1_000).toFixed(1)}k`;
  }

  public static formatEstimatedCost(cost: number): string {
    let decimalPlaces = 2;

    if (cost < 0.01) {
      decimalPlaces = 4;
    }

    return `~$${cost.toFixed(decimalPlaces)}`;
  }

  public static formatDuration(durationMs: number): string {
    const totalSeconds = Math.floor(durationMs / 1_000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    let secondLabel = 'seconds';

    if (seconds === 1) {
      secondLabel = 'second';
    }

    if (minutes === 0) {
      return `${seconds} ${secondLabel}`;
    }

    let minuteLabel = 'minutes';

    if (minutes === 1) {
      minuteLabel = 'minute';
    }

    return `${minutes} ${minuteLabel}, ${seconds} ${secondLabel}`;
  }
}
