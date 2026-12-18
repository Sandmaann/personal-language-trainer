import { z } from 'zod';
import { exerciseVariantSchema } from './card';
import { moduleIdSchema } from './module-id';
import { languageTagSchema, uuidSchema } from './record';

/** Display name per UI language; English is the fallback and therefore required. */
export const moduleLabelSchema = z.object({
  en: z.string().min(1),
  de: z.string().min(1).optional(),
});
export type ModuleLabel = z.infer<typeof moduleLabelSchema>;

export const fieldDefinitionSchema = z.object({
  id: moduleIdSchema,
  label: moduleLabelSchema,
  required: z.boolean(),
  /** Text in the module's language or in the learner's source language; drives the `lang` mark. */
  language: z.enum(['target', 'source']),
  /** The field may contain furigana notation (SPEC §7); only target-language fields. */
  furigana: z.boolean(),
});
export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;

export const entryTypeSchema = z.object({
  id: moduleIdSchema,
  label: moduleLabelSchema,
  fields: z.array(fieldDefinitionSchema).min(1),
});
export type EntryType = z.infer<typeof entryTypeSchema>;

export const STAGE_KINDS = ['question', 'help', 'answer', 'extra'] as const;

export const stageSchema = z.object({
  kind: z.enum(STAGE_KINDS),
  /** Button text for revealing the stage; required for extras, which have one button each. */
  label: moduleLabelSchema.optional(),
  fields: z
    .array(
      z.object({
        field: moduleIdSchema,
        /** Show the field's furigana in this stage. */
        furigana: z.boolean(),
      }),
    )
    .min(1),
});
export type Stage = z.infer<typeof stageSchema>;

export const cardTypeSchema = z.object({
  id: moduleIdSchema,
  entryType: moduleIdSchema,
  label: moduleLabelSchema,
  exerciseVariant: exerciseVariantSchema,
  /** New entries get this card type unless the learner chooses otherwise; missing means yes. */
  createdByDefault: z.boolean().optional(),
  stages: z.array(stageSchema).min(2),
});
export type CardType = z.infer<typeof cardTypeSchema>;

export const systemCategorySchema = z.object({
  /** Fixed, so imports and later module versions refer to the same category. */
  id: uuidSchema,
  group: moduleLabelSchema.nullable(),
  name: moduleLabelSchema,
});
export type SystemCategory = z.infer<typeof systemCategorySchema>;

/** Stage order of every card type: question, help*, answer, extra*. */
const STAGE_ORDER = /^qh*ae*$/;
const STAGE_LETTER = { question: 'q', help: 'h', answer: 'a', extra: 'e' } as const;

export const languageModuleSchema = z
  .object({
    formatVersion: z.literal(1),
    language: languageTagSchema,
    entryTypes: z.array(entryTypeSchema).min(1),
    cardTypes: z.array(cardTypeSchema).min(1),
    systemCategories: z.array(systemCategorySchema),
  })
  .superRefine((module, context) => {
    const issue = (message: string, path: (string | number)[]) => {
      context.addIssue({ code: 'custom', message, path });
    };

    reportDuplicates(
      module.entryTypes.map((type) => type.id),
      ['entryTypes'],
      issue,
    );
    reportDuplicates(
      module.cardTypes.map((type) => type.id),
      ['cardTypes'],
      issue,
    );
    reportDuplicates(
      module.systemCategories.map((category) => category.id),
      ['systemCategories'],
      issue,
    );
    module.entryTypes.forEach((type, index) => {
      // Otherwise a new entry of this type would get no card by default.
      if (!cardTypesForEntryType(module, type.id).some(isCreatedByDefault)) {
        issue(`Entry type "${type.id}" needs a card type created by default`, [
          'entryTypes',
          index,
        ]);
      }
      reportDuplicates(
        type.fields.map((field) => field.id),
        ['entryTypes', index, 'fields'],
        issue,
      );
      type.fields.forEach((field, fieldIndex) => {
        if (field.furigana && field.language !== 'target') {
          issue(`Field "${field.id}" has furigana but is not in the target language`, [
            'entryTypes',
            index,
            'fields',
            fieldIndex,
          ]);
        }
      });
    });

    module.cardTypes.forEach((cardType, cardIndex) => {
      const path = ['cardTypes', cardIndex];
      const entryType = module.entryTypes.find((type) => type.id === cardType.entryType);
      if (!entryType) {
        issue(`Unknown entry type "${cardType.entryType}"`, [...path, 'entryType']);
        return;
      }
      const order = cardType.stages.map((stage) => STAGE_LETTER[stage.kind]).join('');
      if (!STAGE_ORDER.test(order)) {
        issue('Stages must be question, help*, answer, extra*', [...path, 'stages']);
      }
      cardType.stages.forEach((stage, stageIndex) => {
        // Otherwise a card could show an empty question or answer.
        const showsRequiredField = stage.fields.some(
          (shown) => entryType.fields.find((field) => field.id === shown.field)?.required,
        );
        if ((stage.kind === 'question' || stage.kind === 'answer') && !showsRequiredField) {
          issue(`The ${stage.kind} must show a required field`, [...path, 'stages', stageIndex]);
        }
        if (stage.kind === 'extra' && !stage.label) {
          issue('An extra stage needs a label', [...path, 'stages', stageIndex, 'label']);
        }
        stage.fields.forEach((shown, fieldIndex) => {
          const fieldPath = [...path, 'stages', stageIndex, 'fields', fieldIndex];
          const field = entryType.fields.find((candidate) => candidate.id === shown.field);
          if (!field) {
            issue(`Unknown field "${shown.field}" in entry type "${entryType.id}"`, fieldPath);
          } else if (shown.furigana && !field.furigana) {
            issue(`Field "${shown.field}" has no furigana`, fieldPath);
          }
        });
      });
    });
  });
export type LanguageModule = z.infer<typeof languageModuleSchema>;

function reportDuplicates(
  ids: readonly string[],
  path: (string | number)[],
  issue: (message: string, path: (string | number)[]) => void,
): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) issue(`Duplicate id "${id}"`, path);
    seen.add(id);
  }
}

export function findEntryType(module: LanguageModule, id: string): EntryType | undefined {
  return module.entryTypes.find((type) => type.id === id);
}

/** Entry type ID for own sentences, shared by all modules; the start page offers it directly. */
export const SENTENCE_ENTRY_TYPE = 'sentence';

/** The entry type a URL asks for (`?type=`), if it is a valid ID of this module. */
export function requestedEntryType(module: LanguageModule, value: unknown): EntryType | undefined {
  const id = moduleIdSchema.safeParse(value);
  return id.success ? findEntryType(module, id.data) : undefined;
}

/** All card types of the given entry type, in module order. */
export function cardTypesForEntryType(
  module: { cardTypes: readonly CardType[] },
  entryTypeId: string,
): CardType[] {
  return module.cardTypes.filter((type) => type.entryType === entryTypeId);
}

export function isCreatedByDefault(cardType: Pick<CardType, 'createdByDefault'>): boolean {
  return cardType.createdByDefault ?? true;
}
