import { NextResponse } from 'next/server';

// Returns which providers Speko routed this session to, so the UI can show it.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[\w-]{4,128}$/.test(id)) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const key = process.env.SPEKO_API_KEY;
  if (!key) return NextResponse.json({ error: 'missing key' }, { status: 500 });

  const res = await fetch(`https://api.speko.dev/v1/calls/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${key}` },
    cache: 'no-store',
  });
  if (!res.ok) return NextResponse.json({ error: 'not found' }, { status: res.status });
  const data = await res.json();
  return NextResponse.json({
    status: data.status,
    language: data.language,
    durationSeconds: data.duration_seconds,
    // Only the routed providers/models; never forward prompts or base URLs.
    pipeline: pickStack(data.pipeline_config),
  });
}

function pickStack(cfg: unknown) {
  const c = cfg as { native?: Record<string, { provider?: string; model?: string }> } | null;
  const n = c?.native;
  if (!n) return null;
  const out: Record<string, { provider?: string; model?: string }> = {};
  for (const k of ['stt', 'llm', 'tts']) if (n[k]) out[k] = { provider: n[k].provider, model: n[k].model };
  return out;
}
