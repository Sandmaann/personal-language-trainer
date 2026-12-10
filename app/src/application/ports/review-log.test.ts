import { describe, expectTypeOf, it } from 'vitest';
import type { ReviewLog } from './review-log';

describe('ReviewLog', () => {
  it('offers no update operation and only removing one event for undo (ADR 0012)', () => {
    expectTypeOf<keyof ReviewLog>().toEqualTypeOf<
      'append' | 'listByCard' | 'listSince' | 'remove' | 'watchByCard'
    >();
  });
});
