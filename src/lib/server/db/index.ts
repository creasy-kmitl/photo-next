import { defineRelations } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

const relations = defineRelations(schema);

export const createDb = (d1: D1Database) => drizzle(d1, { relations });
