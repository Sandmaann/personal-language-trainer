import { describe, expect, it } from 'vitest';
import { timestampSchema, uuidSchema } from '../../domain/record';
import { createSystemClock } from './clock';
import { createCryptoIdGenerator } from './id-generator';

describe('system adapters', () => {
  it('returns the current time as an ISO 8601 timestamp', () => {
    const before = Date.now();
    const now = createSystemClock().now();

    expect(timestampSchema.safeParse(now).success).toBe(true);
    expect(Date.parse(now)).toBeGreaterThanOrEqual(before);
  });

  it('creates distinct UUIDs', () => {
    const ids = createCryptoIdGenerator();
    const first = ids.newId();

    expect(uuidSchema.safeParse(first).success).toBe(true);
    expect(ids.newId()).not.toBe(first);
  });
});
