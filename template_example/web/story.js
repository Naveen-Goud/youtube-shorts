import { camFromKeys, segProgress, easeOutCubic, easeOutBack, smootherstep, lerp } from './motion.js';

export const TOTAL_FRAMES = 1540;

export const SHOTS = [
  { id: 0, name: 'hook_map',      f0: 0,    f1: 216,  light: 'studio_warm' },
  { id: 1, name: 'worry_1925',    f0: 217,  f1: 459,  light: 'studio_warm' },
  { id: 2, name: 'stamp_agloe',   f0: 460,  f1: 892,  light: 'golden' },
  { id: 3, name: 'rival_caught',  f0: 893,  f1: 1065, light: 'dramatic_blue' },
  { id: 4, name: 'real_store_3d', f0: 1066, f1: 1382, light: 'catskills_day' },
  { id: 5, name: 'innocent_end',  f0: 1383, f1: 1539, light: 'sunset' },
];

export const LIGHTS = {
  studio_warm: {
    skyTop: 0x3b78b8, skyBot: 0xf4e4c4, fog: 0xebd9b8,
    sunColor: 0xfff3d1, sunInt: 2.4, hemiSky: 0xb0dbff, hemiGnd: 0x6b5139, hemiInt: 1.05,
    az: 0.65, el: 0.82, sat: 1.14, gain: [1.04, 1.01, 0.96], vignette: 0.18,
  },
  golden: {
    skyTop: 0x456da3, skyBot: 0xf7b974, fog: 0xedc28e,
    sunColor: 0xffc67a, sunInt: 2.5, hemiSky: 0xffd59e, hemiGnd: 0x5c422c, hemiInt: 1.00,
    az: -0.8, el: 0.38, sat: 1.18, gain: [1.07, 1.01, 0.92], vignette: 0.20,
  },
  dramatic_blue: {
    skyTop: 0x13264a, skyBot: 0x486e9e, fog: 0x3e628f,
    sunColor: 0xb5d6ff, sunInt: 2.0, hemiSky: 0x84b0de, hemiGnd: 0x22324a, hemiInt: 0.98,
    az: -0.45, el: 0.64, sat: 1.10, gain: [0.93, 0.99, 1.10], vignette: 0.25,
  },
  catskills_day: {
    skyTop: 0x2e94e8, skyBot: 0xddf2ff, fog: 0xd0e9f7,
    sunColor: 0xfff8de, sunInt: 2.55, hemiSky: 0xb5e2ff, hemiGnd: 0x4e703f, hemiInt: 1.06,
    az: 0.75, el: 0.88, sat: 1.16, gain: [1.03, 1.02, 0.97], vignette: 0.16,
  },
  sunset: {
    skyTop: 0x2f285e, skyBot: 0xf28c52, fog: 0xdc8d6a,
    sunColor: 0xffb16b, sunInt: 2.6, hemiSky: 0xffc496, hemiGnd: 0x4a2f36, hemiInt: 0.98,
    az: -1.1, el: 0.26, sat: 1.24, gain: [1.09, 0.99, 0.93], vignette: 0.24,
  },
};

export function shotAt(f) {
  for (const s of SHOTS) if (f >= s.f0 && f <= s.f1) return s;
  return SHOTS[SHOTS.length - 1];
}

export function lightFor(f) {
  const s = shotAt(f);
  const L = LIGHTS[s.light] || LIGHTS.studio_warm;
  let flash = 0;
  if (f >= 460 && f <= 465) flash = (1 - (f - 460) / 5) * 0.7;
  if (f >= 893 && f <= 898) flash = (1 - (f - 893) / 5) * 0.75;
  if (f >= 1066 && f <= 1071) flash = (1 - (f - 1066) / 5) * 0.85;
  if (f >= 1383 && f <= 1388) flash = (1 - (f - 1383) / 5) * 0.7;
  return { ...L, flash };
}

