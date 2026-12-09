import { describe, expect, it } from 'vitest';
import { rubyTextParser } from '../../app/src/domain/language-extensions';
import { languageModuleSchema } from '../../app/src/domain/language-module';
import { japaneseModule } from './index';

describe('japaneseModule', () => {
  it('provides a valid configuration', () => {
    expect(languageModuleSchema.safeParse(japaneseModule.config).success).toBe(true);
  });

  it('provides the furigana parser as its ruby text extension', () => {
    expect(rubyTextParser(japaneseModule.extensions)('食[た]べる')).toEqual([
      { kind: 'ruby', base: '食', reading: 'た' },
      { kind: 'text', text: 'べる' },
    ]);
  });
});
