import { TAXI_FLOOR, TAXI_START } from './languages';

export type GameMode = 'chat' | 'ukhan' | 'taxi';
export type Result = { game: 'taxi'; fare: number } | { game: 'ukhan'; score: number };

const NE_DIGITS = '०१२३४५६७८९';
const NE_WORDS: Record<string, number> = {
  शून्य: 0, एक: 1, दुई: 2, तीन: 3, चार: 4, पाँच: 5, छ: 6, सात: 7, आठ: 8, नौ: 9, दश: 10, दस: 10,
  एघार: 11, बाह्र: 12, तेह्र: 13, चौध: 14, पन्ध्र: 15, सोह्र: 16, सत्र: 17, अठार: 18,
};

function toInt(s: string): number | null {
  const ascii = s.replace(/[०-९]/g, (d) => String(NE_DIGITS.indexOf(d))).replace(/,/g, '');
  if (/^\d+$/.test(ascii)) return Number(ascii);
  return NE_WORDS[s] ?? null;
}

/** Reads the agent's latest lines for a finished deal or a proverb score. */
export function detectResult(mode: GameMode, agentText: string): Result | null {
  if (mode === 'taxi') {
    const m = agentText.match(/डिल पक्का[^]*?रु\.?\s*([0-9०-९,]+)/);
    const fare = m ? toInt(m[1]) : null;
    if (fare && fare >= 50 && fare <= TAXI_START) return { game: 'taxi', fare: Math.max(fare, TAXI_FLOOR) };
  }
  if (mode === 'ukhan') {
    // "३ अंक भयो" (number before) or "अंक चार भयो" (number after); use the latest mention that parses.
    const hits: { at: number; n: number }[] = [];
    for (const m of agentText.matchAll(/(\S+)\s*अंक/g)) {
      const n = toInt(m[1].replace(/[^ऀ-ॿ0-9]/g, ''));
      if (n !== null) hits.push({ at: m.index ?? 0, n });
    }
    for (const m of agentText.matchAll(/अंक\s+(\S+?)\s*(?:भयो|हो)/g)) {
      const n = toInt(m[1]);
      if (n !== null) hits.push({ at: m.index ?? 0, n });
    }
    const last = hits.sort((a, b) => a.at - b.at).at(-1);
    if (last && last.n <= 18) return { game: 'ukhan', score: last.n };
  }
  return null;
}

export function shareText(r: Result): string {
  return r.game === 'taxi'
    ? `I bargained a Kathmandu taxi driver (an AI) from Rs ${TAXI_START} down to Rs ${r.fare}. Can you beat me?`
    : `I scored ${r.score} in the Nepali proverb (उखान) challenge against an AI. Can you beat me?`;
}
