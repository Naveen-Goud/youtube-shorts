# 3D & Cartoon YouTube Shorts Production Skill (v2 — Cinematic 3D Upgrade)

This file defines the mandatory storytelling, 3D visual craft, smooth camera/character animation, caption, sound design, and YouTube SEO rules read by `orchestrator.py` on every run. Edit any rule here to tune the style, pacing, or visual quality of future Shorts.

---

## 1. Story & Script Standards
- **Pacing & length**: Target **~2.6 words/second** (35–42 seconds total ≈ **90–110 words**, **7–10 lines**).
- **One line = one beat = one shot**: Write **one complete sentence per line** (6–18 words per line). Never collapse the script into a single paragraph—line breaks drive both scene transitions and caption timing.
- **Spoken naturalness**: Spell out all numbers and units as spoken (`"nineteen forty three"`, `"two point four five gigahertz"`). Zero stage directions, brackets, emoji, or em dashes (`—`); use commas and periods.
- **4-Beat Structure**:
  1. **Hook (line 1, 0–4s)**: A surprising claim or visual paradox that makes sense even with the sound off, showing the hero object or scene immediately.
  2. **The Key Part / Problem (line 2)**: Name the exact mechanism, constraint, or challenge.
  3. **Step-by-Step Mechanism / Twist (middle lines)**: One concrete visual step per line using active verbs (*race, bounce, flip, twist, squeeze, glow, spin, slide*).
  4. **Payoff (final line)**: A crisp, quotable answer that echoes the hook.
- **Real & honest**: Never repeat myths as fact. If a scale or speed is exaggerated on screen, disclose it cleanly in an on-screen corner label (e.g., `SHOWN 1000X SLOWER`).
- **Bilingual parity**: `telugu_script` must be natural, conversational Telugu (not literal translation) with the exact same one-sentence-per-line structure and ~40s length.

---

## 2. 3D Visual Craft, Materials & Lighting (CPU/SwiftShader-Safe)
- **Real proportions & bevelled geometry**: Avoid sharp 90° raw CG boxes on hero objects. Use bevelled slabs, `RoundedBoxGeometry` / chamfered edges, `LatheGeometry` for turned objects, `TubeGeometry` along `CatmullRomCurve3` for cables/pipes/paths, and `InstancedMesh` for repeated elements (molecules, rivets, tiles, gears, trees, waves). Ground every resting object flush with its surface plus a soft contact shadow (never float objects 1mm above a table/floor).
- **Procedural surface richness**: Give every major surface subtle procedural canvas texture variation (color + roughness/bump noise)—never flat untextured plastic colors. Metals use `metalness: 0.85–1.0` with roughness variation; glass uses thin transparent `MeshPhysicalMaterial` (`depthWrite: false`).
- **Cutaway / "Inside" Reveal Shot**: Include at least one dramatic **cutaway or open 3D outdoor/interior reveal** that hides the outer shell or studio walls (never muddy semi-transparent outer walls) to show the hidden mechanism (waves, airflow, gears, blueprint layers, structural trusses) with glowing effects that obey real geometry (rays bouncing off walls, steam/particles bounded by ceilings).
- **Motivated lighting**:
  - One warm motivated key light (golden sun or directional studio key) + cool hemisphere fill (`0.2–0.35` intensity).
  - Targeted local practical lights (`PointLight` / `SpotLight`) inside dark cutaways or glowing parts, toggled per shot.
  - Emissive accents on active mechanisms, dials, or signal paths.
- **CPU / GitHub Actions render budget**: Keep scenes fast under headless Chromium SwiftShader (`540x960` upscaled to `1080x1920`). Do **not** use multi-sample motion blur (`mb: 3`) or heavy full-screen ray-marched shaders; achieve cinematic polish with clean lighting, procedural canvas textures, emissive ribbons, and instanced particles.

---

