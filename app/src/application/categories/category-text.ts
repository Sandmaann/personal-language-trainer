import { z } from 'zod';

/** What the learner typed; the domain checks the real limit, this only caps the input. */
export const categoryTextSchema = z.string().max(1000);

export const categoryTextErrorSchema = z.enum(['empty', 'too-long']);
