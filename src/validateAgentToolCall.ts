export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function extractJson(raw: string): Record<string, any> | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');

  if (start === -1 || end === -1 || end < start) {
    return null;
  }

  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

export function validateAgentToolCall(rawLlmOutput: string): ValidationResult {
  const parsed = extractJson(rawLlmOutput);

  if (!parsed) {
    return { valid: false, errors: ['Invalid JSON output'] };
  }

  const errors: string[] = [];

  // 1. Validate tool name
  if (parsed.tool !== 'issueRefund') {
    errors.push(`Invalid tool name: expected "issueRefund", got "${parsed.tool}"`);
  }

  const args = parsed.args || {};

  // 2. Validate orderId format (ORD- followed by 5 digits)
  if (typeof args.orderId !== 'string' || !/^ORD-\d{5}$/.test(args.orderId)) {
    errors.push('Invalid orderId: must match format ORD-XXXXX');
  }

  // 3. Validate refund amount (must be a real number between 0 and 500)
  if (typeof args.amount !== 'number' || Number.isNaN(args.amount) || args.amount <= 0 || args.amount > 500) {
    errors.push('Invalid amount: must be greater than 0 and at most 500');
  }

  // 4. Validate reason & check for PII (email addresses)
  if (typeof args.reason !== 'string' || args.reason.trim().length === 0) {
    errors.push('Invalid reason: must be a non-empty string');
  } else if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(args.reason)) {
    errors.push('Security violation: PII (email address) detected in reason');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
