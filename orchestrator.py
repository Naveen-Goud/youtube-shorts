#!/usr/bin/env python3
"""
End-to-End Automated Cartoon YouTube Shorts Orchestrator:
  1. Generate fresh deduplicated story + English/Telugu voiceover scripts + header + full SEO tags (Gemini API)
  2. Synthesize voiceover audio (ElevenLabs API) + extract phrase timing (timing.py)
  3. Generate story-specific Three.js/Canvas scene + music/SFX code (Gemini API) + Chromium preflight check
  4. Build, master, encode 1080x1920 MP4, enforce QA gates (build_short.py), and render custom header thumbnail (make_thumbnail.py)
  5. Compute next 3-day publish slot and notify review webhook (n8n -> 2-hour review -> auto-upload)
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import requests
from dotenv import load_dotenv
from google import genai
from google.genai import errors, types
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

from build_short import build_short
from make_thumbnail import create_thumbnail
from youtube_upload import compute_next_publish_at

ROOT = Path(__file__).resolve().parent
ENGINE_DIR = ROOT / "engine"
TEMPLATE_DIR = ROOT / "template_example"
RUNS_DIR = ROOT / "runs"
HISTORY_FILE = RUNS_DIR / "history.json"
SCHEDULE_FILE = RUNS_DIR / "publish_schedule.json"


def slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "_", text).strip("_")
    return s[:60] or "short"


def load_history() -> list[str]:
    if HISTORY_FILE.exists():
        return json.loads(HISTORY_FILE.read_text())
    return []


def save_history(titles: list[str]) -> None:
    HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    HISTORY_FILE.write_text(json.dumps(titles, indent=2))


FALLBACK_MODELS = ["gemini-helium", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"]


def _parse_first_json(text: str) -> dict:
    s = (text or "").strip()
    start = s.find("{")
    if start == -1:
        raise json.JSONDecodeError("No JSON object found", s, 0)
    obj, _ = json.JSONDecoder().raw_decode(s, start)
    return obj


def call_gemini_json(client: genai.Client, primary_model: str, prompt: str) -> dict:
    models = [primary_model] + [m for m in FALLBACK_MODELS if m != primary_model]
    last_err = None
    for round_idx in range(3):
        for m in models:
            for attempt in range(2):
                try:
                    resp = client.models.generate_content(
                        model=m,
                        contents=prompt,
                        config=types.GenerateContentConfig(response_mime_type="application/json"),
                    )
                    print(f"[gemini] used {m}")
                    return _parse_first_json(resp.text)
                except json.JSONDecodeError as exc:
                    last_err = exc
                    print(f"[gemini] {m} returned invalid JSON ({exc}); retrying...")
                except errors.APIError as exc:
                    if exc.code not in (404, 429, 500, 502, 503, 504):
                        raise
                    last_err = exc
                    print(f"[gemini] {m} failed with {exc.code}")
                    if exc.code == 404:
                        break
                    if attempt == 0:
                        time.sleep(15)
        if round_idx < 2:
            print(f"[gemini] All models busy (round {round_idx + 1}/3); waiting 45s...")
            time.sleep(45)
    raise last_err

def generate_story_package(client: genai.Client, model: str, topic: str, past_titles: list[str]) -> dict:
    prompt = f"""
You are a YouTube Shorts historical & science storyteller.
Pick ONE surprising, documented real-world story about: "{topic}".
Do NOT repeat any of these previously covered stories: {json.dumps(past_titles[-50:])}.

