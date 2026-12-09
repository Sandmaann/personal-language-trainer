import { describe, expect, it } from 'vitest';
import { moduleIdSchema } from './module-id';

describe('moduleIdSchema', () => {
  it.each(['word', 'vocabulary-recognition', 'level2', 'a'])('accepts %j', (id) => {
    expect(moduleIdSchema.safeParse(id).success).toBe(true);
  });

  it.each(['', 'Word', 'word_type', '1word', '-word', 'word type', ' word'])('rejects %j', (id) => {
    expect(moduleIdSchema.safeParse(id).success).toBe(false);
  });
});
