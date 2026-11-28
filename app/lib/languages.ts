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
