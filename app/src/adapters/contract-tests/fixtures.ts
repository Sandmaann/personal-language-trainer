import type { Card } from '../../domain/card';
import type { Category } from '../../domain/category';
import { EMPTY_MEDIA, type Entry } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID, type BaseRecord } from '../../domain/record';
import { REVIEW_EVENT_SCHEMA_VERSION, type ReviewEvent } from '../../domain/review-event';
import type { CardState } from '../../domain/scheduling';
import { DEFAULT_SETTINGS_VALUES, type Settings } from '../../domain/settings';

/** Deterministic UUID for test data: `uuid(1)` = `00000000-0000-4000-8000-000000000001`. */
export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}

function base(id: number): BaseRecord {
  return {
    id: uuid(id),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-08T10:00:00.000Z',
    updatedAt: '2026-12-08T10:00:00.000Z',
  };
}

export function makeEntry(id: number, overrides: Partial<Entry> = {}): Entry {
  return {
    ...base(id),
    entryType: 'vocabulary',
    fields: { front: '水[みず]', back: 'Wasser' },
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
    ...overrides,
  };
}

export function makeCard(id: number, overrides: Partial<Card> = {}): Card {
  return {
    ...base(id),
    entryId: uuid(1000),
    cardType: 'vocabulary-forward',
    exerciseVariant: '1',
    ...overrides,
  };
}

export function makeCategory(id: number, overrides: Partial<Category> = {}): Category {
  return { ...base(id), name: 'N5', group: 'Level', kind: 'system', parentId: null, ...overrides };
}

export function makeRatingEvent(
  id: number,
  overrides: Partial<Extract<ReviewEvent, { type: 'rating' }>> = {},
): ReviewEvent {
  return {
    ...base(id),
    type: 'rating',
    cardId: uuid(2000),
    occurredAt: '2026-12-08T10:00:00.000Z',
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    rating: 'good',
    dontKnow: false,
    helpStagesUsed: 0,
    answerDurationMs: 4000,
    ...overrides,
  };
}

export function makeRefreshEvent(
  id: number,
  overrides: Partial<Extract<ReviewEvent, { type: 'refresh' }>> = {},
): ReviewEvent {
  return {
    ...base(id),
    type: 'refresh',
    cardId: uuid(2000),
    occurredAt: '2026-12-08T10:00:00.000Z',
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    result: 'knew',
    ...overrides,
  };
}

export function makeSettings(id: number, overrides: Partial<Settings> = {}): Settings {
  return { ...base(id), ...DEFAULT_SETTINGS_VALUES, ...overrides };
}

export function byId<T extends { id: string }>(records: T[]): T[] {
  return [...records].sort((a, b) => a.id.localeCompare(b.id));
}

export function makeCardState(cardId: number, overrides: Partial<CardState> = {}): CardState {
  return {
    cardId: uuid(cardId),
    due: '2026-12-12T10:00:00.000Z',
    lastReview: '2026-12-08T10:00:00.000Z',
    phase: 'review',
    reps: 1,
    lapses: 0,
    stability: 3.9,
    stabilityFast: 3.1,
    difficulty: 3.5,
    scheduledDays: 4,
    learningStep: 0,
    scheduleStatus: 'review',
    ...overrides,
  };
}
