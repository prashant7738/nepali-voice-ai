import { ImageResponse } from 'next/og';
import { TAXI_START } from '../../lib/languages';

// English + digits only: the OG renderer can't shape Devanagari conjuncts correctly.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const game = searchParams.get('g') === 'ukhan' ? 'ukhan' : 'taxi';
  const v = Math.max(0, Math.min(9999, Number.parseInt(searchParams.get('v') ?? '', 10) || 0));

  const taxi = game === 'taxi';
  const headline = taxi ? `Rs ${TAXI_START} → Rs ${v}` : `${v} proverbs`;
  const line = taxi ? 'I bargained an AI Kathmandu taxi driver down.' : 'I beat the Nepali proverb challenge against an AI.';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '64px 72px', background: taxi ? '#fff4d6' : '#eef3ff', color: '#1d1a16', fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color: '#003893' }}>
          {taxi ? '🚕  Kathmandu Taxi Challenge' : '🎯  Nepali Proverb Challenge'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 120, fontWeight: 800, letterSpacing: -3 }}>{headline}</div>
          <div style={{ display: 'flex', fontSize: 40, marginTop: 12 }}>{line}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 30 }}>
          <div style={{ display: 'flex', fontWeight: 700, color: '#c8102e' }}>Can you beat me? Play by voice:</div>
          <div style={{ display: 'flex', color: '#6b6359' }}>nepali-voice-ai.vercel.app</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=86400, immutable' } },
  );
}
