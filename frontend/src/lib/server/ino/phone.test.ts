import { describe, expect, it } from 'vitest';
import { normalizePhone } from './phone';

describe('normalizePhone', () => {
  it.each(['771234567', '77 123 45 67', '+221 77 123 45 67', '00221771234567', '77-123.45.67'])(
    'accepts %s',
    (input) => {
      expect(normalizePhone(input)).toBe('+221771234567');
    },
  );

  it.each(['', '331234567', '77123456', '7712345678', '+33612345678', '77abc4567'])(
    'rejects "%s"',
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );
});
