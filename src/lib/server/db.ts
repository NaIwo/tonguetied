import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate as runMigrations } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './schema.ts';

// Connection details come from the standard PGHOST, PGUSER, PGPASSWORD and PGDATABASE variables.
// postgres.js connects on the first query, so importing this file is safe during the build.
const client = postgres({ max: 10, onnotice: () => {} });

export const db = drizzle(client, { schema, casing: 'snake_case' });

export const migrate = () => runMigrations(db, { migrationsFolder: 'drizzle' });
export const closeDb = () => client.end({ timeout: 5 });
