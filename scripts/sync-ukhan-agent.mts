// Creates or updates the Speko agent used by the proverb game.
// Usage: SPEKO_API_KEY=... node scripts/sync-ukhan-agent.mts [existingAgentId]
import { NEPALI_VOICE, UKHAN_GAME, UKHAN_KEYWORDS } from '../app/lib/languages.ts';

const id = process.argv[2];
const body = {
  name: 'Saathi - Nepali proverb game',
  systemPrompt: UKHAN_GAME.systemPrompt,
  firstMessage: UKHAN_GAME.firstMessage,
  intent: { language: 'ne', optimizeFor: 'latency' },
  voice: NEPALI_VOICE.voice,
  stackPreferences: { allowedProviders: NEPALI_VOICE.constraints.allowedProviders },
  sttOptions: {
    keywords: UKHAN_KEYWORDS,
    prompt: 'A Nepali proverb (उखान) quiz. The speaker completes well-known Nepali proverbs.',
  },
  // Give players a moment to think before Saathi jumps in.
  turnHandling: { endpointing: { minDelay: 600, maxDelay: 3000 } },
};
const res = await fetch(`https://api.speko.dev/v1/agents${id ? `/${id}` : ''}`, {
  method: id ? 'PATCH' : 'POST',
  headers: { Authorization: `Bearer ${process.env.SPEKO_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const data = await res.json();
if (!res.ok) { console.error(res.status, JSON.stringify(data)); process.exit(1); }
console.log('agent', data.id, 'keywords', data.sttOptions?.keywords?.length, 'endpointing', JSON.stringify(data.turnHandling?.endpointing));
