'use client';

import { useEffect, useRef, useState } from 'react';
import type { ConversationMessage, ConversationMode, ConversationStatus, VoiceConversation } from '@spekoai/client';
import { LANGUAGES, TAXI_START, type LangCode } from './lib/languages';
import { detectResult, shareText, type GameMode, type Result } from './lib/results';

type Pipeline = Record<string, unknown> | null;
type Board = {
  plays: number; playsToday: number; deals: number; bestFare: number | null;
  taxi: { nick: string; value: number; at: string }[]; ukhan: { nick: string; value: number; at: string }[];
};

const MODES: { id: GameMode; label: string; blurb: string; cta: string }[] = [
  { id: 'taxi', label: '🚕 Taxi', blurb: `Ram dai wants Rs ${TAXI_START} from Thamel to Patan. Bargain him down in Nepali. How low can you go?`, cta: 'मोलमोलाई गरौं · Bargain' },
  { id: 'ukhan', label: '🎯 उखान', blurb: 'Gaff says the start of a Nepali proverb. You finish it. How many can you get?', cta: 'खेल सुरु · Play' },
  { id: 'chat', label: '💬 Talk', blurb: 'Just chat (gaff) with Gaff AI in Nepali, Hindi or English.', cta: 'कुरा गरौं · Talk' },
];

