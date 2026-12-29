import math
import wave
import numpy as np

SR = 48000
DUR = 51.331
N = int(round(DUR * SR))

def write_wav(path, stereo):
    stereo = np.clip(stereo, -0.99, 0.99)
    pcm = (stereo * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

def add_note(buf, t0, dur, freq, amp=0.11, kind="piano", pan=0.0):
    i0 = int(t0 * SR)
    n = int(dur * SR)
    if i0 >= N or n <= 0:
        return
    i1 = min(N, i0 + n)
    n = i1 - i0
    t = np.arange(n, dtype=np.float32) / SR
    if kind == "piano":
        sig = (np.sin(2*np.pi*freq*t) + 0.42*np.sin(4*np.pi*freq*t) + 0.16*np.sin(6*np.pi*freq*t)) * np.exp(-t * 5.2)
    elif kind == "bass":
        sig = (np.sin(2*np.pi*freq*t) + 0.25*np.sin(4*np.pi*freq*t)) * np.exp(-t * 3.8)
    elif kind == "bell":
        sig = (np.sin(2*np.pi*freq*t) + 0.30*np.sin(2*np.pi*freq*2.75*t)) * np.exp(-t * 4.0)
    else:
        sig = np.sin(2*np.pi*freq*t) * np.exp(-t * 6.0)
    sig *= amp
    l_gain = math.cos((pan + 1.0) * math.pi / 4.0)
    r_gain = math.sin((pan + 1.0) * math.pi / 4.0)
    buf[i0:i1, 0] += sig * l_gain
    buf[i0:i1, 1] += sig * r_gain

# ---------- 1. Synthesized 1920s Playful Ragtime Piano & Upright Bass Bed ----------
music = np.zeros((N, 2), dtype=np.float32)
# Playful C-major / A7 / D7 / G7 stride ragtime progression
prog = [
    (130.81, [261.63, 329.63, 392.00, 523.25]),  # C
    (110.00, [220.00, 277.18, 329.63, 440.00]),  # A7
    (146.83, [293.66, 369.99, 440.00, 587.33]),  # D7
    (196.00, [246.94, 293.66, 392.00, 493.88]),  # G7
]
beat = 0.44
t = 0.0
step = 0
while t < DUR - 0.4:
    # Brief comic pause right before the big twist at 35.5s
    if 35.35 <= t < 35.75:
        t += beat
        step += 1
        continue
    bass, chord = prog[(step // 4) % len(prog)]
    if step % 2 == 0:
        add_note(music, t, beat * 0.9, bass, amp=0.13, kind="bass", pan=-0.15)
    else:
        for cn in chord[:3]:
            add_note(music, t, beat * 0.55, cn, amp=0.055, kind="piano", pan=0.18)
    # Syncopated ragtime melody note
    mel = chord[(step * 3) % len(chord)]
    add_note(music, t, beat * 0.75, mel, amp=0.095, kind="piano", pan=0.22 if step % 2 == 0 else -0.22)
    t += beat
    step += 1

fade_n = int(1.2 * SR)
music[-fade_n:] *= np.linspace(1.0, 0.0, fade_n)[:, None]
write_wav("work/music.wav", music)

# ---------- 2. Synthesized Story-Synced SFX ----------
sfx = np.zeros((N, 2), dtype=np.float32)
rng = np.random.default_rng(1925)

def add_whoosh(t0, dur=0.28, amp=0.09):
    i0 = int(t0 * SR)
    n = int(dur * SR)
    if i0 + n >= N: return
    tt = np.arange(n, dtype=np.float32) / SR
    noise = rng.normal(0, 1, n).astype(np.float32)
    kernel = np.ones(18, dtype=np.float32) / 18.0
    noise = np.convolve(noise, kernel, mode="same")
    env = np.sin(np.pi * tt / dur) * amp
    sfx[i0:i0+n, 0] += noise * env
    sfx[i0:i0+n, 1] += noise * env

def add_thump(t0, amp=0.18, f0=140.0):
    i0 = int(t0 * SR)
    n = int(0.18 * SR)
    if i0 + n >= N: return
    tt = np.arange(n, dtype=np.float32) / SR
    sig = np.sin(2*np.pi*(f0 * np.exp(-tt*8.0))*tt) * np.exp(-tt * 14.0) * amp
    sfx[i0:i0+n, 0] += sig
    sfx[i0:i0+n, 1] += sig

def add_chime(t0, freqs=(523.25, 659.25, 783.99, 1046.50), amp=0.11):
    for k, fr in enumerate(freqs):
        add_note(sfx, t0 + k * 0.055, 0.65, fr, amp=amp, kind="bell", pan=(k - 1.5) * 0.25)

# Scene transitions
for f_cut in [217, 460, 893, 1066, 1383]:
    add_whoosh(f_cut / 30.0, dur=0.26, amp=0.09)

# Rubber stamp thud for COPYRIGHT TRAP (f 620)
add_thump(620 / 30.0, amp=0.19, f0=150.0)
# Comic alarm/gavel thump for COPYCAT! (f 985)
add_thump(985 / 30.0, amp=0.19, f0=180.0)
add_chime(985 / 30.0, freqs=(587.33, 554.37, 493.88), amp=0.10)
# Hammer knocks at real Agloe store (f 1140, 1155, 1185) + IT'S REAL! chime
add_thump(1140 / 30.0, amp=0.13, f0=260.0)
add_thump(1155 / 30.0, amp=0.13, f0=260.0)
add_chime(1185 / 30.0, freqs=(523.25, 659.25, 783.99), amp=0.11)
# Finale 100% INNOCENT! chime (f 1440)
add_chime(1440 / 30.0, freqs=(523.25, 659.25, 783.99, 1046.50), amp=0.12)

write_wav("work/sfx.wav", sfx)
print("Synthesized 1920s ragtime music and SFX successfully.")
