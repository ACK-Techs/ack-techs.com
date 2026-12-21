import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { allowsOrigin, allowEntry, endSession, readSession, startSession, verifyInstructor } from './auth.ts';
import { createQuestion, instructorQuestions, saveAnswer, setQuestionStatus, studentQuestions } from './questions.ts';
import { limits } from './contract.ts';
import { db } from './db.ts';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const maxBody = 16 * 1024;

class RequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function json(response: ServerResponse, payload: unknown, status = 200) {
  response.writeHead(status, {
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(payload));
}

async function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new RequestError(415, 'JSON gövdesi gerekli.');

  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let raw = '';
  try {
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > maxBody) throw new RequestError(413, 'Gönderilen veri çok uzun.');
      raw += decoder.decode(chunk, { stream: true });
    }
    raw += decoder.decode();
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
  } catch (error) {
    request.resume();
    if (error instanceof RequestError) throw error;
  }
  throw new RequestError(400, 'Gönderilen veri okunamadı.');
}

function field(value: unknown, maxLength: number) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= maxLength && !trimmed.includes('\0') ? trimmed : null;
}

function missing(): never {
  throw new RequestError(404, 'Soru veya işlem bulunamadı.');
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const reply = (payload: unknown, status?: number) => json(response, payload, status);
  try {
    const url = new URL(request.url ?? '/', 'http://workshop');
    const prefix = '/atolye/api/';
    if (!url.pathname.startsWith(prefix)) missing();
    const pathname = url.pathname.slice(prefix.length).replace(/\/$/, '');
    const { method } = request;
    if (pathname === 'health' && method === 'GET') {
      db.prepare('SELECT 1 FROM workshop_questions LIMIT 1').get();
      return reply({ ok: true });
    }
    const [role, resource, id, action, ...rest] = pathname.split('/');
    if ((role !== 'student' && role !== 'instructor') || rest.length) missing();
    if (method !== 'GET' && !allowsOrigin(request.headers.origin)) {
      throw new RequestError(403, 'Bu istek atölye sayfasından gönderilmelidir.');
    }

    if (resource === 'session' && !id) {
      if (method === 'DELETE') {
        endSession(request, response, role);
        return reply({ ok: true });
      }

      if (method === 'POST') {
        const body = await readBody(request);
        const name = field(body.name, limits.name);
        if (!name) throw new RequestError(400, 'Ad alanını doldur.');
        if (role === 'student') {
          const existing = readSession(request, role);
          if (existing) return reply({ name: existing.name });
        }
        if (!(allowEntry(request, role))) {
          throw new RequestError(429, 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.');
        }

        const account = role === 'instructor' ? name.toLowerCase() : name;
        let version = null;
        if (role === 'instructor') {
          const password = body.password;
          if (typeof password !== 'string' || password.length < 1 || password.length > 256) {
            throw new RequestError(400, 'Şifre alanını doldur.');
          }
          version = await verifyInstructor(account, password);
          if (!version) throw new RequestError(401, 'Kullanıcı adı veya şifre hatalı.');
        }
        startSession(request, response, role, account, version);
        return reply({ name: account });
      }
    }

    const session = readSession(request, role);
    if (!session) throw new RequestError(401, 'Devam etmek için oturum aç.');
    if (resource === 'session' && !id && method === 'GET') return reply({ name: session.name });
    if (resource !== 'questions') missing();

    if (role === 'student') {
      if (method === 'GET' && !id) {
        const selected = url.searchParams.get('selected');
        return reply(studentQuestions(session.token_hash, selected && uuid.test(selected) ? selected : null));
      }

      if (method === 'POST' && id && uuid.test(id) && action === 'answer') {
        const body = await readBody(request);
        const answer = field(body.text, limits.answer);
        if (body.text !== undefined && !answer) {
          throw new RequestError(400, 'Geçerli bir yanıt gir.');
        }
        const outcome = saveAnswer(id, session.token_hash, body.choice, answer);
        if (outcome === 'missing') missing();
        if (outcome === 'closed') throw new RequestError(409, 'Bu soru kapatıldı.');
        if (outcome === 'duplicate') throw new RequestError(409, 'Bu soruyu zaten yanıtladın.');
        if (outcome === 'invalid') throw new RequestError(400, 'Geçerli bir yanıt gir.');
        return reply({ ok: true }, 201);
      }
      missing();
    }

    if (method === 'GET' && !id) return reply(instructorQuestions());

    if (method === 'POST' && !id) {
      const { kind, prompt: input, options: choices, status = 'draft' } = await readBody(request);
      const prompt = field(input, limits.prompt);
      if (!prompt || (kind !== 'choice' && kind !== 'text')) {
        throw new RequestError(400, 'Soru metnini ve türünü seç.');
      }

      if (status !== 'draft' && status !== 'open') {
        throw new RequestError(400, 'Geçerli bir soru durumu seç.');
      }

      let options: string[] = [];
      if (kind === 'choice') {
        if (!Array.isArray(choices) || choices.length < 2 || choices.length > limits.options) {
          throw new RequestError(400, 'En az 2, en fazla 10 şık ekle.');
        }
        options = choices.map((choice) => field(choice, limits.option) ?? '');
        if (options.includes('') || new Set(options).size !== options.length) {
          throw new RequestError(400, 'Her şık için farklı bir metin gir.');
        }
      }
      return reply(createQuestion(prompt, kind, options, status), 201);
    }

    if (method === 'PATCH' && id && uuid.test(id) && !action) {
      const { status } = await readBody(request);
      if (status !== 'open' && status !== 'closed') {
        throw new RequestError(400, 'Geçerli bir soru durumu seç.');
      }
      const question = setQuestionStatus(id, status);
      if (!question) missing();
      return reply(question);
    }
    missing();
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: error.message }, error.status);
    // Avoid logging SQL parameters or connection secrets.
    console.error('Workshop API error', request.method, error instanceof Error ? error.name : 'UnknownError');
    return reply({ error: 'Atölyeye şu anda erişilemiyor. Biraz sonra tekrar dene.' }, 503);
  }
}

const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, handle);
server.listen(Number(process.env.PORT ?? '8080'), process.env.HOST ?? '0.0.0.0');
process.on('SIGTERM', () => server.close(() => db.close()));
