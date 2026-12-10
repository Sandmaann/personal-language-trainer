import { describe, expectTypeOf, it } from 'vitest';
import type { ReviewLog } from './review-log';

describe('ReviewLog', () => {
  it('offers no update or delete operation', () => {
    expectTypeOf<keyof ReviewLog>().toEqualTypeOf<
      'append' | 'listByCard' | 'listSince' | 'watchByCard'
    >();
  });
});
