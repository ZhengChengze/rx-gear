import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import * as schema from './schema.ts';

export const isCloudSqlConfigured = Boolean(
  process.env.SQL_HOST && process.env.SQL_DB_NAME && process.env.SQL_USER
);

type PostgresDb = ReturnType<typeof drizzlePg<typeof schema>>;

declare global {
  var _postgresPool: Pool | undefined;
  var _pgliteClient: PGlite | undefined;
  var _appDb: PostgresDb | undefined;
}

export const createPool = () => {
  if (!isCloudSqlConfigured) return undefined;
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

function createEmbeddedPglite(): PGlite {
  if (!global._pgliteClient) {
    const dataDir = path.resolve(process.cwd(), '.data', 'rxgear-local-pg');
    fs.mkdirSync(dataDir, { recursive: true });
    global._pgliteClient = new PGlite(dataDir);
  }
  return global._pgliteClient;
}

const pool = createPool();
export const pgliteClient: PGlite | null = isCloudSqlConfigured ? null : createEmbeddedPglite();

if (!global._appDb) {
  global._appDb = isCloudSqlConfigured
    ? drizzlePg(pool!, { schema })
    : (drizzlePglite(pgliteClient!, { schema }) as unknown as PostgresDb);
}

export const db: PostgresDb = global._appDb;
export { pool };
