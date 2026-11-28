# गफ · Gaff AI: the voice AI that speaks Nepali

Talk to an AI out loud in **Nepali, Hindi or English**. Built on [Speko](https://speko.ai), which benchmarks speech-to-text, LLM and text-to-speech providers per language and routes every call to the best stack, with automatic failover.

After each conversation the app shows which providers Speko picked for that language.

## Run locally

```bash
cp .env.example .env.local   # paste your Speko API key
npm install
npm run dev                  # http://localhost:3000
```

## Deploy

Import the repo on Vercel and set `SPEKO_API_KEY`. Optional:

| Variable | Default | Purpose |
|---|---|---|
| `MAX_SESSION_SECONDS` | `180` | Hard cap on each conversation (protects credits) |
| `SESSIONS_PER_IP_PER_HOUR` | `5` | Best-effort per-visitor limit |
| `DEMO_DISABLED` | unset | Set to `1` to pause the public demo |

## How it works

1. `POST /api/session` mints a Speko **cascade** session (`intent.language` = `ne` / `hi` / `en`) on the server. The API key never reaches the browser.
2. The browser joins with `VoiceConversation` from `@spekoai/client` and streams live transcripts.
3. When the call ends, `GET /api/call/:id` reads back the routed STT / LLM / TTS stack.
