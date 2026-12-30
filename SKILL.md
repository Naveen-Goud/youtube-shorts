# Viral 3D & Cartoon YouTube Shorts Skill (v3 — Bilingual EN + TE)

This file is read directly by `orchestrator.py` on every run. It controls storytelling retention, smooth animation flow, crisp imagery, captions, sound, and dual-language publishing.

---

## 1. Story Selection: Keep Viewers Waiting Until the Last Second
Pick a documented, real-world story that creates a **strong open loop**—something that makes viewers stay until the very end to see how it turns out.
- You do **not** need to force suspense, drama, surprise, and emotion into every single video. Choose whichever natural hook fits the story best (curiosity gap, surprising twist, clever trick, emotional turn, or hidden mechanism) as long as it **makes the viewer wait for the payoff**.
- Avoid dry textbook facts or giving away the answer in the first sentence.
- **Length & Rhythm**: ~35–42 seconds spoken (~90–110 words, **7–10 short lines**).
- **One line = one sentence = one beat**: Write one complete sentence per line (6–18 words each) so scene cuts and captions lock cleanly to natural pauses.
- **Spoken format**: Spell out numbers naturally (`"nineteen forty three"`). Zero stage directions, brackets, emoji, or em dashes (`—`).
- **Bilingual Dual-Release (`en` + `te`)**: Generate both an engaging English version (`english_script`, `title`, `youtube_description`) and a natural, conversational Telugu version (`telugu_script`, `telugu_title`, `telugu_description`) of the exact same story so both audiences watch the release simultaneously.

---

## 2. Proper Animation, Smooth Flow Motions & Crisp Imagery
- **Zero Jumping or Teleporting**: Never snap any 2D character or 3D object's `x`, `y`, `scale`, or `rotation` with raw `if (f > cut)` jumps inside a shot. Always interpolate using cubic smoothstep (`sstep(a, b, t)`) or `easeIO` over **12–18 frames (0.4–0.6s)**.
- **Flow Between Scenes**: Align every cut strictly to sentence boundaries from `phrases.json`, cutting **3–4 frames (0.12s) early** so visuals lead the narration smoothly. Add a gentle **10-frame dolly, push-in, or wipe/fade transition** between major scenes.
- **Continuous Living Motion**: Every frame must stay alive—gentle character breathing (`Math.sin(t * 2.4) * 0.025`), periodic eye blinks, drifting particles/clouds, flowing signal lines, or slow camera drift (`0.4–0.6 Hz`, amplitude `0.002–0.004`). Keep `max_freeze < 0.40s`.
- **One Deliberate Camera Move per Shot**: Slow push-in, lateral slide, crane, or gentle orbit across `2.0–4.5s`. Never hold a completely static shot.
- **Crisp, Perfect Images (No Blur, No Clutter, No Clipping)**:
  - Render cleanly at `540x960` upscaled with Lanczos to `1080x1920 @ 30fps`.
  - Keep camera `z >= 5.6`, actors scale `0.90–0.96`, studio board `y = 2.56`, top sign `y = 4.64`.
  - Use **bevelled geometry** (`RoundedBoxGeometry`, `LatheGeometry`, `TubeGeometry`, `InstancedMesh`) and **procedural canvas textures** (subtle color + roughness/bump variation—never flat untextured boxes).
  - Ground every object flush with its surface plus a soft contact shadow.
  - Use **strong figure-ground contrast**: warm motivated key light + cool hemisphere fill (`0.2–0.35`) + local practical lights inside dark cutaways.
  - Include at least **one open 3D outdoor/cutaway reveal** (hiding the studio/board group cleanly, never muddy semi-transparent walls) and **one animated diagram/chart cutaway**.
  - All in-scene text must be crisp, short (2–4 words), high-contrast, and non-mirrored.
- **Caption & UI Safe Zone**: Keep the **bottom 20%** of the vertical frame clear of faces and key labels so burned-in Shorts captions (`MarginV=340`) and YouTube UI buttons never overlap artwork.

---

## 3. Anti-Bug Guardrails (Zero Black Frames & Fast CPU Renders)
- Always clamp `Math.pow(Math.max(x, 0), y)` / `pow(max(x, 0.0), y)` to prevent NaN black frames.
- Never call `Vector3.copy(color)`—use `.set(c.r, c.g, c.b)`.
- Always call `group.updateMatrixWorld(true)` before `localToWorld(...)`.
- Avoid GPU-only multi-sample motion blur (`mb: 3`) and heavy ray-marched shaders so headless Chromium SwiftShader renders cleanly and fast.
- Ensure `TOTAL_FRAMES` in `web/story.js` and `DUR` in `audio.py` match `phrases.json` exactly.

---

## 4. Audio, Captions & QA Gates
- **Voiceover**: Default to **Gemini TTS** (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts`, `v1beta`) for cost-friendly, expressive English and Telugu narration.
- **Sound Design (`audio.py`)**: Original theme-matched stereo music (`work/music.wav`) + event-synced SFX (`whoosh` on cuts, `pop` on callout tags, subtle roomtone, mechanical/action cues) at `48000 Hz`.
- **Mix & Master**: Linear mix with music at `-6 dB` and SFX `<= -6 dB`; master to `~-14 LUFS` with `-1 dBFS` limiter.
- **Captions**: Burn in crisp 3–5 word centered ASS Shorts captions (`work/captions.ass`) synced to sentence timestamps from `phrases.json` (`DejaVu Sans` for English, `Lohit Telugu` for Telugu).
- **Hard QA Gates**: `0` black frames, max freeze `< 0.40s`, `1080x1920`, `30 fps`, H.264 CRF 17 + AAC 192k.

---

## 5. Thumbnail, SEO & Dual-Language 3-Day 06:00 AM IST Schedule
- **Thumbnail**: Hero reveal frame (~70–75% through video) with bold 3–5 word `header_text` + 2-word `badge_text`.
- **Upload Strategy**: Every 3 days, generate **both English and Telugu** versions of the same story, upload both earlier as **`private`**, and schedule **both with the exact same `publishAt` (`06:00 AM IST` / `00:30 UTC`)** so both go **`public`** simultaneously.
