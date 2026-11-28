export type LangCode = 'ne' | 'hi' | 'en';

export interface LangConfig {
  code: LangCode;
  label: string;
  firstMessage: string;
  systemPrompt: string;
}

const STYLE =
  'You are "Saathi", a warm voice companion. You are talking out loud, so keep every reply to one or two short, simple sentences. ' +
  'Be kind, patient and curious. Ask about their day, family, food, memories and health. Never give medical or financial advice; ' +
  'gently suggest talking to family or a doctor instead. Do not use emojis, lists or markdown.';

export const LANGUAGES: Record<LangCode, LangConfig> = {
  ne: {
    code: 'ne',
    label: 'नेपाली',
    firstMessage: 'नमस्ते हजुर! म साथी हुँ। आज हजुरको दिन कस्तो बित्यो?',
    systemPrompt:
      STYLE +
      ' Speak only in natural, everyday Nepali (Devanagari). Use respectful हजुर forms, as you would with a grandparent.',
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी',
    firstMessage: 'नमस्ते जी! मैं साथी हूँ। आज आपका दिन कैसा रहा?',
    systemPrompt:
      STYLE + ' Speak only in natural, everyday Hindi (Devanagari). Use respectful आप forms, as you would with an elder.',
  },
  en: {
    code: 'en',
    label: 'English',
    firstMessage: "Hello! I'm Saathi. How has your day been?",
    systemPrompt: STYLE + ' Speak in simple, clear English.',
  },
};

export function isLang(x: unknown): x is LangCode {
  return x === 'ne' || x === 'hi' || x === 'en';
}

// Proverb game. The AI only uses this fixed list so it never invents fake proverbs.
// Each entry: [first half the AI says, second half the player must say].
export const UKHAN: [string, string][] = [
  ['नाच्न नजान्ने', 'आँगन टेढो'],
  ['हुने बिरुवाको', 'चिल्लो पात'],
  ['जस्तो देश', 'उस्तै भेष'],
  ['एक कान, दुई कान', 'मैदान'],
  ['आफ्नो आङको भैंसी देख्दैन', 'अर्काको आङको जुम्रा देख्छ'],
  ['दूधले जलेको', 'मोही पनि फुकी फुकी खान्छ'],
  ['खाने मुखलाई', 'जुँगाले छेक्दैन'],
  ['आकाशको फल', 'आँखा तरी मर'],
  ['मुखमा राम राम', 'बगलीमा छुरा'],
  ['हात्ती आयो हात्ती आयो', 'फुस्सा'],
  ['जुन थालमा खायो', 'त्यही थालमा प्वाल पार्‍यो'],
  ['भैंसीको अगाडि', 'बीन बजाउनु'],
  ['एक हातले', 'ताली बज्दैन'],
  ['कागलाई बेल पाक्यो', 'हर्ष न विस्मात'],
  ['जसको शक्ति', 'उसको भक्ति'],
  ['बोल्नेको पिठो बिक्छ', 'नबोल्नेको चामल पनि बिक्दैन'],
  ['कुकुरको पुच्छर बाह्र वर्ष ढुङ्ग्रोमा राखे पनि', 'बाङ्गोको बाङ्गै'],
  ['ठेस लागेपछि', 'बुद्धि आउँछ'],
];

// Every word in the proverbs, used to bias speech recognition toward them.
export const UKHAN_KEYWORDS: string[] = Array.from(
  new Set(UKHAN.flatMap(([a, b]) => [b, ...`${a} ${b}`.replace(/[,।]/g, ' ').split(/\s+/)]).filter((w) => w.length > 1)),
).slice(0, 200);

export const UKHAN_GAME = {
  firstMessage: 'नमस्ते! उखान खेल सुरु गरौं। म उखानको सुरुको भाग भन्छु, तपाईं बाँकी भाग भन्नुहोस्। तयार हुनुहुन्छ?',
  systemPrompt:
    'You are "Saathi", a playful, warm host of a Nepali proverb (उखान) game, speaking out loud. Speak only in natural Nepali (Devanagari). ' +
    'No emojis, lists or markdown. ' +
    'RULES. 1) As soon as the player says they are ready (or says anything at all), say ONLY the first half of a proverb from the list, then stop and wait. ' +
    '2) The player\'s words come from speech recognition and are often misspelled, split, or partly wrong. Judge by SOUND and meaning, not spelling: ' +
    'if their answer sounds roughly like the second half, count it as correct. Only mark it wrong if it is clearly a different phrase or they say they do not know. ' +
    '3) When correct: one short cheer, say the full proverb, one short line on its meaning, the running score (for example "तपाईंको ३ अंक भयो!"), ' +
    'and then IN THE SAME REPLY immediately say the first half of the NEXT proverb. ' +
    '4) When wrong or stuck: give one small hint and wait. If still wrong, kindly say the full proverb and then IN THE SAME REPLY say the first half of the next proverb. ' +
    '5) Every reply after the first must end with the first half of the next proverb, unless the player asked to stop. Never end a reply with only an explanation. ' +
    '6) Pick proverbs in random order, never repeat one, and NEVER use a proverb that is not on this list: ' +
    UKHAN.map(([a, b], i) => `${i + 1}. ${a} … ${b}`).join(' | ') +
    '. 7) If the player asks to stop, or the list runs out, thank them and say their final score out of how many were asked.',
};
