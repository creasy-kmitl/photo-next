import { t } from 'elysia';

export const text = (description: string) => t.String({ description });
export const textOrNull = (description: string) => t.Union([t.String(), t.Null()], { description });
