#!/usr/bin/env python3
"""Mix voiceover (unchanged) with music at exactly 50% gated RMS (-6.0 dB) and SFX <= 50% with peaks capped."""
import subprocess
import sys
import wave
import numpy as np

SR = 44100

def load_mono(path):
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32).copy()

def gated_rms(sig, win_ms=50, gate_db=-26.0):
    hop = int(SR * win_ms / 1000)
    n = len(sig) // hop
    if n == 0:
        return float(np.sqrt(np.mean(sig ** 2) + 1e-12))
    blocks = sig[:n * hop].reshape(n, hop)
    b_rms = np.sqrt(np.mean(blocks ** 2, axis=1) + 1e-12)
    peak_b = np.max(b_rms) + 1e-12
    active = b_rms[20.0 * np.log10(b_rms / peak_b + 1e-12) > gate_db]
    if len(active) == 0:
        return float(np.sqrt(np.mean(sig ** 2) + 1e-12))
    return float(np.sqrt(np.mean(active ** 2)))

def db(ratio):
    return 20.0 * np.log10(max(ratio, 1e-12))

def main():
    voice_path, music_path, sfx_path = sys.argv[1], sys.argv[2], sys.argv[3]
    out_path = sys.argv[4] if len(sys.argv) > 4 else "work/mix_raw.wav"

    voice = load_mono(voice_path)
    music = load_mono(music_path)
    sfx = load_mono(sfx_path)

    N = len(voice)
    def fit(x):
        if len(x) >= N:
            return x[:N]
        return np.pad(x, (0, N - len(x)))
    music = fit(music)
    sfx = fit(sfx)

    v_rms = gated_rms(voice)
    v_peak = float(np.max(np.abs(voice)) + 1e-12)

    # Lock music to EXACTLY 50% of voice gated RMS (-6.0 dB)
    m_rms = gated_rms(music)
    music_scaled = music * (0.5 * v_rms / max(m_rms, 1e-9))

    # Lock SFX to 50% of voice gated RMS, and cap peaks at 0.7x voice peak
    s_rms = gated_rms(sfx, gate_db=-20.0)
    sfx_scaled = sfx * (0.48 * v_rms / max(s_rms, 1e-9))
    max_sfx_peak = 0.70 * v_peak
    s_peak = float(np.max(np.abs(sfx_scaled)) + 1e-12)
    if s_peak > max_sfx_peak:
        sfx_scaled *= (max_sfx_peak / s_peak)

    # Pure linear sum (no ducking, no compression on voice/music ratio)
    mix = voice + music_scaled + sfx_scaled
    # Prevent digital clipping in intermediate float->int16 wav via single linear headroom scale
    m_peak = float(np.max(np.abs(mix)) + 1e-12)
    if m_peak > 0.96:
        headroom = 0.96 / m_peak
        voice_out = voice * headroom
        music_scaled *= headroom
        sfx_scaled *= headroom
        mix *= headroom
    else:
        voice_out = voice

    # Measure final exact levels
    v_f = gated_rms(voice_out)
    m_f = gated_rms(music_scaled)
    s_f = gated_rms(sfx_scaled, gate_db=-20.0)
    print(f"Voice gated RMS: {db(v_f):.2f} dBFS | peak: {db(np.max(np.abs(voice_out))):.2f} dBFS")
    print(f"Music vs Voice:  {db(m_f / v_f):+.2f} dB (target -6.00 dB = 50%)")
    print(f"SFX   vs Voice:  {db(s_f / v_f):+.2f} dB (target <= -6.00 dB) | SFX/Voice peak: {np.max(np.abs(sfx_scaled)) / np.max(np.abs(voice_out)):.2f}x")

    pcm = np.clip(mix * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"Wrote {out_path}")

if __name__ == "__main__":
    main()