export function camAt(f) {
  const s = shotAt(f);
  if (s.id === 0) {
    return camFromKeys([
      { f: 0,   pos: [0.35, 2.04, 6.4],  target: [0.0, 2.00, -2.5], fov: 41, roll: 0 },
      { f: 216, pos: [-0.35, 2.04, 5.8], target: [0.0, 2.00, -2.5], fov: 40, roll: 0 },
    ], f);
  }
  if (s.id === 1) {
    return camFromKeys([
      { f: 217, pos: [-0.3, 2.04, 6.3], target: [0.0, 2.00, -2.5], fov: 41, roll: 0 },
      { f: 459, pos: [0.3,  2.04, 5.7], target: [0.0, 2.00, -2.5], fov: 40, roll: 0 },
    ], f);
  }
  if (s.id === 2) {
    return camFromKeys([
      { f: 460, pos: [0.35, 2.06, 6.3],  target: [0.0, 2.02, -2.5], fov: 41, roll: 0 },
      { f: 892, pos: [-0.35, 2.06, 5.6], target: [0.0, 2.02, -2.5], fov: 40, roll: 0 },
    ], f, { kicks: [{ f: 620, amp: 0.16, roll: 2.2, len: 6 }] });
  }
  if (s.id === 3) {
    return camFromKeys([
      { f: 893,  pos: [-0.25, 2.06, 6.2], target: [0.0, 2.02, -2.5], fov: 41, roll: 0 },
      { f: 1065, pos: [0.25,  2.06, 5.6], target: [0.0, 2.02, -2.5], fov: 40, roll: -1.5 },
    ], f, { kicks: [{ f: 985, amp: 0.18, roll: 2.5, len: 6 }] });
  }
  if (s.id === 4) {
    // Sunny 3D Catskills dirt crossroads + real Agloe General Store!
    return camFromKeys([
      { f: 1066, pos: [2.4, 2.9, 13.8],  target: [0.0, 1.9, 2.6], fov: 42, roll: 0 },
      { f: 1382, pos: [-2.0, 2.6, 12.6], target: [0.0, 1.9, 2.6], fov: 41, roll: 0 },
    ], f, { kicks: [{ f: 1185, amp: 0.15, roll: 1.8, len: 6 }] });
  }
  // Shot 5: Sunset Finale — Completely Innocent!
  return camFromKeys([
    { f: 1383, pos: [0.0, 2.06, 6.5], target: [0.0, 2.02, -2.6], fov: 41, roll: 0 },
    { f: 1440, pos: [0.0, 2.08, 6.0], target: [0.0, 2.04, -2.6], fov: 40, roll: 1.6 },
    { f: 1539, pos: [0.0, 2.10, 5.7], target: [0.0, 2.06, -2.6], fov: 39, roll: 2.2, ease: easeOutCubic },
  ], f, { kicks: [{ f: 1440, amp: 0.16, roll: 2.2, len: 6 }] });
}

export function dofAt(f) {
  return { focus: 10.0, blur: 0.0 };
}

export function worldAt(f) {
  const s = shotAt(f);
  const showStore = (s.id === 4);
  let mapMode = 'map_agloe';
  if (s.id === 1) mapMode = 'map_blank';
  else if (s.id === 2) mapMode = f >= 615 ? 'map_agloe' : 'map_blank';
  else if (s.id === 3) mapMode = 'map_rival';
  else if (s.id === 5) mapMode = 'map_real';
  return {
    showStore,
    mapMode,
    mapPhase: Math.floor(f / 2),
  };
}

