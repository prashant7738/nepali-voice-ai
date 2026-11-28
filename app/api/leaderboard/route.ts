import { NextResponse } from 'next/server';
import { detectResult } from '../../lib/results';
import { cleanNickname } from '../../lib/nickname';

// Scores come straight from Speko: we list this app's game sessions and read the result out of
// each call's transcript, so a fare can't be faked from the browser.
const API = 'https://api.speko.dev';
const MAX_SESSIONS = 400;
const TTL_MS = 60_000;
// Only count games played under the current taxi rules (the rebalanced ladder).
const SEASON_START = process.env.LEADERBOARD_SINCE ?? '2026-11-28T09:30:00Z';

type Row = { id: string; createdAt: string; metadata?: Record<string, unknown> | null };
type Scored = { mode: 'taxi' | 'ukhan'; played: boolean; value: number | null; nick: string | null; at: string };

const scored = new Map<string, Scored>(); // finished sessions never change, so cache them
let cache: { at: number; body: unknown } | null = null;

async function speko(path: string) {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${process.env.SPEKO_API_KEY}` }, cache: 'no-store' });
  if (!res.ok) throw new Error(`speko ${res.status} ${path}`);
  return res.json();
}

async function listSessions(mode: 'taxi' | 'ukhan'): Promise<(Row & { status?: string })[]> {
  const out: (Row & { status?: string })[] = [];
  let cursor: string | undefined;
  while (out.length < MAX_SESSIONS) {
    const q = new URLSearchParams({ limit: '100', from: SEASON_START, 'metadata[app]': 'nepali-voice-ai', 'metadata[mode]': mode });
    if (cursor) q.set('cursor', cursor);
    const d = await speko(`/v1/sessions?${q}`);
    out.push(...(d.entries ?? []));
    cursor = d.nextCursor;
    if (!cursor) break;
  }
  return out;
}

async function score(row: Row & { status?: string }, mode: 'taxi' | 'ukhan'): Promise<Scored | null> {
  const hit = scored.get(row.id);
  if (hit) return hit;
  if (row.status && row.status !== 'ended') return null; // still live; score it next time
  try {
    const [t, s] = await Promise.all([speko(`/v1/sessions/${row.id}/transcript`), speko(`/v1/sessions/${row.id}`)]);
    const entries: { source: string; text: string }[] = t.entries ?? [];
    const played = entries.some((e) => e.source === 'user' && e.text.trim().length > 0);
    const agentText = entries.filter((e) => e.source === 'agent').map((e) => e.text).join(' ');
    const r = played ? detectResult(mode, agentText) : null;
    const value = r ? (r.game === 'taxi' ? r.fare : r.score) : null;
    const nick = cleanNickname((s.metadata ?? row.metadata ?? {})?.nick);
    const out: Scored = { mode, played, value, nick, at: row.createdAt };
    scored.set(row.id, out);
    return out;
  } catch {
    return null;
  }
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

export async function GET() {
  if (cache && Date.now() - cache.at < TTL_MS) return NextResponse.json(cache.body, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
  try {
    const [taxiRows, ukhanRows] = await Promise.all([listSessions('taxi'), listSessions('ukhan')]);
    const [taxi, ukhan] = await Promise.all([
      pool(taxiRows, 8, (r) => score(r, 'taxi')),
      pool(ukhanRows, 8, (r) => score(r, 'ukhan')),
    ]);
    const games = [...taxi, ...ukhan].filter((x): x is Scored => !!x && x.played);
    const since = Date.now() - 24 * 3600 * 1000;
    const board = (list: Scored[], dir: 1 | -1) =>
      list
        .filter((x) => x.value !== null)
        .sort((a, b) => dir * ((a.value as number) - (b.value as number)) || a.at.localeCompare(b.at))
        .slice(0, 10)
        .map((x) => ({ nick: x.nick ?? 'Anonymous', value: x.value, at: x.at }));
    const taxiGames = games.filter((g) => g.mode === 'taxi');
    const body = {
      plays: games.length,
      playsToday: games.filter((g) => Date.parse(g.at) >= since).length,
      deals: taxiGames.filter((g) => g.value !== null).length,
      bestFare: board(taxiGames, 1)[0]?.value ?? null,
      taxi: board(taxiGames, 1),
      ukhan: board(games.filter((g) => g.mode === 'ukhan'), -1),
    };
    cache = { at: Date.now(), body };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'public, s-maxage=60' } });
  } catch (e) {
    console.error('leaderboard', e);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