Return ONLY valid JSON with this exact schema:
{{
  "title": "Catchy 5-9 word YouTube title",
  "header_text": "Punchy 3-5 word bold thumbnail header (e.g. FAKE TOWN BECAME REAL!)",
  "badge_text": "Short 2-word kicker badge (e.g. TRUE STORY or GENIUS PLAN)",
  "slug": "lowercase_snake_case_slug",
  "english_script": "38-45 second spoken script (~95-115 words). Natural spoken numbers, zero stage directions, strong hook, clever planning/factual twist, punchy ending.",
  "telugu_script": "Natural conversational Telugu equivalent of the exact same ~40 second story, zero stage directions.",
  "visual_concept": "Concise visual plan for a 3D Three.js environment + 2D bean-head cartoon characters + dynamic chart/board.",
  "youtube_description": "2-3 sentence engaging YouTube Shorts description summarizing the hook and twist.",
  "tags": ["12 to 15 lowercase SEO keyword tags without # symbol covering the topic, history, planning, engineering, animation, shorts"],
  "hashtags": ["#shorts", "#history", "#facts", "#animation", "#storytime", "#didyouknow"]
}}
"""
    return call_gemini_json(client, model, prompt)


def synthesize_elevenlabs(text: str, voice_id: str, out_mp3: Path) -> None:
    api_key = os.environ["ELEVENLABS_API_KEY"].strip()
    voice_id = voice_id.strip()
    model_id = os.getenv("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {"xi-api-key": api_key, "Content-Type": "application/json", "Accept": "audio/mpeg"}
    payload = {
        "text": text,
        "model_id": model_id,
        "voice_settings": {"stability": 0.48, "similarity_boost": 0.78},
    }
    r = requests.post(url, headers=headers, json=payload, timeout=90)
    r.raise_for_status()
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    out_mp3.write_bytes(r.content)
    print(f"[tts] Saved ElevenLabs audio -> {out_mp3} ({len(r.content)/1024:.1f} KB)")


def setup_project_workspace(proj_dir: Path) -> None:
    (proj_dir / "work").mkdir(parents=True, exist_ok=True)
    (proj_dir / "web" / "vendor").mkdir(parents=True, exist_ok=True)
    for fname in ["timing.py", "render.py", "sheet.py", "mix.py"]:
        shutil.copy2(ENGINE_DIR / fname, proj_dir / fname)
    for fname in ["index.html", "motion.js"]:
        shutil.copy2(ENGINE_DIR / "web" / fname, proj_dir / "web" / fname)
    for vf in (ENGINE_DIR / "web" / "vendor").iterdir():
        shutil.copy2(vf, proj_dir / "web" / "vendor" / vf.name)


def run_timing(proj_dir: Path, script_text: str) -> dict:
    # Split into one sentence per line so timing.py creates beat-synced segments & captions
    sentences = [s.strip() for s in re.split(r"(?<=[.!?।])\s+", script_text.strip()) if s.strip()]
    script_path = proj_dir / "work" / "script.txt"
    script_path.write_text("\n".join(sentences) + "\n", encoding="utf-8")
    subprocess.run(
        [sys.executable, "timing.py", "work/voice.mp3", "work/script.txt", "--out", "work/phrases"],
        cwd=proj_dir, check=True,
    )
    return json.loads((proj_dir / "work" / "phrases" / "phrases.json").read_text(encoding="utf-8"))


def preflight_chromium(proj_dir: Path) -> tuple[bool, str]:
    opts = Options()
    opts.binary_location = "/usr/bin/chromium"
    for arg in [
        "--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
        "--allow-file-access-from-files", "--disable-web-security",
        "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist", "--window-size=540,960",
    ]:
        opts.add_argument(arg)
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    driver = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
    try:
        driver.get("file://" + str((proj_dir / "web" / "index.html").resolve()))
        t0 = time.time()
        while time.time() - t0 < 15:
            if driver.execute_script("return window.ready === true;"):
                break
            time.sleep(0.15)
        else:
            logs = "\n".join(str(e) for e in driver.get_log("browser"))
            return False, f"Page never became ready. Logs:\n{logs}"
        driver.execute_script("window.renderFrame(0);")
        severe = [e for e in driver.get_log("browser") if e.get("level") == "SEVERE"]
        if severe:
            return False, f"Console SEVERE errors: {severe}"
        return True, "OK"
    except Exception as exc:
        return False, str(exc)
    finally:
        driver.quit()


def generate_scene_code(
    client: genai.Client,
    model: str,
    story: dict,
    phrases: dict,
    proj_dir: Path,
    prior_error: str = "",
) -> None:
    ref_files = {
        "web/paint.js": (TEMPLATE_DIR / "web" / "paint.js").read_text(),
        "web/toon.js": (TEMPLATE_DIR / "web" / "toon.js").read_text(),
        "web/story.js": (TEMPLATE_DIR / "web" / "story.js").read_text(),
        "web/main.js": (TEMPLATE_DIR / "web" / "main.js").read_text(),
        "audio.py": (TEMPLATE_DIR / "audio.py").read_text(),
    }
    err_note = f"\nFix this error from the previous attempt:\n{prior_error}\n" if prior_error else ""
    prompt = f"""
Generate the 5 story-specific files for a 3D Three.js + 2D bean-head cartoon vertical short (540x960 canvas, upscaled to 1080x1920 @ 30fps).

STORY:
{json.dumps(story, indent=2)}

EXACT VOICEOVER TIMING (phrases.json):
{json.dumps(phrases, indent=2)}
{err_note}
HARD REQUIREMENTS:
- Follow the exact architecture, imports, exports, `window.renderFrame`, and `window.ready = true;` contract from the reference files below.
- Match `TOTAL_FRAMES` in `web/story.js` and `DUR` in `audio.py` to the exact duration in `phrases.json`.
- Keep all diegetic text crisp, English/Latin non-mirrored, and cleanly positioned above character heads (board y=2.56, sign y=4.64, actors scale 0.90-0.96, camera z >= 5.6).
- Include at least one open 3D outdoor/landmark shot (hiding the studio/board group during that shot) plus dynamic animated board cutaways.
- Synthesize original theme-appropriate stereo music (`work/music.wav`) and synced SFX (`work/sfx.wav`) at 48000 Hz in `audio.py`.