export default function Home() {
  const [gameMode, setGameMode] = useState<GameMode>('taxi');
  const [lang, setLang] = useState<LangCode>('ne');
  const [status, setStatus] = useState<ConversationStatus | 'idle'>('idle');
  const [mode, setMode] = useState<ConversationMode>('listening');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [pipeline, setPipeline] = useState<Pipeline>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [nickname, setNickname] = useState('');
  const [board, setBoard] = useState<Board | null>(null);
  const convRef = useRef<VoiceConversation | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void convRef.current?.endSession(), []);
  useEffect(() => {
    try { setNickname(localStorage.getItem('gaff-nick') ?? ''); } catch {}
    void loadBoard();
  }, []);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 1e9, behavior: 'smooth' });
  }, [messages]);
  useEffect(() => {
    if (status !== 'connected' || secondsLeft === null) return;
    const t = setInterval(() => setSecondsLeft((s) => (s && s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [status, secondsLeft === null]);

  // Watch the agent's lines for a closed taxi deal or a proverb score.
  useEffect(() => {
    if (gameMode === 'chat') return;
    const agentText = messages.filter((m) => m.source === 'agent').map((m) => m.text).join(' ');
    const r = detectResult(gameMode, agentText);
    if (!r) return;
    setResult(r);
    // A taxi deal ends the game: let the goodbye line play, then hang up.
    if (r.game === 'taxi' && !endTimer.current) endTimer.current = setTimeout(() => void stop(), 7000);
  }, [messages, gameMode]);

  async function start() {
    setError(null);
    setMessages([]);
    setPipeline(null);
    setResult(null);
    if (endTimer.current) clearTimeout(endTimer.current);
    endTimer.current = null;
    setStatus('connecting');
    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameMode === 'chat' ? { language: lang } : { mode: gameMode, nickname }),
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
          // The finished game shows up on the board once Speko has the transcript.
          setTimeout(() => void loadBoard(), 4000);
        },
        onError: (e) => console.warn(e),
      });
    } catch (e) {
      setStatus('idle');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function loadBoard() {
    try {
      const r = await fetch('/api/leaderboard');
      if (r.ok) setBoard(await r.json());
    } catch {}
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
  const current = MODES.find((m) => m.id === gameMode)!;
  const speaker = gameMode === 'taxi' ? 'Ram dai' : 'Gaff';

  return (
    <main className="wrap">
      <header>
        <h1>गफ · Gaff AI</h1>
        <p className="sub">The voice AI that actually speaks Nepali. Play a game or just chat.</p>
        {board && board.plays > 0 && (
          <p className="live">
            🔥 {board.plays} games played{board.playsToday ? ` · ${board.playsToday} today` : ''}
            {board.bestFare ? ` · best taxi fare Rs ${board.bestFare}` : ''}
          </p>
        )}
      </header>

      <div className="modes" role="tablist" aria-label="Mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={gameMode === m.id}
            className={gameMode === m.id ? 'mode on' : 'mode'}
            disabled={live}
            onClick={() => {
              setGameMode(m.id);
              setResult(null);
              setMessages([]);
              setPipeline(null);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="hint">{current.blurb}</p>

      {gameMode === 'chat' && (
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
      )}

      {gameMode !== 'chat' && (
        <input
          className="nick"
          placeholder="Your name for the leaderboard (optional)"
          maxLength={16}
          value={nickname}
          disabled={live}
          onChange={(e) => {
            setNickname(e.target.value);
            try { localStorage.setItem('gaff-nick', e.target.value); } catch {}
          }}
        />
      )}

      <button
        className={`orb m-${gameMode} ${live ? 'live' : ''} ${status === 'connected' && mode === 'speaking' ? 'speaking' : ''}`}
        onClick={live ? stop : start}
        aria-label={live ? 'End' : 'Start'}
      >
        <span>{status === 'connecting' ? '…' : live ? 'रोक्नुहोस् · Stop' : current.cta}</span>
      </button>

      <p className="state">
        {status === 'connected'
          ? `${mode === 'speaking' ? `${speaker} is speaking` : 'Your turn…'}${secondsLeft !== null ? ` · ${secondsLeft}s left` : ''}`
          : status === 'connecting'
            ? 'Connecting… allow microphone access'
            : 'Tap to start. Your mic is only used while the call is live.'}
      </p>
      {error && <p className="err">{error}</p>}

      {result && <ResultCard r={result} final={!live} />}

      <div className="chat" ref={scrollRef}>
        {messages
          .filter((m) => m.text.trim())
          .map((m, i) => (
            <div key={i} className={`bubble ${m.source}`}>
              {m.text}
            </div>
          ))}
      </div>

      {board && gameMode !== 'chat' && (
        <section className="board">
          <h2>{gameMode === 'taxi' ? '🏆 Lowest fares' : '🏆 Proverb champions'}</h2>
          {(gameMode === 'taxi' ? board.taxi : board.ukhan).length === 0 ? (
            <p className="muted">No scores yet. Be the first!</p>
          ) : (
            <ol>
              {(gameMode === 'taxi' ? board.taxi : board.ukhan).map((r, i) => (
                <li key={i}>
                  <span>{r.nick}</span>
                  <b>{gameMode === 'taxi' ? `Rs ${r.value}` : `${r.value} ✓`}</b>
                </li>
              ))}
            </ol>
          )}
          <p className="muted small">Scores are read from the real call transcripts, so they can't be faked.</p>
        </section>
      )}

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

function ResultCard({ r, final }: { r: Result; final: boolean }) {
  const [copied, setCopied] = useState(false);
  const qs = r.game === 'taxi' ? `g=taxi&v=${r.fare}` : `g=ukhan&v=${r.score}`;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = `${origin}/s?${qs}`;
  const text = shareText(r);
  const enc = encodeURIComponent;
  return (
    <section className="result">
      <div className="big">{r.game === 'taxi' ? `Rs ${r.fare}` : `${r.score} ✓`}</div>
      <p>{r.game === 'taxi' ? `You got Ram dai down from Rs ${TAXI_START}!` : final ? 'Final proverb score' : 'Proverb score so far'}</p>
      {final && (
        <div className="share">
          <a href={`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`} target="_blank" rel="noreferrer">Share on X</a>
          <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`} target="_blank" rel="noreferrer">LinkedIn</a>
          <a href={`https://wa.me/?text=${enc(`${text} ${url}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${text} ${url}`);
                setCopied(true);
              } catch {}
            }}
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <a href={`/api/card?${qs}`} download="gaff-ai-score.png">Save image</a>
        </div>
      )}
    </section>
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
