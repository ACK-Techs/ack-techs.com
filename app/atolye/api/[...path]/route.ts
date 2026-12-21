import { NextResponse, type NextRequest } from 'next/server';
import { allowEntry, endSession, readSession, startSession, verifyInstructor } from '@/lib/workshop/auth';
import { createQuestion, instructorQuestions, saveAnswer, setQuestionStatus, studentQuestions } from '@/lib/workshop/questions';
import { limits } from '@/lib/workshop/types';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const maxBody = 16 * 1024;

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function json(payload: unknown, status = 200) {
  return NextResponse.json(payload, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin');
  const protocol = process.env.VERCEL === '1' ? 'https:' : request.nextUrl.protocol;
  const host = request.headers.get('host') ?? request.nextUrl.host;
  return origin === protocol + '//' + host;
}

async function readBody(request: NextRequest): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new RequestError(415, 'JSON gövdesi gerekli.');
  if (!request.body) throw new RequestError(400, 'Gönderilen veri eksik.');

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBody) {
        await reader.cancel();
        throw new RequestError(413, 'Gönderilen veri çok uzun.');
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
  } finally {
    reader.releaseLock();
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

async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  try {
    const { path: [role, resource, id, action, ...rest] } = await context.params;
    const { method } = request;
    if ((role !== 'student' && role !== 'instructor') || rest.length) missing();
    if (method !== 'GET' && !sameOrigin(request)) {
      throw new RequestError(403, 'Bu istek atölye sayfasından gönderilmelidir.');
    }

    if (resource === 'session' && !id) {
      if (method === 'DELETE') {
        const response = json({ ok: true });
        await endSession(request, response, role);
        return response;
      }

      if (method === 'POST') {
        const body = await readBody(request);
        const name = field(body.name, limits.name);
        if (!name) throw new RequestError(400, 'Ad alanını doldur.');
        if (role === 'student') {
          const existing = await readSession(request, role);
          if (existing) return json({ name: existing.name });
        }
        if (!(await allowEntry(request, role))) {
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
        const response = json({ name: account });
        await startSession(response, role, account, version);
        return response;
      }
    }

    const session = await readSession(request, role);
    if (!session) throw new RequestError(401, 'Devam etmek için oturum aç.');
    if (resource === 'session' && !id && method === 'GET') return json({ name: session.name });
    if (resource !== 'questions') missing();

    if (role === 'student') {
      if (method === 'GET' && !id) {
        const selected = request.nextUrl.searchParams.get('selected');
        return json(await studentQuestions(session.token_hash, selected && uuid.test(selected) ? selected : null));
      }

      if (method === 'POST' && id && uuid.test(id) && action === 'answer') {
        const body = await readBody(request);
        const answer = field(body.text, limits.answer);
        if (body.text !== undefined && !answer) {
          throw new RequestError(400, 'Geçerli bir yanıt gir.');
        }
        const outcome = await saveAnswer(id, session.token_hash, body.choice, answer);
        if (outcome === 'missing') missing();
        if (outcome === 'closed') throw new RequestError(409, 'Bu soru kapatıldı.');
        if (outcome === 'duplicate') throw new RequestError(409, 'Bu soruyu zaten yanıtladın.');
        if (outcome === 'invalid') throw new RequestError(400, 'Geçerli bir yanıt gir.');
        return json({ ok: true }, 201);
      }
      missing();
    }

    if (method === 'GET' && !id) return json(await instructorQuestions());

    if (method === 'POST' && !id) {
      const { kind, prompt: input, options: choices } = await readBody(request);
      const prompt = field(input, limits.prompt);
      if (!prompt || (kind !== 'choice' && kind !== 'text')) {
        throw new RequestError(400, 'Soru metnini ve türünü seç.');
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
      return json(await createQuestion(prompt, kind, options), 201);
    }

    if (method === 'PATCH' && id && uuid.test(id) && !action) {
      const { status } = await readBody(request);
      if (status !== 'open' && status !== 'closed') {
        throw new RequestError(400, 'Geçerli bir soru durumu seç.');
      }
      const question = await setQuestionStatus(id, status);
      if (!question) missing();
      return json(question);
    }
    missing();
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    // Avoid logging SQL parameters or connection secrets.
    console.error('Workshop API error', request.method, error instanceof Error ? error.name : 'UnknownError');
    return json({ error: 'Atölyeye şu anda erişilemiyor. Biraz sonra tekrar dene.' }, 503);
  }
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
