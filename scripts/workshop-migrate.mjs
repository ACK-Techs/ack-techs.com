import { readFile } from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.WORKSHOP_DATABASE_URL;
if (!connectionString) throw new Error('Set WORKSHOP_DATABASE_URL before migrating.');

const client = new pg.Client({ connectionString });
try {
  await client.connect();
  const schema = await readFile(new URL('../lib/workshop/schema.sql', import.meta.url), 'utf8');
  await client.query(schema);
  console.log('Workshop schema is ready.');
} finally {
  await client.end();
}
