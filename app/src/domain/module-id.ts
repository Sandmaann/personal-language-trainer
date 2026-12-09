import { z } from 'zod';

/**
 * ID of an entry type, card type or field in a language module. Entries and cards store these
 * IDs, so they must never be renamed once released (ADR 0007).
 */
export const moduleIdSchema = z.string().regex(/^[a-z][a-z0-9-]*$/);
export type ModuleId = z.infer<typeof moduleIdSchema>;
