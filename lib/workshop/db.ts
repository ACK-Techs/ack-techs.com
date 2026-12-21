import { Pool } from 'pg';

const runtime = globalThis as typeof globalThis & { workshopPool?: Pool };

export function database() {
  if (!runtime.workshopPool) {
    const connectionString = process.env.WORKSHOP_DATABASE_URL;
    if (!connectionString) throw new Error('Workshop database is not configured');
    const pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 5000,
    });
    pool.on('error', () => console.error('Workshop database idle connection failed'));
    runtime.workshopPool = pool;
  }

  return runtime.workshopPool;
}
