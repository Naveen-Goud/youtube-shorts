# Cartoon Audio Shorts — End-to-End Automation Kit

Automated vertical (`1080×1920`, `30 fps`) 3D + 2D cartoon YouTube Shorts pipeline powered by **Gemini API**, **ElevenLabs API**, **Three.js + Headless Chromium**, and **FFmpeg**.

## What's Inside

- `orchestrator.py` — Full 5-stage pipeline:
  1. Generates a fresh, deduplicated story + English/Telugu voiceover scripts + YouTube SEO metadata (`history.json` prevents repeats).
  2. Synthesizes voiceover via **ElevenLabs API** (`voice.mp3`) and extracts exact phrase timing (`phrases.json`).
  3. Generates the 5 story-specific files (`web/paint.js`, `web/toon.js`, `web/story.js`, `web/main.js`, `audio.py`) using `template_example/` as a locked architectural reference, then runs a **Chromium preflight check** (`window.ready === true` + zero JS errors, with automatic retry).
  4. Calls `build_short.py` to mix audio (−6.0 dB music bed, ≤−6.0 dB SFX), render all frames (`--on-twos`), master to ~−14 LUFS (−1 dBFS peak limiter), encode `1080×1920` H.264/AAC, and enforce automated QA (`black_frames == 0`, `max_freeze < 0.40s`).
  5. Posts the rendered MP4 metadata + 12-frame `qa_sheet.jpg` to your review webhook (n8n, Telegram, Slack, etc.) for a 2-hour review window before auto-uploading via `youtube_upload.py`.
- `build_short.py` — Standalone local builder: drop in any `voice.mp3` + `web/` + `audio.py` and run it directly without any API calls.
- `engine/` — Proven `timing.py`, `render.py`, `sheet.py`, `mix.py`, `web/index.html`, `web/motion.js`, and bundled `Three.js` (`vendor/`).
- `template_example/` — Complete working reference short (`agloe_map`) used as the few-shot template for consistent quality.
- `Dockerfile` & `.github/workflows/generate_short.yml` — Deploy on a VPS, local Docker host, n8n, or serverless GitHub Actions.

---

## Quickstart (Local or VPS)

### 1. Configure Environment
```bash
cp .env.example .env
# Fill in GEMINI_API_KEY, ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID_EN (and optional TE / webhook)
```

### 2. Run with Docker (Recommended — Zero Dependency Setup)
```bash
docker build -t cartoon-shorts-bot .
docker run --rm --env-file .env \
  -v "$(pwd)/runs:/app/runs" \
  cartoon-shorts-bot \
  python3 orchestrator.py --topic "clever engineering & planning facts" --lang en
```

### 3. Run Locally (Ubuntu/Debian)
```bash
sudo apt-get update && sudo apt-get install -y chromium chromium-driver ffmpeg
pip install -r requirements.txt
python3 orchestrator.py --topic "clever planning & historical twists" --lang en
```

### 4. Dual-Language Mode (English + Telugu)
```bash
python3 orchestrator.py --topic "ancient engineering secrets" --lang both
```
This builds the 3D scene once, synthesizes both English and Telugu ElevenLabs voiceovers, and renders both localized Shorts automatically.

### 5. Standalone Build (If You Already Have a Voiceover + Scene)
```bash
python3 build_short.py --project runs/my_short --output runs/my_short/final.mp4 --workers 3
```

---

## Connecting to Your Review & 2-Hour Auto-Upload Flow

1. Set `REVIEW_WEBHOOK_URL` in `.env` (e.g., an **n8n Webhook node**).
2. When `orchestrator.py` finishes and passes QA, it sends a `POST` request with `title`, `description`, `hashtags`, `mp4_path`, `qa_sheet_path`, and QA metrics (`duration_s`, `lufs`, `black_frames`, `max_freeze_s`).
3. In n8n:
   - Send `qa_sheet.jpg` + title to Telegram/WhatsApp/Email with an **Approve / Reject** link.
   - Add a **Wait (2 hours)** node; if not rejected, invoke `youtube_upload.py` (or the n8n YouTube node) to publish as a Short.