## 3. Smooth Camera, Motion & Anti-Jumping Rules
- **Pure function of time `t`**: Every camera pose, 2D/3D actor transform, and effect must be computed deterministically from frame/time `t` so any frame renders cleanly on its own.
- **Zero jumping or teleporting**: Never snap a 2D or 3D character's `x`, `y`, `scale`, or `rotation` with raw `if (f > cut)` jumps inside a shot. Always interpolate using cubic smoothstep (`sstep(a, b, t)`) or `easeIO` over at least `12–18` frames (`0.4–0.6s`).
- **One deliberate camera move per shot**: Every shot (`1.8–4.5s`, never static > `5s`) gets one smooth, eased move—slow push-in, lateral slide, crane, or gentle orbit—plus subtle low-frequency handheld drift (`0.4–0.6 Hz`, amplitude `0.002–0.004`) so it never ghosts or freezes (`max_freeze < 0.40s`).
- **Beat-locked cuts**: Align every camera cut strictly to sentence boundaries from `phrases.json`, cutting **~3–4 frames (`0.12s`) before** the sentence starts so the visual illustrates the spoken words right on cue.
- **Continuous life**: Keep subtle ambient motion on every frame—gentle character breathing (`Math.sin(t * 2.4) * 0.025`), periodic eye blinks, drifting dust motes, rotating dials, or flowing signal pulses.

---

## 4. Corner Callout Labels (`TAGS`), Captions & Safe Zones
- **Framing**: Camera `z >= 5.6` for character/studio shots, actors scale `0.90–0.96`, studio board `y = 2.56`, top sign `y = 4.64`. Keep all diegetic in-scene labels short (2–4 words), crisp, and non-mirrored.
- **Corner callout tags (`TAGS`)**: When introducing a key mechanism or scale jump, display a clean 2-line uppercase corner badge in the upper safe zone (e.g., `MAGNETRON` / `2.45 GHz WAVES` or `SCALE` / `SHOWN 1000X SLOWER`), timed `t0 + 0.35s` to `t1 - 0.2s` so it never collides with cuts or captions.
- **Caption safe zone**: Keep the **bottom 20%** of the vertical frame (`MarginV=340` at `1080x1920`) clear of faces and critical diagrams so burned-in 3–5 word centered ASS captions (`work/captions.ass`) and YouTube Shorts UI buttons never overlap artwork.

---

## 5. Mandatory Anti-Bug Guardrails (Prevent Black Frames & Preflight Crashes)
- Never pass negative values to `pow()` in JS or GLSL—always clamp `Math.pow(Math.max(x, 0), y)` / `pow(max(x, 0.0), y)` to prevent NaN black frames.
- Never call `Vector3.copy(color)`—always use `.set(c.r, c.g, c.b)`.
- Always call `group.updateMatrixWorld(true)` before `localToWorld(...)`.
- Never redeclare `const` timing variables in the same scope; ensure `window.ready = true` and `window.renderFrame(f)` execute with zero console `SEVERE` errors.
- Match `TOTAL_FRAMES` in `web/story.js` and `DUR` in `audio.py` exactly to the voiceover duration in `phrases.json`.

---

## 6. Sound Design, Loudness & QA Gates
- **Event-synced procedural SFX (`audio.py`)**: Pair every visible cut and action with subtle stereo SFX at `48000 Hz`—soft `whoosh` on scene cuts, `pop` when a callout tag appears, mechanical `click`/`clunk`/`hum`/`zap`/`ding` on visible actions, plus a subtle ambient roomtone bed.
- **Music & Mix**: Original theme-matched stereo music (`work/music.wav`) mixed linearly at `−6 dB` and SFX `<= −6 dB` under voiceover; master to `~−14 LUFS` with `−1 dBFS` true-peak limiter.
- **Hard QA gates**: `0` black frames, max freeze `< 0.40s`, `1080x1920`, `30 fps`, H.264 CRF 17 + AAC 192k, plus 12-frame `qa_sheet.jpg`.

---

## 7. Thumbnail & YouTube Packaging
- **Thumbnail**: Extract the hero twist/cutaway frame (~70–75% through the video) and overlay a bold 3–5 word `header_text` + 2-word `badge_text` kicker.
- **SEO & Cadence**: Catchy 5–9 word title (`#shorts`), 2–3 sentence hook/twist description, 12–15 lowercase SEO keyword tags, 5–6 niche hashtags, scheduled on a **3-day gap** at `12:30 UTC` (`18:00 IST`).
