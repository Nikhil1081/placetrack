import { readFileSync } from 'node:fs';
import pg from 'pg';

export const STATUSES = ['Saved', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
export const CLOSED_STATUSES = ['Offer', 'Rejected'];

export const pool = new pg.Pool({ max: 10, connectionTimeoutMillis: 5000 });

/** Connects (failing fast if the database is unreachable) and creates missing tables. */
export async function connectDatabase(connectionString) {
  pool.options.connectionString = connectionString;
  await pool.query(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
}

export const closeDatabase = () => pool.end();
