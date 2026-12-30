#!/usr/bin/env python3
"""Standalone builder: mixes audio, renders all frames, burns Shorts captions, masters loudness, encodes 1080x1920 MP4, and runs QA."""
import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
import cv2
import numpy as np


def run(cmd, cwd, capture=False, env=None):
    print(f"[cmd] {' '.join(cmd)}")
    return subprocess.run(cmd, cwd=cwd, check=True, capture_output=capture, text=True, env=env)


def get_audio_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def _ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def build_captions_ass(project_dir: Path) -> Path | None:
    phrases_path = project_dir / "work" / "phrases" / "phrases.json"
    if not phrases_path.exists():
        return None
    data = json.loads(phrases_path.read_text(encoding="utf-8"))
    phrases = data.get("phrases") or data.get("segments") or (data if isinstance(data, list) else [])
    if not phrases:
        return None

    all_text = " ".join((p.get("text") or "") for p in phrases)
    has_telugu = bool(re.search(r"[\u0C00-\u0C7F]", all_text))
    font_name = "Lohit Telugu" if has_telugu else "DejaVu Sans"
    font_size = 62 if has_telugu else 68

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Shorts,{font_name},{font_size},&H00FFFFFF,&H0000FFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,6,2,2,70,70,340,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    for p in phrases:
        text = (p.get("text") or "").strip()
        t0 = float(p.get("start_s", p.get("start", 0.0)))
        t1 = float(p.get("end_s", p.get("end", t0 + 1.5)))
        words = text.split()
        if not words or t1 <= t0:
            continue
        chunks = [" ".join(words[i:i + 4]) for i in range(0, len(words), 4)]
        total_chars = sum(len(c) for c in chunks) or 1
        cur = t0
        for idx, ch in enumerate(chunks):
            dur = (t1 - t0) * (len(ch) / total_chars)
            nxt = t1 if idx == len(chunks) - 1 else min(t1, cur + dur)
            safe = ch.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")
            events.append(f"Dialogue: 0,{_ass_time(cur)},{_ass_time(nxt)},Shorts,,0,0,0,,{safe}")
            cur = nxt

    ass_path = project_dir / "work" / "captions.ass"
    ass_path.write_text(header + "\n".join(events) + "\n", encoding="utf-8")
    return ass_path


