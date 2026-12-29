import * as THREE from './vendor/three.module.js';

function makeTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function woodFloorTex() {
  const t = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c6b3f';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? '#916238' : '#a67447';
      ctx.fillRect(0, y, w, 30);
      ctx.fillStyle = '#5c3a1d';
      ctx.fillRect(0, y + 30, w, 2);
    }
  });
  t.repeat.set(4, 4);
  return t;
}

export function wallpaperTex() {
  const t = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d5c50';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = x % 64 === 0 ? 'rgba(255,245,215,0.08)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, 0, 16, h);
    }
  });
  t.repeat.set(5, 2);
  return t;
}

export function grassTex() {
  const t = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6ba353';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#5c9145' : '#7cb562';
      ctx.fillRect((i * 41) % w, (i * 67) % h, 18, 6);
    }
  });
  t.repeat.set(16, 16);
  return t;
}

export function signTex(line1, line2, bg = '#f7ebd2', border = '#3b1d36', c1 = '#1f3b4d', c2 = '#a83224') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = c1;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 256, 56);
  ctx.fillStyle = c2;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(line2, 256, 98);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function drawMapBoard(canvas, mode, phase = 0) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;

  // Vintage 1925 road map parchment
  ctx.fillStyle = '#f5e8c8';
  ctx.fillRect(0, 0, w, h);

  // Faint lat/lon map grid
  ctx.strokeStyle = 'rgba(130, 100, 62, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 32; i < w; i += 48) {
    ctx.beginPath(); ctx.moveTo(i, 16); ctx.lineTo(i, h - 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, i); ctx.lineTo(w - 16, i); ctx.stroke();
  }

  ctx.strokeStyle = '#3b1d36';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.textAlign = 'center';

  if (mode === 'map_rival') {
    ctx.fillStyle = '#9c2222'; ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('RIVAL MAP COMPARISON', w / 2, 54);

    // Two side-by-side mini maps: OUR MAP vs RIVAL MAP
    [
      [42, 'OUR MAP (1925)', '#fff9e6'],
      [268, 'RIVAL MAP', '#eef6ff'],
    ].forEach(([mx, label, col]) => {
      ctx.fillStyle = col; ctx.strokeStyle = '#3b1d36'; ctx.lineWidth = 5;
      ctx.fillRect(mx, 80, 202, 290); ctx.strokeRect(mx, 80, 202, 290);
      ctx.fillStyle = '#1f3b4d'; ctx.font = 'bold 18px Georgia, serif';
      ctx.fillText(label, mx + 101, 112);

      // Mini crossroads
      ctx.strokeStyle = '#c4833b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(mx + 20, 235); ctx.lineTo(mx + 182, 235); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx + 101, 145); ctx.lineTo(mx + 101, 345); ctx.stroke();

      // Red Agloe dot on BOTH!
      ctx.fillStyle = '#d62828';
      ctx.beginPath(); ctx.arc(mx + 101, 235, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d62828'; ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText('AGLOE', mx + 101, 206);
    });

    // Pulsing magnifying ring on Rival Map
    const pulse = 54 + Math.sin(phase * 0.3) * 5;
    ctx.strokeStyle = '#e03131'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(369, 235, pulse, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#9c2222'; ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('BOTH MAPS HAVE AGLOE!', w / 2, 435);
    return;
  }

  // Standard Catskills Road Map (map_blank, map_agloe, map_real)
  ctx.fillStyle = '#1f3b4d'; ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('CATSKILL MOUNTAINS · N.Y.', w / 2, 54);

  // Winding blue river
  ctx.strokeStyle = '#5aa9e6'; ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(30, 140); ctx.quadraticCurveTo(160, 100, 280, 155); ctx.quadraticCurveTo(390, 200, 485, 130);
  ctx.stroke();

  // Dirt crossroads in center (256, 256)
  ctx.strokeStyle = '#b57b45'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(35, 275); ctx.quadraticCurveTo(256, 245, 478, 285); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(240, 88); ctx.quadraticCurveTo(265, 256, 245, 420); ctx.stroke();

  // Real nearby town labels
  ctx.fillStyle = '#3b1d36';
  [[105, 265, 'ROSCOE'], [415, 275, 'COLCHESTER']].forEach(([tx, ty, name]) => {
    ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 17px Georgia, serif'; ctx.fillText(name, tx, ty + 26);
  });

  if (mode === 'map_blank') {
    ctx.strokeStyle = '#b5491c'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(256, 256, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8a4a24'; ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('EMPTY DIRT CROSSROADS', w / 2, 452);
  } else if (mode === 'map_agloe') {
    // Glowing red fake town dot + anagram breakdown!
    const r = 18 + Math.sin(phase * 0.25) * 3;
    ctx.fillStyle = '#e03131'; ctx.strokeStyle = '#3b1d36'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(256, 256, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#fff9db'; ctx.strokeStyle = '#c1121f'; ctx.lineWidth = 6;
    ctx.fillRect(142, 168, 228, 56); ctx.strokeRect(142, 168, 228, 56);
    ctx.fillStyle = '#c1121f'; ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('★ AGLOE', 256, 208);

    ctx.fillStyle = '#1f3b4d'; ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('O.G.L. + E.A. = AGLOE', w / 2, 452);
  } else {
    // 'map_real' — Fake town became a REAL store!
    ctx.fillStyle = '#15803d'; ctx.strokeStyle = '#3b1d36'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(256, 256, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Cute mini wooden store icon right on the crossroads
    ctx.fillStyle = '#c47a3b'; ctx.strokeStyle = '#3b1d36'; ctx.lineWidth = 5;
    ctx.fillRect(186, 175, 140, 82); ctx.strokeRect(186, 175, 140, 82);
    ctx.fillStyle = '#a83224';
    ctx.beginPath(); ctx.moveTo(172, 175); ctx.lineTo(256, 128); ctx.lineTo(340, 175); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9db'; ctx.fillRect(198, 186, 116, 28); ctx.strokeRect(198, 186, 116, 28);
    ctx.fillStyle = '#15803d'; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('AGLOE STORE', 256, 206);

    ctx.fillStyle = '#15803d'; ctx.strokeStyle = '#3b1d36'; ctx.lineWidth = 5;
    ctx.fillRect(72, 412, 368, 56); ctx.strokeRect(72, 412, 368, 56);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('REAL PLACE · CASE CLOSED!', w / 2, 449);
  }
}
