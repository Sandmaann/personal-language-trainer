import { describe } from 'vitest';
import { describeReviewLogContract } from '../contract-tests/review-log.contract';
import { createInMemoryReviewLog } from './review-log';

describe('in-memory ReviewLog', () => {
  describeReviewLogContract(createInMemoryReviewLog);
});
