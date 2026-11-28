'use client';

import { useEffect, useRef, useState } from 'react';
import type { ConversationMessage, ConversationMode, ConversationStatus, VoiceConversation } from '@spekoai/client';
import { LANGUAGES, type LangCode } from './lib/languages';

type Pipeline = Record<string, unknown> | null;

export default function Home() {
  const [lang, setLang] = useState<LangCode>('ne');
  const [game, setGame] = useState(false);
  const [status, setStatus] = useState<ConversationStatus | 'idle'>('idle');
  const [mode, setMode] = useState<ConversationMode>('listening');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [pipeline, setPipeline] = useState<Pipeline>(null);
  const convRef = useRef<VoiceConversation | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => void convRef.current?.endSession(), []);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' });
  }, [messages]);
  useEffect(() => {
    if (status !== 'connected' || secondsLeft === null) return;
    const t = setInterval(() => setSecondsLeft((s) => (s && s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [status, secondsLeft === null]);

  async function start(asGame = false) {
    setGame(asGame);
    setError(null);
    setMessages([]);
    setPipeline(null);
    setStatus('connecting');
    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asGame ? { mode: 'ukhan' } : { language: lang }),
      });
      const session = await res.json();
      if (!res.ok) throw new Error(session.error || 'Could not start');
      sessionIdRef.current = session.sessionId;
      setSecondsLeft(session.maxSeconds);

      const { VoiceConversation } = await import('@spekoai/client');
      convRef.current = await VoiceConversation.create({
        transport: session.transport,
        transportToken: session.transportToken,
        transportUrl: session.transportUrl,
        onStatusChange: setStatus,
        onModeChange: setMode,
        onMessage: (m) => setMessages((prev) => upsert(prev, m)),
        onDisconnect: (d) => {
          setStatus('disconnected');
          if (d.reason === 'error') setError(d.message || 'The connection dropped. Please try again.');
          void loadPipeline();
        },
        onError: (e) => console.warn(e),
      });
    } catch (e) {
      setStatus('idle');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function stop() {
    await convRef.current?.endSession();
  }

  async function loadPipeline() {
    const id = sessionIdRef.current;
    if (!id) return;
    for (let i = 0; i < 4; i++) {
      const res = await fetch(`/api/call/${id}`);
      if (res.ok) {
        const d = await res.json();
        if (d.pipeline) {
          setPipeline(d.pipeline);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  const live = status === 'connected' || status === 'connecting';

  return (
    <main className="wrap">
      <header>
        <h1>साथी · Saathi</h1>
        <p className="sub">A voice AI you can talk to in Nepali, Hindi or English.</p>
      </header>

      <div className="langs" role="radiogroup" aria-label="Language">
        {(Object.keys(LANGUAGES) as LangCode[]).map((code) => (
          <button
            key={code}
            role="radio"
            aria-checked={lang === code}
            className={lang === code ? 'lang on' : 'lang'}
            disabled={live}
            onClick={() => setLang(code)}
          >
            {LANGUAGES[code].label}
          </button>
        ))}
      </div>

      <button
        className={`orb ${live ? 'live' : ''} ${status === 'connected' && mode === 'speaking' ? 'speaking' : ''}`}
        onClick={live ? stop : () => start(false)}
        disabled={live && game}
        aria-label={live ? 'End conversation' : 'Start talking'}
      >
        <span>{live && !game ? (status === 'connecting' ? '…' : 'रोक्नुहोस् · Stop') : 'कुरा गरौं · Talk'}</span>
      </button>

      <button
        className={`game ${live && game ? 'on' : ''}`}
        onClick={live ? (game ? stop : undefined) : () => start(true)}
        disabled={live && !game}
      >
        {live && game ? (status === 'connecting' ? 'Connecting…' : 'खेल रोक्नुहोस् · Stop game') : '🎯 उखान खेल · Nepali proverb game'}
      </button>
      {!live && <p className="hint">Saathi says the start of a Nepali proverb. You finish it. How many can you get?</p>}

      <p className="state">
        {status === 'connected'
          ? `${mode === 'speaking' ? 'Saathi is speaking' : game ? 'Your turn, finish the proverb…' : 'Listening…'}${secondsLeft !== null ? ` · ${secondsLeft}s left` : ''}`
          : status === 'connecting'
            ? 'Connecting… allow microphone access'
            : 'Tap to start. Your mic is only used while the call is live.'}
      </p>
      {error && <p className="err">{error}</p>}

      <div className="chat" ref={scrollRef}>
        {messages
          .filter((m) => m.text.trim())
          .map((m, i) => (
            <div key={i} className={`bubble ${m.source}`}>
              {m.text}
            </div>
          ))}
      </div>

      {pipeline && (
        <section className="route">
          <h2>How Speko routed this call</h2>
          <PipelineView p={pipeline} />
        </section>
      )}

      <footer>
        Built with <a href="https://speko.ai">Speko</a>, which picks the best speech-to-text, LLM and voice provider for
        each language. Open source on{' '}
        <a href="https://github.com/prashant7738/nepali-voice-ai">GitHub</a>.
      </footer>
    </main>
  );
}

function upsert(prev: ConversationMessage[], m: ConversationMessage): ConversationMessage[] {
  const id = (m as { segmentId?: string }).segmentId;
  if (id) {
    const i = prev.findIndex((p) => p.source === m.source && (p as { segmentId?: string }).segmentId === id);
    if (i >= 0) {
      const next = prev.slice();
      next[i] = m;
      return next;
    }
  }
  return [...prev, m];
}

function PipelineView({ p: raw }: { p: Record<string, unknown> }) {
  // Speko nests the routed stack under `native`; fall back to the top level.
  const p = (raw.native as Record<string, unknown> | undefined) ?? raw;
  const rows: [string, unknown][] = ['stt', 'llm', 'tts'].map((k) => [k, p[k]]);
  const fmt = (v: unknown) => {
    if (!v) return '—';
    if (typeof v === 'string') return v;
    const o = v as Record<string, unknown>;
    return [o.provider, o.model].filter(Boolean).join(' · ') || JSON.stringify(o);
  };
  const known = rows.some(([, v]) => v);
  if (!known) return null;
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{{ stt: 'Ears (speech-to-text)', llm: 'Brain (LLM)', tts: 'Voice (text-to-speech)' }[k]}</dt>
          <dd>{fmt(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
