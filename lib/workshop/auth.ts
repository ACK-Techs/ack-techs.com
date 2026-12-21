import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextRequest, NextResponse } from 'next/server';
import { database } from './db';
import type { Role } from './types';

const deriveKey = promisify(scrypt);
const lifetime = { student: 30 * 86400, instructor: 12 * 3600 };
const cookies = { student: 'ack_workshop_student', instructor: 'ack_workshop_instructor' };
const verifierPattern = /^[a-f0-9]{32}:[a-f0-9]{128}$/;
const dummyVerifier = '0'.repeat(32) + ':' + '0'.repeat(128);

type Session = { name: string; credential_version: string | null; token_hash: string };

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function credentials(): Map<string, string> {
  const configured: unknown = JSON.parse(process.env.WORKSHOP_INSTRUCTORS ?? '{}');
  if (!configured || typeof configured !== 'object' || Array.isArray(configured)) {
    throw new Error('Workshop instructors are not configured');
  }

  const entries = Object.entries(configured);
  if (entries.length !== 4 || entries.some(([name, verifier]) =>
    !/^[a-z0-9_-]{1,32}$/.test(name) ||
    typeof verifier !== 'string' || !verifierPattern.test(verifier)
  ) || new Set(entries.map(([, verifier]) => verifier)).size !== 4) {
    throw new Error('Workshop requires four unique instructor credentials');
  }

  return new Map(entries);
}

export async function verifyInstructor(name: string, password: string) {
  const verifier = credentials().get(name);
  const [salt, hash] = (verifier ?? dummyVerifier).split(':');
  const actual = await deriveKey(password, Buffer.from(salt, 'hex'), 64) as Buffer;
  const matches = timingSafeEqual(Buffer.from(hash, 'hex'), actual);
  return verifier && matches ? digest(verifier) : null;
}

function sessionHash(request: NextRequest, role: Role) {
  const token = request.cookies.get(cookies[role])?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(token) : null;
}

export async function readSession(request: NextRequest, role: Role) {
  const hash = sessionHash(request, role);
  if (!hash) return null;

  const { rows: [session] } = await database().query<Session>(
    `SELECT token_hash, name, credential_version FROM workshop_sessions
     WHERE token_hash = $1 AND role = $2 AND expires_at > now()`, [hash, role],
  );

  if (!session) return null;
  if (role === 'instructor') {
    const verifier = credentials().get(session.name);
    if (!verifier || digest(verifier) !== session.credential_version) return null;
  }
  return session;
}

export async function startSession(response: NextResponse, role: Role, name: string, version: string | null) {
  const token = randomBytes(32).toString('base64url');
  await database().query(
    `INSERT INTO workshop_sessions (token_hash, role, name, credential_version, expires_at)
     VALUES ($1, $2, $3, $4, now() + $5 * interval '1 second')`,
    [digest(token), role, name, version, lifetime[role]],
  );
  setSessionCookie(response, role, token, lifetime[role]);
}

export async function endSession(request: NextRequest, response: NextResponse, role: Role) {
  const hash = sessionHash(request, role);
  if (hash) {
    await database().query(
      'UPDATE workshop_sessions SET expires_at = now() WHERE token_hash = $1 AND role = $2',
      [hash, role],
    );
  }
  setSessionCookie(response, role, '', 0);
}

function setSessionCookie(response: NextResponse, role: Role, token: string, maxAge: number) {
  response.cookies.set(cookies[role], token, {
    httpOnly: true,
    secure: process.env.VERCEL === '1',
    sameSite: 'lax',
    path: '/atolye',
    maxAge,
  });
}

export async function allowEntry(request: NextRequest, role: Role) {
  // Vercel sets this header itself. Use one local bucket outside Vercel.
  const address = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : null;
  const { rows: [record] } = await database().query<{ attempts: number }>(
    `INSERT INTO workshop_login_limits AS limits (bucket, attempts, resets_at)
     VALUES ($1, 1, now() + interval '10 minutes')
     ON CONFLICT (bucket) DO UPDATE SET
       attempts = CASE WHEN limits.resets_at <= now() THEN 1 ELSE LEAST(limits.attempts + 1, 121) END,
       resets_at = CASE WHEN limits.resets_at <= now() THEN EXCLUDED.resets_at ELSE limits.resets_at END
     RETURNING attempts`,
    [digest(role + ':' + (address ?? 'local'))],
  );
  return record.attempts <= (role === 'instructor' ? 20 : 120);
}
