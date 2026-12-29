export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}

export function smootherstep(t) {
  t = clamp(t);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  t = clamp(t);
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutBack(t, s = 1.7) {
  t = clamp(t);
  const u = t - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

export function easeInOutQuad(t) {
  t = clamp(t);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function segProgress(f, f0, f1, ease = smootherstep) {
  if (f <= f0) return 0;
  if (f >= f1) return 1;
  return ease((f - f0) / (f1 - f0));
}

export function camFromKeys(keys, f, opts = {}) {
  // keys: [{f, pos:[x,y,z], target:[x,y,z], fov, roll, ease}]
  let k0 = keys[0];
  let k1 = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (f >= keys[i].f && f <= keys[i + 1].f) {
      k0 = keys[i];
      k1 = keys[i + 1];
      break;
    }
  }
  if (f <= keys[0].f) { k0 = keys[0]; k1 = keys[0]; }
  if (f >= keys[keys.length - 1].f) { k0 = k1 = keys[keys.length - 1]; }

  const span = Math.max(1, k1.f - k0.f);
  const rawT = k0 === k1 ? 0 : clamp((f - k0.f) / span);
  const ease = k1.ease || smootherstep;
  const t = ease(rawT);

  const pos = [
    lerp(k0.pos[0], k1.pos[0], t),
    lerp(k0.pos[1], k1.pos[1], t),
    lerp(k0.pos[2], k1.pos[2], t),
  ];
  const target = [
    lerp(k0.target[0], k1.target[0], t),
    lerp(k0.target[1], k1.target[1], t),
    lerp(k0.target[2], k1.target[2], t),
  ];
  const fov = lerp(k0.fov ?? 40, k1.fov ?? 40, t);
  let roll = lerp(k0.roll ?? 0, k1.roll ?? 0, t);

  // Subtle living handheld breath so nothing is ever frozen
  pos[1] += Math.sin(f * 0.065) * 0.012;
  pos[0] += Math.cos(f * 0.043) * 0.008;

  // Impact kicks (7-frame damped flip-shake)
  if (opts.kicks) {
    for (const kick of opts.kicks) {
      const df = f - kick.f;
      if (df >= 0 && df < (kick.len ?? 8)) {
        const decay = Math.pow(1 - df / (kick.len ?? 8), 1.6);
        const sign = df % 2 === 0 ? 1 : -1;
        const amp = kick.amp ?? 0.16;
        pos[0] += sign * amp * decay;
        pos[1] += (df % 3 === 0 ? 1 : -0.6) * amp * 0.7 * decay;
        roll += sign * (kick.roll ?? 2.2) * decay;
      }
    }
  }

  return { pos, target, fov, roll };
}

export function idle(f, seed = 1) {
  const ph = seed * 1.73;
  return {
    breath: Math.sin(f * 0.11 + ph) * 0.025,
    sway: Math.sin(f * 0.07 + ph) * 0.018,
    bob: Math.abs(Math.sin(f * 0.18 + ph)) * 0.015,
  };
}

export function blinkAt(f, seed = 1) {
  const period = 78 + (seed * 19) % 35;
  const phase = (f + seed * 29) % period;
  return phase < 4;
}

export function q(v, step = 0.05) {
  return Math.round(v / step) * step;
}
