import type { Metadata } from 'next';
import Link from 'next/link';
import { TAXI_START } from '../lib/languages';

type Props = { searchParams: Promise<{ g?: string; v?: string }> };

function parse(sp: { g?: string; v?: string }) {
  const game = sp.g === 'ukhan' ? 'ukhan' : 'taxi';
  const v = Math.max(0, Math.min(9999, Number.parseInt(sp.v ?? '', 10) || 0));
  return { game, v };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { game, v } = parse(await searchParams);
  const title =
    game === 'taxi'
      ? `I bargained an AI Kathmandu taxi driver from Rs ${TAXI_START} to Rs ${v}`
      : `I scored ${v} in the Nepali proverb challenge`;
  const image = `/api/card?g=${game}&v=${v}`;
  return {
    title,
    description: 'Can you beat me? A voice AI that speaks Nepali, built on Speko.',
    openGraph: { title, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, images: [image] },
  };
}

export default async function SharePage({ searchParams }: Props) {
  const { game, v } = parse(await searchParams);
  return (
    <main className="wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/card?g=${game}&v=${v}`} alt="Score card" style={{ width: '100%', borderRadius: 16 }} />
      <Link className="game" href="/">
        {game === 'taxi' ? '🚕 Beat this fare' : '🎯 Beat this score'}
      </Link>
    </main>
  );
}
