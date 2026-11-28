#!/usr/bin/env python3
"""Nepali speech-to-text benchmark across the providers Speko can route to.

Data: Google FLEURS `ne_np` (CC-BY-4.0), human-read Nepali sentences with reference transcripts.
Each clip is sent to Speko's /v1/transcribe with the provider pinned via `x-speko-constraints`,
plus one run with no pin (Speko's own routing choice).

Usage:
  SPEKO_API_KEY=sk_live_... python3 bench/nepali_stt_bench.py CLIPS_DIR PICK_TSV OUT_JSON
where PICK_TSV lines are `<wav filename>\t<reference transcript>`.
"""
import json, os, re, sys, time, unicodedata, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

API = "https://api.speko.dev/v1/transcribe"
KEY = os.environ.get("SPEKO_API_KEY", "")
CANDIDATES = [
    None,  # Speko auto-routing
    "elevenlabs:scribe_v2_realtime",
    "elevenlabs:scribe_v3_live",
    "openai:gpt-4o-mini-transcribe",
    "openai:gpt-4o-transcribe",
    "openai:gpt-transcribe",
    "soniox:stt-rt-v6",
    "deepgram:nova-3",
    "assemblyai:universal-3-5-pro",
]

# Devanagari digits -> ASCII so "२५" and "25" compare equal.
DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def normalize(s: str) -> str:
    s = unicodedata.normalize("NFC", s).translate(DIGITS).lower()
    s = re.sub(r"[।॥,.!?;:\"'“”‘’()\[\]{}\-–—/…]", " ", s)
    return " ".join(s.split())


def edit_distance(a, b) -> int:
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


def transcribe(path: str, pin):
    headers = {
        "Authorization": f"Bearer {KEY}",
        "Content-Type": "audio/wav",
        "x-speko-intent": json.dumps({"language": "ne"}),
        "x-speko-stt-options": json.dumps({"workload": "transcription"}),
    }
    if pin:
        headers["x-speko-constraints"] = json.dumps({"allowedProviders": {"stt": [pin]}})
    req = urllib.request.Request(API, data=open(path, "rb").read(), headers=headers, method="POST")
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            body = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return {"error": f"{e.code} {e.read().decode('utf-8', 'replace')[:200]}"}
    except Exception as e:  # network, timeout
        return {"error": str(e)[:200]}
    ms = int((time.time() - t0) * 1000)
    done = None
    if body.lstrip().startswith("{"):
        done = json.loads(body)
    else:  # server-sent events; the `done` event carries the final result
        ev = None
        for line in body.splitlines():
            if line.startswith("event:"):
                ev = line[6:].strip()
            elif line.startswith("data:") and ev == "done":
                done = json.loads(line[5:])
    if not done:
        return {"error": "no result", "raw": body[:200]}
    return {"text": done.get("text", ""), "provider": done.get("provider"), "model": done.get("model"),
            "failover": done.get("failoverCount", 0), "ms": ms}


def main():
    clips_dir, pick_tsv, out_json = sys.argv[1:4]
    items = [l.rstrip("\n").split("\t", 1) for l in open(pick_tsv, encoding="utf-8") if l.strip()]
    probe = os.path.join(clips_dir, items[0][0])

    results = {}
    for pin in CANDIDATES:
        name = pin or "speko-auto"
        first = transcribe(probe, pin)
        if "error" in first:
            print(f"skip {name}: {first['error'][:120]}", flush=True)
            continue
        if pin and f"{first['provider']}:{first['model']}" != pin:
            print(f"skip {name}: served by {first['provider']}:{first['model']} instead", flush=True)
            continue
        with ThreadPoolExecutor(4) as ex:
            outs = list(ex.map(lambda it: transcribe(os.path.join(clips_dir, it[0]), pin), items))
        w_err = w_tot = c_err = c_tot = 0
        lat, fails, served = [], 0, {}
        for (fname, ref), o in zip(items, outs):
            if "error" in o:
                fails += 1
                continue
            r, h = normalize(ref), normalize(o["text"])
            w_err += edit_distance(r.split(), h.split()); w_tot += len(r.split())
            c_err += edit_distance(r.replace(" ", ""), h.replace(" ", "")); c_tot += len(r.replace(" ", ""))
            lat.append(o["ms"])
            k = f"{o['provider']}:{o['model']}"
            served[k] = served.get(k, 0) + 1
        lat.sort()
        results[name] = {
            "clips": len(items) - fails, "failed": fails,
            "wer": round(100 * w_err / max(w_tot, 1), 1), "cer": round(100 * c_err / max(c_tot, 1), 1),
            "p50_ms": lat[len(lat) // 2] if lat else None, "served_by": served,
            "samples": [{"ref": items[i][1], "hyp": outs[i].get("text")} for i in range(3)],
        }
        print(f"{name:32s} WER {results[name]['wer']:5.1f}%  CER {results[name]['cer']:5.1f}%  "
              f"p50 {results[name]['p50_ms']} ms  failed {fails}", flush=True)
    json.dump(results, open(out_json, "w", encoding="utf-8"), ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
