# Nepali speech-to-text benchmark

Speko's public benchmarks had **no measurement for Nepali** (`POST /v1/benchmarks` with `languages: ["ne"]` returns "no measurement exists for ne"). So I measured it.

![chart](nepali_stt_chart.png)

| Provider (via Speko) | Character error rate | Word error rate | Median time / clip |
|---|---|---|---|
| **Speko auto-route** (picked ElevenLabs Scribe v2 for all 60 clips) | 6.2% | 18.8% | 0.93 s |
| ElevenLabs Scribe v2 realtime | 6.1% | 17.6% | 0.87 s |
| ElevenLabs Scribe v3 live | 6.2% | 17.3% | 1.11 s |
| AssemblyAI Universal 3.5 Pro | 28.4% | 97.8% | 4.03 s |

## Method
- **Data:** 60 sentences from Google FLEURS `ne_np` dev split (CC-BY-4.0), one recording per sentence, fixed seed.
- **Calls:** `POST /v1/transcribe` with `x-speko-intent: {"language":"ne"}` and `workload: transcription`; each provider pinned with `x-speko-constraints`.
- **Scoring:** NFC-normalized, punctuation and `।` removed, Devanagari digits mapped to ASCII. CER = character edit distance without spaces; WER = word edit distance.

## Findings
- Speko's routing picked the most accurate and fastest option for Nepali without being told.
- AssemblyAI transcribes Nepali speech with Hindi spellings and splits words (`उदाहरणका` → `उदारन का`, `बढी` → `बड़ी`). That's why its WER is near 100% even though its CER is 28%.
- Pinning `openai:*`, `soniox:stt-rt-v6` or `deepgram:nova-3` for Nepali was silently served by ElevenLabs instead (`scoresRunId` includes `pin-bypass`), so those models aren't compared here.
- WER is high for everyone (~17%) partly because Nepali compounds are often written joined or split; CER is the fairer comparison.

## Reproduce
```bash
SPEKO_API_KEY=sk_live_... python3 bench/nepali_stt_bench.py CLIPS_DIR PICK_TSV bench/results_fleurs_ne.json
```
