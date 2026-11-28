import { NextResponse } from 'next/server';
import { cleanNickname } from '../../lib/nickname';
import { LANGUAGES, NEPALI_VOICE, TAXI_GAME, UKHAN_GAME, isLang, type LangCode } from '../../lib/languages';

const SPEKO_API = 'https://api.speko.dev';

// Best-effort per-IP limit. In-memory, so it resets per serverless instance;
// MAX_SESSION_SECONDS is the hard cap on what any single visitor can spend.
const WINDOW_MS = 60 * 60 * 1000;
const PER_IP_PER_HOUR = Number(process.env.SESSIONS_PER_IP_PER_HOUR ?? 5);
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_IP_PER_HOUR) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

export async function POST(req: Request) {
  if (process.env.DEMO_DISABLED === '1') {
    return NextResponse.json({ error: 'The demo is paused right now. Please try again later.' }, { status: 503 });
  }
  const key = process.env.SPEKO_API_KEY;
  if (!key) return NextResponse.json({ error: 'Server is missing SPEKO_API_KEY' }, { status: 500 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'You have reached the hourly limit. Please come back a bit later.' }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const mode: 'chat' | 'ukhan' | 'taxi' = body?.mode === 'ukhan' || body?.mode === 'taxi' ? body.mode : 'chat';
  const game = mode === 'ukhan';
  const lang: LangCode = mode !== 'chat' ? 'ne' : isLang(body?.language) ? body.language : 'ne';
  const cfg = mode === 'ukhan' ? UKHAN_GAME : mode === 'taxi' ? TAXI_GAME : LANGUAGES[lang];
  const nick = mode !== 'chat' ? cleanNickname(body?.nickname) : null;
  const maxSeconds = Math.max(30, Number(process.env.MAX_SESSION_SECONDS ?? 180));

  const res = await fetch(`${SPEKO_API}/v1/sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'cascade',
      // The game runs on a Speko agent (scripts/sync-ukhan-agent.mts) that carries
      // proverb keywords for speech recognition; fall back to an inline prompt.
      ...(game && process.env.UKHAN_AGENT_ID
        ? { agentId: process.env.UKHAN_AGENT_ID }
        : { intent: { language: lang, optimizeFor: 'latency' }, systemPrompt: cfg.systemPrompt, firstMessage: cfg.firstMessage }),
      ...(lang === 'ne' ? NEPALI_VOICE : {}),
      maxDurationSeconds: maxSeconds,
      ttlSeconds: 300,
      metadata: { app: 'nepali-voice-ai', language: lang, mode, ...(nick ? { nick } : {}) },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('speko session error', res.status, data);
    return NextResponse.json({ error: 'Could not start a voice session. Please try again.' }, { status: 502 });
  }

  // Forward only what the browser needs.
  return NextResponse.json({
    sessionId: data.sessionId,
    transport: data.transport,
    transportToken: data.transportToken ?? data.conversationToken,
    transportUrl: data.transportUrl ?? data.livekitUrl,
    maxSeconds,
  });
}
