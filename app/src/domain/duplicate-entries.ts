import { isDeletedEntry, type Entry } from './entry';
import type { RubySegment } from './language-extensions';
import type { EntryType } from './language-module';

/** Strong: same main field including reading. Light: only part of it matches. */
export type DuplicateLevel = 'strong' | 'light';

export interface DuplicateMatch {
  entryId: string;
  level: DuplicateLevel;
}

/**
 * Fields compared for duplicates: the main field is the first required target-language field
 * (word, sentence, kanji), the answer field the first required source-language field.
 */
export function duplicateKeyFields(entryType: EntryType): { main?: string; answer?: string } {
  const firstRequired = (language: 'target' | 'source') =>
    entryType.fields.find((field) => field.required && field.language === language)?.id;
  const main = firstRequired('target');
  const answer = firstRequired('source');
  return { ...(main && { main }), ...(answer && { answer }) };
}

const withoutSpaces = (text: string) => text.replace(/\s+/gu, '');

const baseText = (segments: readonly RubySegment[]) =>
  segments.map((segment) => (segment.kind === 'ruby' ? segment.base : segment.text)).join('');

/**
 * Entries of the same type that look like the candidate, strong matches first. Readings come
 * from the module's ruby parser, so the core needs no language rules (ADR 0008).
 */
export function findDuplicateEntries(
  entryType: EntryType,
  parseRubyText: (text: string) => RubySegment[],
  candidate: { fields: Readonly<Record<string, string>>; excludeEntryId?: string },
  entries: readonly Entry[],
): DuplicateMatch[] {
  const { main, answer } = duplicateKeyFields(entryType);
  const keys = (fields: Readonly<Record<string, string>>) => {
    const mainValue = withoutSpaces(main === undefined ? '' : (fields[main] ?? ''));
    const answerValue = answer === undefined ? '' : (fields[answer] ?? '');
    return {
      main: mainValue,
      written: withoutSpaces(baseText(parseRubyText(mainValue))),
      answer: withoutSpaces(answerValue).toLocaleLowerCase(),
    };
  };
  const wanted = keys(candidate.fields);
  const same = (value: string, other: string) => value !== '' && value === other;

  const matches = entries
    .filter(
      (entry) =>
        entry.entryType === entryType.id &&
        entry.id !== candidate.excludeEntryId &&
        // Suspended entries still count: the learner has them (ADR 0011).
        !isDeletedEntry(entry),
    )
    .flatMap((entry): DuplicateMatch[] => {
      const found = keys(entry.fields);
      if (same(wanted.main, found.main)) return [{ entryId: entry.id, level: 'strong' }];
      return same(wanted.written, found.written) || same(wanted.answer, found.answer)
        ? [{ entryId: entry.id, level: 'light' }]
        : [];
    });
  return matches.toSorted((a, b) => (a.level === b.level ? 0 : a.level === 'strong' ? -1 : 1));
}