export function actorsAt(f) {
  const s = shotAt(f);
  const a = [];
  if (s.id === 0) {
    a.push({ id: 'ot0', outfit: 'otto',   x: -0.92, y: 0, z: -1.3, scale: 0.94, facing: 1, expr: 'smug', armL: 'hip', armR: 'stamp', seed: 1 });
    a.push({ id: 'er0', outfit: 'ernest', x:  0.92, y: 0, z: -1.3, scale: 0.94, facing: -1, expr: 'happy', armL: 'point', armR: 'hip', seed: 2 });
  } else if (s.id === 1) {
    a.push({ id: 'ot1', outfit: 'otto',   x: -0.92, y: 0, z: -1.3, scale: 0.94, facing: 1, expr: 'skeptic', armL: 'hip', armR: 'point', seed: 1 });
    a.push({ id: 'er1', outfit: 'ernest', x:  0.92, y: 0, z: -1.3, scale: 0.94, facing: -1, expr: 'skeptic', armL: 'hang', armR: 'hip', seed: 2 });
  } else if (s.id === 2) {
    const stamped = f >= 615;
    a.push({ id: 'ot2', outfit: 'otto',   x: -0.92, y: 0, z: -1.3, scale: 0.94, facing: 1, expr: stamped ? 'eureka' : 'smug', armL: 'hip', armR: 'stamp', seed: 1 });
    a.push({ id: 'er2', outfit: 'ernest', x:  0.92, y: 0, z: -1.3, scale: 0.94, facing: -1, expr: 'happy', armL: 'point', armR: 'hip', seed: 2 });
  } else if (s.id === 3) {
    a.push({ id: 'ot3', outfit: 'otto',   x: -0.92, y: 0, z: -1.3, scale: 0.94, facing: 1, expr: 'shock', armL: 'hip', armR: 'point', seed: 1 });
    a.push({ id: 'rv3', outfit: 'rival',  x:  0.92, y: 0, z: -1.3, scale: 0.94, facing: -1, expr: 'shock', armL: 'shrug', armR: 'shrug', seed: 3 });
  } else if (s.id === 4) {
    a.push({ id: 'bd4', outfit: 'builder', x: -1.05, y: 0, z: 5.2, scale: 1.0, facing: 1, expr: 'happy', armL: 'hip', armR: 'hammer', seed: 4 });
    a.push({ id: 'ot4', outfit: 'otto',    x:  1.05, y: 0, z: 5.2, scale: 1.0, facing: -1, expr: 'shock', armL: 'hang', armR: 'hip', seed: 1 });
  } else if (s.id === 5) {
    a.push({ id: 'rv5', outfit: 'rival',  x: -0.92, y: 0, z: -1.3, scale: 0.90, facing: 1, expr: 'happy', armL: 'shrug', armR: 'photo', seed: 3 });
    a.push({ id: 'ot5', outfit: 'otto',   x:  0.92, y: 0, z: -1.3, scale: 0.90, facing: -1, expr: 'shock', armL: 'hang', armR: 'hip', seed: 1 });
  }
  return a;
}

export function fxAt(f) {
  const fx = [];
  if (f >= 620 && f <= 885) {
    const p = segProgress(f, 620, 632, easeOutBack);
    fx.push({ id: 'tr2', kind: 'trapPop', x: 0.0, y: 3.10, z: -1.0, scale: 0.88 * p });
  }
  if (f >= 985 && f <= 1065) {
    const p = segProgress(f, 985, 997, easeOutBack);
    fx.push({ id: 'bs3', kind: 'bustedPop', x: 0.0, y: 2.95, z: -1.0, scale: 0.94 * p });
  }
  if (f >= 1185 && f <= 1375) {
    const p = segProgress(f, 1185, 1197, easeOutBack);
    fx.push({ id: 'tw4', kind: 'twistPop', x: 0.0, y: 4.15, z: 4.8, scale: 1.25 * p });
  }
  if (f >= 1440 && f <= 1539) {
    const p = segProgress(f, 1440, 1452, easeOutBack);
    fx.push({ id: 'in5', kind: 'innocentPop', x: 0.0, y: 3.05 + Math.sin(f * 0.16) * 0.04, z: -1.0, scale: 0.90 * p });
  }
  return fx;
}
