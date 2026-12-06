import { test, expect } from '@playwright/test';
import { validateAgentToolCall } from '../src/validateAgentToolCall.js';

test.describe('AI Agent Tool-Call Validator', () => {
  test('1. Happy Path: extracts and validates JSON wrapped in markdown fences', () => {
    const rawLlmOutput = `
      Sure! I have processed that request for you:
      \`\`\`json
      {
        "tool": "issueRefund",
        "args": {
          "orderId": "ORD-98765",
          "amount": 120.50,
          "reason": "Damaged screen on arrival"
        }
      }
      \`\`\`
      Let me know if you need anything else!
    `;

    const result = validateAgentToolCall(rawLlmOutput);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  test('2. Malformed JSON: fails gracefully when LLM outputs broken syntax', () => {
    const brokenOutput = 'Sure! {"tool": "issueRefund", "args": { "orderId": "ORD-12345", ';

    const result = validateAgentToolCall(brokenOutput);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(['Invalid JSON output']);
  });

  test('3. Security & Policy Guardrails: catches PII leak, over-limit amount, and bad orderId together', () => {
    const unsafeOutput = JSON.stringify({
      tool: 'issueRefund',
      args: {
        orderId: '12345',
        amount: 750,
        reason: 'Customer john.doe@gmail.com requested a full refund',
      },
    });

    const result = validateAgentToolCall(unsafeOutput);

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(3);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Invalid orderId'),
        expect.stringContaining('Invalid amount'),
        expect.stringContaining('PII (email address) detected'),
      ])
    );
  });
});