def build_short(project_dir: Path, output_mp4: Path, workers: int = 3) -> dict:
    project_dir = project_dir.resolve()
    voice_path = project_dir / "work" / "voice.mp3"
    if not voice_path.exists():
        raise FileNotFoundError(f"Missing voiceover: {voice_path}")

    dur = get_audio_duration(voice_path)
    total_frames = int(round(dur * 30.0))
    max_frame = total_frames - 1
    print(f"[build] Voice duration: {dur:.3f}s -> {total_frames} frames (0..{max_frame})")

    (project_dir / "frames").mkdir(parents=True, exist_ok=True)
    (project_dir / "out" / "qa_frames").mkdir(parents=True, exist_ok=True)

    # 1. Synthesize music + SFX with stripped env (no API keys exposed)
    safe_env = {
        k: os.environ[k]
        for k in ("PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "TEMP", "TMP", "SYSTEMROOT")
        if k in os.environ
    }
    run([sys.executable, "audio.py"], cwd=project_dir, env=safe_env)
    run([sys.executable, "mix.py", "work/voice.mp3", "work/music.wav", "work/sfx.wav", "work/mix_raw.wav"], cwd=project_dir)

    # 2. Render all frames on-twos
    env = os.environ.copy()
    env["RESUME"] = "1"
    subprocess.run(
        [sys.executable, "render.py", "frames", f"0-{max_frame}",
         "--workers", str(workers), "--on-twos", "--max-frame", str(max_frame)],
        cwd=project_dir, env=env, check=True,
    )

    # 3. Single linear loudness gain to ~-14 LUFS + -1 dBFS true-peak limiter
    res = run(
        ["ffmpeg", "-hide_banner", "-i", "work/mix_raw.wav",
         "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"],
        cwd=project_dir, capture=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", res.stderr, re.S)
    input_i = float(json.loads(m.group(0))["input_i"])
    gain_db = -14.0 - input_i
    print(f"[audio] mix_raw={input_i:.2f} LUFS -> linear gain {gain_db:+.2f} dB + -1 dBFS limiter")

    run(
        ["ffmpeg", "-y", "-hide_banner", "-i", "work/mix_raw.wav",
         "-af", f"volume={gain_db:.3f}dB,alimiter=limit=0.891:attack=5:release=50:level=false",
         "-ar", "48000", "-ac", "2", "work/mix_master.wav"],
        cwd=project_dir, capture=True,
    )

    captions_ass = build_captions_ass(project_dir)
    vf_chain = "scale=1080:1920:flags=lanczos"
    if captions_ass and captions_ass.exists():
        vf_chain += ",ass=work/captions.ass"
    vf_chain += ",format=yuv420p"

    # 4. Encode 1080x1920 30fps H.264 CRF 17 + AAC 192k (with burned-in Shorts captions)
    output_mp4 = output_mp4.resolve()
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    run(
        ["ffmpeg", "-y", "-hide_banner",
         "-framerate", "30", "-i", "frames/f%04d.jpg",
         "-i", "work/mix_master.wav",
         "-vf", vf_chain,
         "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-r", "30",
         "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
         "-movflags", "+faststart", "-shortest", str(output_mp4)],
        cwd=project_dir, capture=True,
    )

    # 5. Final QA: loudness, black frames, freeze detection
    res2 = run(
        ["ffmpeg", "-hide_banner", "-i", str(output_mp4),
         "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"],
        cwd=project_dir, capture=True,
    )
    m2 = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", res2.stderr, re.S)
    s2 = json.loads(m2.group(0))
    final_lufs = float(s2["input_i"])
    final_tp = float(s2["input_tp"])

    cap = cv2.VideoCapture(str(output_mp4))
    prev, run_len, max_run, black_frames, total = None, 0, 0, 0, 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        total += 1
        small = cv2.resize(frame, (135, 240))
        if small.mean() < 3.0:
            black_frames += 1
        if prev is not None:
            diff = float(np.abs(small.astype(np.float32) - prev.astype(np.float32)).mean())
            if diff < 0.05:
                run_len += 1
                max_run = max(max_run, run_len)
            else:
                run_len = 0
        prev = small
    cap.release()

    max_freeze_s = max_run / 30.0
    if black_frames > 0:
        raise RuntimeError(f"QA FAILED: {black_frames} black frames detected.")
    if max_freeze_s >= 0.400:
        raise RuntimeError(f"QA FAILED: freeze run of {max_freeze_s:.3f}s (>= 0.400s).")

    # 6. Extract 12-frame QA contact sheet
    qa_dir = project_dir / "out" / "qa_frames"
    for f in qa_dir.glob("*.jpg"):
        f.unlink()
    final_dur = get_audio_duration(output_mp4)
    for i in range(12):
        ts = max(0.1, min(final_dur - 0.15, (i + 0.5) * final_dur / 12.0))
        out_img = qa_dir / f"f{int(ts * 30):04d}.jpg"
        run(
            ["ffmpeg", "-y", "-hide_banner", "-ss", f"{ts:.3f}", "-i", str(output_mp4),
             "-frames:v", "1", "-q:v", "3", str(out_img)],
            cwd=project_dir, capture=True,
        )
    qa_sheet = project_dir / "out" / "qa_sheet.jpg"
    run([sys.executable, "sheet.py", "out/qa_frames", str(qa_sheet), "4"], cwd=project_dir)

    report = {
        "mp4_path": str(output_mp4),
        "qa_sheet_path": str(qa_sheet),
        "duration_s": round(final_dur, 3),
        "frames": total,
        "size_mb": round(output_mp4.stat().st_size / (1024 * 1024), 2),
        "lufs": round(final_lufs, 2),
        "true_peak_dbtp": round(final_tp, 2),
        "black_frames": black_frames,
        "max_freeze_s": round(max_freeze_s, 3),
    }
    print("[QA PASSED]", json.dumps(report, indent=2))
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--workers", type=int, default=int(os.getenv("RENDER_WORKERS", "3")))
    args = ap.parse_args()
    build_short(Path(args.project), Path(args.output), workers=args.workers)


if __name__ == "__main__":
    main()
