import { FINDING_CATEGORIES } from './reviewTypes.js';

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
          'category',
          'functionName',
          'issue',
          'suggestion',
          'sources',
        ],
        additionalProperties: false,
        properties: {
          category: {
            type: 'string',
            enum: FINDING_CATEGORIES,
          },
          functionName: {
            type: 'string',
            description: 'Exact name of the function or method where the issue occurs.',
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
