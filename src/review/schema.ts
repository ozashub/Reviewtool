import { FINDING_CATEGORIES, FINDING_SEVERITIES } from './reviewTypes.js';

export const outputJson = {
  $schema: 'http://json-schema.org',
  title: 'CodeAuditReport',
  type: 'object',
  required: ['findings'],
  additionalProperties: false,
  properties: {
    findings: {
      type: 'array',
      description:
        'Only high-confidence, verified defects, missing error paths, and measurable performance bottlenecks. Empty array if none exist.',
      items: {
        type: 'object',
        required: [
          'severity',
          'category',
          'functionName',
          'location',
          'issue',
          'suggestion',
          'sources',
        ],
        additionalProperties: false,
        properties: {
          severity: {
            type: 'string',
            enum: FINDING_SEVERITIES,
            description: 'Impact level: High, Medium, or Low.',
          },
          category: {
            type: 'string',
            enum: FINDING_CATEGORIES,
          },
          functionName: {
            type: 'string',
            description:
              'Exact name of the function or method where the issue occurs, or "NONE" when it is at module scope.',
          },
          location: {
            type: 'object',
            required: ['filePath', 'lineNumber', 'side'],
            additionalProperties: false,
            properties: {
              filePath: {
                type: 'string',
                description: 'Repository-relative path of the affected file.',
              },
              lineNumber: {
                type: 'integer',
                minimum: 1,
                description: 'One-based line number of the affected code.',
              },
              side: {
                type: 'string',
                enum: ['current', 'new', 'old'],
                description:
                  'Use current for all-files reviews, new for current diff lines, and old for deleted diff lines.',
              },
            },
          },
          issue: {
            type: 'string',
            description:
              'Concise, factual statement of what is broken or slow (e.g., "Array.find() inside loop is slow").',
          },
          suggestion: {
            type: 'string',
            description:
              'Minimal, actionable fix written in plain prose—NO code blocks—strictly matching the developer style.',
          },
          codeExample: {
            type: 'object',
            description:
              'Include for concrete code changes when the supplied source contains the affected lines. Omit only for prose-only fixes or insufficient source context.',
            required: ['before', 'after'],
            additionalProperties: false,
            properties: {
              before: {
                type: 'string',
                description:
                  'Required for concrete code changes when the supplied source contains the affected lines. Copy the minimal relevant code without diff markers or line labels. Include surrounding imports only when needed to show their placement.',
              },
              after: {
                type: 'string',
                description:
                  "The smallest source-grounded code change that fixes the issue and matches the file's code, module, and import conventions. Keep new imports at module scope.",
              },
            },
          },
          sources: {
            type: 'array',
            description:
              'Primary-source URLs supporting external claims; empty for findings supported by code alone.',
            items: {
              type: 'string',
              format: 'uri',
            },
          },
        },
      },
    },
  },
};
