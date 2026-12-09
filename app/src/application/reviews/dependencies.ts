import type { Scheduler } from '../../domain/scheduling';
import type { CardRepository } from '../ports/card-repository';
import type { CardStateRepository } from '../ports/card-state-repository';
import type { Clock } from '../ports/clock';
import type { IdGenerator } from '../ports/id-generator';
import type { ReviewLog } from '../ports/review-log';

export interface ReviewDependencies {
  cardRepository: CardRepository;
  cardStateRepository: CardStateRepository;
  reviewLog: ReviewLog;
  clock: Clock;
  idGenerator: IdGenerator;
  /** Created in the background at start; only scheduling waits for it (ADR 0009). */
  scheduler: Promise<Scheduler>;
}
