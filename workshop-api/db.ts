import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const path = process.env.WORKSHOP_DB_PATH;
if (!path) throw new Error('Set WORKSHOP_DB_PATH to the SQLite file in the data directory.');

export const db = new DatabaseSync(path);
db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
