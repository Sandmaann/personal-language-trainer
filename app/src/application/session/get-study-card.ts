import { z } from 'zod';
import { isActiveCard } from '../../domain/card';
import { isStudiedEntry } from '../../domain/entry';
import { uuidSchema } from '../../domain/record';
import type { SessionDependencies } from './dependencies';

export const getStudyCardInputSchema = z.object({ cardId: uuidSchema }).strict();
export type GetStudyCardInput = z.input<typeof getStudyCardInputSchema>;

export const studyCardSchema = z.object({
  cardId: uuidSchema,
  cardType: z.string(),
  entryId: uuidSchema,
  entryType: z.string(),
  fields: z.record(z.string(), z.string()),
});
export type StudyCard = z.infer<typeof studyCardSchema>;

export const getStudyCardOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), card: studyCardSchema }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
]);
export type GetStudyCardOutput = z.infer<typeof getStudyCardOutputSchema>;

/** A card with the fields of its entry, ready to reveal. */
export async function getStudyCard(
  dependencies: Pick<SessionDependencies, 'cardRepository' | 'entryRepository'>,
  input: GetStudyCardInput,
): Promise<GetStudyCardOutput> {
  const { cardId } = getStudyCardInputSchema.parse(input);
  const card = await dependencies.cardRepository.get(cardId);
  const entry = card ? await dependencies.entryRepository.get(card.entryId) : undefined;
  if (!card || !isActiveCard(card) || !entry || !isStudiedEntry(entry))
    return getStudyCardOutputSchema.parse({ ok: false, error: 'not-found' });
  return getStudyCardOutputSchema.parse({
    ok: true,
    card: {
      cardId: card.id,
      cardType: card.cardType,
      entryId: entry.id,
      entryType: entry.entryType,
      fields: entry.fields,
    },
  });
}
