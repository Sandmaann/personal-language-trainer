import { describe, expect, it } from 'vitest';
import { timestampSchema, uuidSchema } from '../../domain/record';
import { createSystemClock } from './clock';
import { createCryptoIdGenerator, type IdCrypto } from './id-generator';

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

  it('builds a version 4 UUID from random bytes when randomUUID is missing', () => {
    // Outside a secure context (plain HTTP on the LAN) browsers have no randomUUID.
    const fixedBytes: IdCrypto = {
      getRandomValues: <T extends ArrayBufferView | null>(array: T): T => {
        if (array instanceof Uint8Array) {
          array.set(Array.from({ length: 16 }, (_, index) => 0xf0 + index));
        }
        return array;
      },
    };

    const id = createCryptoIdGenerator(fixedBytes).newId();

    expect(id).toBe('f0f1f2f3-f4f5-46f7-b8f9-fafbfcfdfeff');
    expect(uuidSchema.safeParse(id).success).toBe(true);
  });

  it('creates distinct valid UUIDs without randomUUID', () => {
    const ids = createCryptoIdGenerator({
      getRandomValues: (array) => crypto.getRandomValues(array),
    });
    const first = ids.newId();

    expect(uuidSchema.safeParse(first).success).toBe(true);
    expect(ids.newId()).not.toBe(first);
  });

  it('prefers randomUUID where the browser offers it', () => {
    const ids = createCryptoIdGenerator({
      getRandomValues: () => {
        throw new Error('not expected');
      },
      randomUUID: () => '00000000-0000-4000-8000-000000000000',
    });

    expect(ids.newId()).toBe('00000000-0000-4000-8000-000000000000');
  });

  it('calls randomUUID on the crypto object, as browsers require', () => {
    // Browsers throw "Illegal invocation" when randomUUID runs detached from crypto.
    const cryptoApi: IdCrypto = {
      getRandomValues: (array) => array,
      randomUUID(this: unknown) {
        if (this !== cryptoApi) {
          throw new TypeError('Illegal invocation');
        }
        return '00000000-0000-4000-8000-000000000001';
      },
    };

    expect(createCryptoIdGenerator(cryptoApi).newId()).toBe('00000000-0000-4000-8000-000000000001');
  });
});
