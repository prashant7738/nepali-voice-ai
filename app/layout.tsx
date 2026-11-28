import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Saathi: a voice AI that speaks Nepali',
  description: 'Talk to an AI in Nepali, Hindi or English. Built on Speko, which routes each language to the best voice providers.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ne">
      <body>{children}</body>
    </html>
  );
}
