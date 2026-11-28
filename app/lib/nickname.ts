// Optional leaderboard nickname: short, letters/digits only, with a basic bad-word filter.
// The filter is deliberately simple; anything it misses can be hidden with HIDDEN_NICKS.
const BLOCK = [
  'fuck', 'fck', 'fuk', 'fuq', 'phuck', 'shit', 'btch', 'biatch', 'bitch', 'cunt', 'dick', 'pussy', 'slut', 'whore', 'nigg', 'fag', 'rape', 'porn', 'sex',
  'muji', 'machikne', 'randi', 'chikne', 'lado', 'puti', 'geda', 'boka', 'kukur ko', 'bhalu', 'saala', 'chutiya',
  'मुजी', 'माचिक्ने', 'रण्डी', 'चिक्ने', 'लाडो', 'पुती', 'गेडा', 'भालु', 'साला', 'चुतिया',
];

export function cleanNickname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (s.length < 2) return null;
  const flat = s.toLowerCase().replace(/[\s._-]/g, '').replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  if (BLOCK.some((w) => flat.includes(w.replace(/\s/g, '')))) return null;
  const hidden = (process.env.HIDDEN_NICKS ?? '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  if (hidden.includes(s.toLowerCase())) return null;
  return s;
}
