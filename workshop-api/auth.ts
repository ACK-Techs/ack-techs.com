import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
import { db } from './db.ts';
import type { Role } from './contract.ts';

const deriveKey = promisify(scrypt);
const lifetime = { student: 30 * 86400, instructor: 12 * 3600 };
const cookies = { student: 'ack_workshop_student', instructor: 'ack_workshop_instructor' };
const verifierPattern = /^[a-f0-9]{32}:[a-f0-9]{128}$/;
const dummyVerifier = '0'.repeat(32) + ':' + '0'.repeat(128);
const allowedOrigins = new Set((process.env.WORKSHOP_ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean));

type Session = { name: string; credential_version: string | null; token_hash: string };

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function readCredentials(): Map<string, string> {
  let configured: unknown;
  try {
    configured = JSON.parse(process.env.WORKSHOP_INSTRUCTORS ?? '{}');
  } catch {
    throw new Error('Workshop instructor configuration is invalid JSON');
  }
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

const credentials = readCredentials();
if (!allowedOrigins.size) throw new Error('Set WORKSHOP_ALLOWED_ORIGINS to the website origins.');

export function allowsOrigin(origin: string | undefined) {
  return !!origin && allowedOrigins.has(origin);
}

export async function verifyInstructor(name: string, password: string) {
  const verifier = credentials.get(name);
  const [salt, hash] = (verifier ?? dummyVerifier).split(':');
  const actual = await deriveKey(password, Buffer.from(salt, 'hex'), 64) as Buffer;
  const matches = timingSafeEqual(Buffer.from(hash, 'hex'), actual);
  return verifier && matches ? digest(verifier) : null;
}

function sessionHash(request: IncomingMessage, role: Role) {
  const prefix = cookies[role] + '=';
  const cookie = request.headers.cookie?.split(';').map((value) => value.trim()).find((value) => value.startsWith(prefix));
  const token = cookie?.slice(prefix.length);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? digest(token) : null;
}

const findSession = db.prepare(`
  SELECT token_hash, name, credential_version FROM workshop_sessions
  WHERE token_hash = ? AND role = ? AND expires_at > unixepoch()`);
const insertSession = db.prepare(`
  INSERT INTO workshop_sessions (token_hash, role, name, credential_version, expires_at)
  VALUES (?, ?, ?, ?, unixepoch() + ?)`);
const expireSession = db.prepare('UPDATE workshop_sessions SET expires_at = unixepoch() WHERE token_hash = ? AND role = ?');

export function readSession(request: IncomingMessage, role: Role) {
  const hash = sessionHash(request, role);
  if (!hash) return null;

  const session = findSession.get(hash, role) as Session | undefined;
  if (!session) return null;
  if (role === 'instructor') {
    const verifier = credentials.get(session.name);
    if (!verifier || digest(verifier) !== session.credential_version) return null;
  }
  return session;
}

export function startSession(request: IncomingMessage, response: ServerResponse, role: Role, name: string, version: string | null) {
  const token = randomBytes(32).toString('base64url');
  insertSession.run(digest(token), role, name, version, lifetime[role]);
  setSessionCookie(request, response, role, token, lifetime[role]);
}

export function endSession(request: IncomingMessage, response: ServerResponse, role: Role) {
  const hash = sessionHash(request, role);
  if (hash) expireSession.run(hash, role);
  setSessionCookie(request, response, role, '', 0);
}

function setSessionCookie(request: IncomingMessage, response: ServerResponse, role: Role, token: string, maxAge: number) {
  const secure = request.headers.origin?.startsWith('https://') ? '; Secure' : '';
  response.setHeader('Set-Cookie', `${cookies[role]}=${token}; Path=/atolye; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`);
}

const countAttempt = db.prepare(`
  INSERT INTO workshop_login_limits (bucket, attempts, resets_at)
  VALUES (?, 1, unixepoch() + 600)
  ON CONFLICT (bucket) DO UPDATE SET
    attempts = CASE WHEN resets_at <= unixepoch() THEN 1 ELSE min(attempts + 1, 121) END,
    resets_at = CASE WHEN resets_at <= unixepoch() THEN excluded.resets_at ELSE resets_at END
  RETURNING attempts`);

export function allowEntry(request: IncomingMessage, role: Role) {
  // The loopback-only service receives this header from Nginx, which overwrites it.
  const proxyAddress = request.headers['x-workshop-client'];
  const address = typeof proxyAddress === 'string' && isIP(proxyAddress) ? proxyAddress : request.socket.remoteAddress;
  const record = countAttempt.get(digest(role + ':' + address)) as { attempts: number };
  return record.attempts <= (role === 'instructor' ? 20 : 120);
}
