import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gaff-ai.vercel.app'),
  title: 'Gaff AI: the voice AI that speaks Nepali',
  description: 'Talk to an AI in Nepali, Hindi or English. Built on Speko, which routes each language to the best voice providers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ne">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
