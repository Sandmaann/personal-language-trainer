import { z } from 'zod';
import { moduleIdSchema } from './module-id';
import { baseRecordSchema, uuidSchema } from './record';

/**
 * Exercise variant number from SPEC §8. A string, because variants such as `3a` and `3b`
 * exist; new variants therefore need no schema change.
 */
export const exerciseVariantSchema = z.string().regex(/^[1-9][0-9]*[a-z]?$/);
export type ExerciseVariant = z.infer<typeof exerciseVariantSchema>;

export const EXERCISE_VARIANT = {
  freeFlashcard: '1',
  multipleChoice: '2',
} as const satisfies Record<string, ExerciseVariant>;

export const cardSchema = baseRecordSchema.extend({
  entryId: uuidSchema,
  /** Card type of the language module; it defines the stages. Cards copy no entry fields. */
  cardType: moduleIdSchema,
  exerciseVariant: exerciseVariantSchema,
  /**
   * Set when the learner removes this direction from the entry; the card keeps its progress and
   * log and comes back when the direction is chosen again.
   */
  suspended: z.boolean().optional(),
});
export type Card = z.infer<typeof cardSchema>;

/** Cards whose direction the learner keeps; the entry decides separately whether it is studied. */
export function isActiveCard(card: Pick<Card, 'suspended'>): boolean {
  return card.suspended !== true;
}