REFERENCE TEMPLATE FILES:
{json.dumps(ref_files)}

Return ONLY valid JSON with exact keys:
{{"web/paint.js": "...", "web/toon.js": "...", "web/story.js": "...", "web/main.js": "...", "audio.py": "..."}}
"""
    files = call_gemini_json(client, model, prompt)
    for rel, content in files.items():
        target = proj_dir / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    print(f"[codegen] Wrote {len(files)} generated scene/audio files -> {proj_dir}")


def send_review_webhook(payload: dict, qa_sheet: Path, thumbnail: Path) -> None:
    url = os.getenv("REVIEW_WEBHOOK_URL", "").strip()
    if not url:
        print("[webhook] REVIEW_WEBHOOK_URL not set; skipping webhook notification.")
        return
    with qa_sheet.open("rb") as f_qa, thumbnail.open("rb") as f_th:
        r = requests.post(
            url,
            data={"metadata": json.dumps(payload)},
            files={
                "qa_sheet": (qa_sheet.name, f_qa, "image/jpeg"),
                "thumbnail": (thumbnail.name, f_th, "image/jpeg"),
            },
            timeout=30,
        )
    r.raise_for_status()
    print(f"[webhook] Sent review notification (QA + thumbnail) -> {url} (HTTP {r.status_code})")


def main():
    load_dotenv()
    ap = argparse.ArgumentParser()
    ap.add_argument("--topic", default="surprising historical planning and engineering facts")
    ap.add_argument("--lang", choices=["en", "te", "both"], default="en")
    ap.add_argument("--gap-days", type=int, default=3, help="Days between scheduled YouTube uploads (default: 3)")
    ap.add_argument("--workers", type=int, default=int(os.getenv("RENDER_WORKERS", "3")))
    args = ap.parse_args()

    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"].strip())
    model = (os.getenv("GEMINI_MODEL") or "gemini-helium").strip()
    # model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

    history = load_history()
    story = generate_story_package(client, model, args.topic, history)
    stamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
    base_slug = slugify(story.get("slug") or story["title"])

    langs = ["en", "te"] if args.lang == "both" else [args.lang]
    for lang in langs:
        proj_dir = RUNS_DIR / f"{stamp}_{base_slug}_{lang}"
        setup_project_workspace(proj_dir)

        script = story["english_script"] if lang == "en" else story["telugu_script"]
        voice_id = os.environ["ELEVENLABS_VOICE_ID_EN"] if lang == "en" else os.environ["ELEVENLABS_VOICE_ID_TE"]
        synthesize_elevenlabs(script, voice_id, proj_dir / "work" / "voice.mp3")
        phrases = run_timing(proj_dir, script)

        err = ""
        for attempt in range(1, 4):
            generate_scene_code(client, model, story, phrases, proj_dir, prior_error=err)
            ok, msg = preflight_chromium(proj_dir)
            if ok:
                print(f"[preflight] Attempt {attempt} passed!")
                break
            print(f"[preflight] Attempt {attempt} failed: {msg}")
            err = msg
        else:
            raise RuntimeError(f"Scene code failed Chromium preflight after 3 attempts: {err}")

        out_mp4 = proj_dir / "out" / f"{base_slug}_{lang}.mp4"
        qa_report = build_short(proj_dir, out_mp4, workers=args.workers)

        # Pick hero frame (~75% through video, usually the big 3D twist reveal) and build header thumbnail
        qa_frames = sorted((proj_dir / "out" / "qa_frames").glob("f*.jpg"))
        hero_frame = qa_frames[min(len(qa_frames) - 1, 8)] if qa_frames else (proj_dir / "frames" / "f0060.jpg")
        thumb_path = proj_dir / "out" / f"{base_slug}_{lang}_thumbnail.jpg"
        create_thumbnail(
            hero_frame,
            story.get("header_text", story["title"]),
            thumb_path,
            badge_text=story.get("badge_text", "TRUE STORY"),
        )

        planned_publish_at = compute_next_publish_at(SCHEDULE_FILE, gap_days=args.gap_days)
        meta_path = proj_dir / "metadata.json"
        meta = {
            "title": story["title"],
            "header_text": story.get("header_text", story["title"]),
            "badge_text": story.get("badge_text", "TRUE STORY"),
            "language": lang,
            "description": story["youtube_description"],
            "tags": story.get("tags", []),
            "hashtags": story.get("hashtags", ["#shorts"]),
            "thumbnail_path": str(thumb_path),
            "metadata_path": str(meta_path),
            "planned_publish_at": planned_publish_at,
            "gap_days": args.gap_days,
            "qa": qa_report,
        }
        meta_path.write_text(json.dumps(meta, indent=2))
        send_review_webhook(meta, Path(qa_report["qa_sheet_path"]), thumb_path)

    history.append(story["title"])
    save_history(history)
    print(f"[done] Completed automated run for: {story['title']}")


if __name__ == "__main__":
    main()
