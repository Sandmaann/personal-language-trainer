import { describe } from 'vitest';
import { describeReviewLogContract } from '../contract-tests/review-log.contract';
import { createDexieReviewLog } from './review-log';
import { createTestDatabase } from './test-database';

describe('Dexie ReviewLog', () => {
  describeReviewLogContract(() => createDexieReviewLog(createTestDatabase()));
});
