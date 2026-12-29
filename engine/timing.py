#!/usr/bin/env python3
"""Align narration script phrases to voiceover audio using silence/speech segmentation + DP."""
import argparse
import json
import os
import re
import subprocess
import numpy as np

FPS = 30

def load_audio_mono(path, sr=16000):
    cmd = [
        "ffmpeg", "-v", "error", "-i", path,
        "-ac", "1", "-ar", str(sr), "-f", "f32le", "-"
    ]
    raw = subprocess.check_output(cmd)
    samples = np.frombuffer(raw, dtype=np.float32)
    return samples, sr

def get_duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]).decode().strip()
    return float(out)

def detect_speech_segments(samples, sr, frame_ms=10, thresh_db=-36.0, min_silence_s=0.18, min_speech_s=0.12):
    hop = int(sr * frame_ms / 1000)
    n_frames = len(samples) // hop
    frames = samples[:n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    peak = np.max(rms) + 1e-12
    db = 20.0 * np.log10(rms / peak + 1e-12)
    is_speech = db > thresh_db

    # Close short silences (< min_silence_s)
    min_sil_frames = int(min_silence_s * 1000 / frame_ms)
    i = 0
    while i < n_frames:
        if not is_speech[i]:
            j = i
            while j < n_frames and not is_speech[j]:
                j += 1
            if i > 0 and j < n_frames and (j - i) < min_sil_frames:
                is_speech[i:j] = True
            i = j
        else:
            i += 1

    segs = []
    i = 0
    while i < n_frames:
        if is_speech[i]:
            j = i
            while j < n_frames and is_speech[j]:
                j += 1
            t0 = i * frame_ms / 1000.0
            t1 = j * frame_ms / 1000.0
            if (t1 - t0) >= min_speech_s:
                segs.append((round(t0, 3), round(t1, 3)))
            i = j
        else:
            i += 1
    return segs

def count_syllables(text):
    total = 0
    latin_words = re.findall(r"[A-Za-z']+", text.lower())
    for w in latin_words:
        groups = re.findall(r"[aeiouy]+", w)
        total += max(1, len(groups))
    non_latin = re.sub(r"[A-Za-z0-9'\s\.,!?;:\-\"()]+", "", text)
    if non_latin:
        total += max(1, int(round(len(non_latin) * 0.45)))
    return max(1, total)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("voice")
    ap.add_argument("script")
    ap.add_argument("--out", default="work")
    args = ap.parse_args()

    duration = get_duration(args.voice)
    total_frames = int(round(duration * FPS))
    samples, sr = load_audio_mono(args.voice)

    # Detect segments at a few silence thresholds to inspect cleanly
    segs = detect_speech_segments(samples, sr, min_silence_s=0.22, thresh_db=-34.0)
    print(f"Duration: {duration:.3f}s -> {total_frames} frames @ {FPS} fps")
    print(f"Detected {len(segs)} speech segments:")
    for idx, (s, e) in enumerate(segs):
        gap = (segs[idx][0] - segs[idx-1][1]) if idx > 0 else s
        print(f"  seg {idx:2d}: {s:6.3f}s - {e:6.3f}s (dur={e-s:5.3f}s, gap_before={gap:5.3f}s) | frames {round(s*FPS):4d}-{round(e*FPS):4d}")

    with open(args.script, "r") as f:
        lines = [ln.strip() for ln in f if ln.strip()]

    # Align lines to speech segments using DP matching syllables to speech duration
    # If len(segs) == len(lines), 1-to-1! Otherwise DP groups contiguous segments per line.
    N = len(lines)
    M = len(segs)
    syls = [count_syllables(ln) for ln in lines]
    total_syls = sum(syls)
    total_speech = sum(e - s for s, e in segs)
    rate = total_speech / max(1, total_syls)

    if M >= N:
        # DP: dp[i][j] = min cost to align first i lines to first j segments
        INF = 1e18
        dp = [[INF] * (M + 1) for _ in range(N + 1)]
        back = [[-1] * (M + 1) for _ in range(N + 1)]
        dp[0][0] = 0.0
        for i in range(1, N + 1):
            exp_dur = syls[i - 1] * rate
            for j in range(i, M - (N - i) + 1):
                for k in range(i - 1, j):
                    # line i-1 gets segs[k..j-1]
                    seg_speech = sum(segs[u][1] - segs[u][0] for u in range(k, j))
                    internal_gap = sum(segs[u][0] - segs[u-1][1] for u in range(k + 1, j))
                    # penalize duration mismatch and long internal gaps
                    cost = abs(seg_speech - exp_dur) ** 2 + 4.0 * max(0.0, internal_gap - 0.35) ** 2
                    if dp[i - 1][k] + cost < dp[i][j]:
                        dp[i][j] = dp[i - 1][k] + cost
                        back[i][j] = k
        spans = []
        j = M
        for i in range(N, 0, -1):
            k = back[i][j]
            spans.append((k, j - 1))
            j = k
        spans.reverse()
        phrases = []
        for idx, (ln, (k0, k1)) in enumerate(zip(lines, spans)):
            t0 = segs[k0][0]
            t1 = segs[k1][1]
            phrases.append({
                "index": idx,
                "text": ln,
                "start_s": t0,
                "end_s": t1,
                "start_frame": int(round(t0 * FPS)),
                "end_frame": int(round(t1 * FPS)),
                "segments": segs[k0:k1 + 1]
            })
    else:
        # Fallback proportional
        phrases = []
        cur = 0.0
        for idx, (ln, sy) in enumerate(zip(lines, syls)):
            dur = duration * sy / total_syls
            phrases.append({
                "index": idx,
                "text": ln,
                "start_s": round(cur, 3),
                "end_s": round(cur + dur, 3),
                "start_frame": int(round(cur * FPS)),
                "end_frame": int(round((cur + dur) * FPS)),
            })
            cur += dur

    os.makedirs(args.out, exist_ok=True)
    out_path = os.path.join(args.out, "phrases.json")
    data = {
        "duration": round(duration, 6),
        "fps": FPS,
        "total_frames": total_frames,
        "phrases": phrases,
    }
    with open(out_path, "w") as f:
        json.dump(data, f, indent=2)
    print(f"\nWrote {out_path}:")
    for p in phrases:
        print(f"  [{p['index']}] {p['start_s']:6.2f}s–{p['end_s']:6.2f}s (f {p['start_frame']:4d}–{p['end_frame']:4d}): {p['text']}")

if __name__ == "__main__":
    main()
