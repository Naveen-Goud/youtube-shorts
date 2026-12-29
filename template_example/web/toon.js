const INK = '#3b1d36';

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawCharacterCard(ctx, opts) {
  const {
    outfit = 'otto',
    facing = 1,
    expr = 'neutral',
    blink = false,
    armL = 'hip',
    armR = 'hip',
    bob = 0,
  } = opts;

  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 488 + bob * 10);
  if (facing < 0) ctx.scale(-1, 1);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;

  const palettes = {
    otto:    { coat: '#f5efe0', vest: '#4c6e5c', pants: '#3a424a', skin: '#f7cfa8', hair: '#5c4028' },
    ernest:  { coat: '#8c6b48', vest: '#6b4e32', pants: '#3b332c', skin: '#f5c79e', hair: '#6e523a' },
    rival:   { coat: '#293e5c', vest: '#1d2d45', pants: '#1a2433', skin: '#f7d2b0', hair: '#382a24' },
    builder: { coat: '#c44536', vest: '#335c81', pants: '#2a4663', skin: '#f0be92', hair: '#593c25' },
  };
  const pal = palettes[outfit] || palettes.otto;

  // Legs & 1920s shoes
  ctx.lineWidth = 10;
  ctx.fillStyle = pal.pants;
  rrect(ctx, -44, -122, 32, 92, 14); ctx.fill(); ctx.stroke();
  rrect(ctx,  12, -122, 32, 92, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2d1e22';
  rrect(ctx, -50, -36, 44, 22, 10); ctx.fill(); ctx.stroke();
  rrect(ctx,   6, -36, 44, 22, 10); ctx.fill(); ctx.stroke();

  // Torso
  ctx.fillStyle = pal.coat;
  rrect(ctx, -62, -258, 124, 146, 34); ctx.fill(); ctx.stroke();

  if (outfit === 'otto') {
    // Suspenders + red bow tie
    ctx.fillStyle = '#4c6e5c';
    ctx.fillRect(-34, -254, 16, 134);
    ctx.fillRect(18, -254, 16, 134);
    ctx.fillStyle = '#c92a2a';
    ctx.beginPath(); ctx.moveTo(-22, -254); ctx.lineTo(22, -238); ctx.lineTo(22, -254); ctx.lineTo(-22, -238); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (outfit === 'builder') {
    // Denim overalls bib
    ctx.fillStyle = pal.vest;
    rrect(ctx, -42, -214, 84, 98, 12); ctx.fill(); ctx.stroke();
    ctx.fillRect(-36, -254, 14, 46);
    ctx.fillRect(22, -254, 14, 46);
  } else {
    // White shirt V + tie
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-22, -256); ctx.lineTo(22, -256); ctx.lineTo(0, -202); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = outfit === 'rival' ? '#e8b53a' : '#8c2d23';
    ctx.fillRect(-6, -246, 12, 46);
  }

  // Arms + Props
  const drawArm = (side, pose) => {
    const sx = side === 'L' ? -56 : 56;
    const dir = side === 'L' ? -1 : 1;
    let ex = sx + dir * 36, ey = -170;
    if (pose === 'up')        { ex = sx + dir * 48; ey = -318; }
    else if (pose === 'point') { ex = sx + dir * 92; ey = -232; }
    else if (pose === 'stamp') { ex = sx + dir * 76; ey = -255; }
    else if (pose === 'photo') { ex = sx + dir * 78; ey = -265; }
    else if (pose === 'hammer') { ex = sx + dir * 72; ey = -270; }
    else if (pose === 'shrug') { ex = sx + dir * 68; ey = -225; }
    else if (pose === 'hang') { ex = sx + dir * 18; ey = -142; }

    ctx.lineWidth = 24; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(sx, -234); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.lineWidth = 14; ctx.strokeStyle = pal.coat;
    ctx.beginPath(); ctx.moveTo(sx, -234); ctx.lineTo(ex, ey); ctx.stroke();

    ctx.fillStyle = pal.skin; ctx.strokeStyle = INK; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(ex, ey, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (pose === 'stamp') {
      ctx.save(); ctx.translate(ex + dir * 12, ey - 10);
      ctx.fillStyle = '#c92a2a'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
      rrect(ctx, -22, -6, 44, 22, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a5429';
      rrect(ctx, -10, -38, 20, 34, 8); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (pose === 'photo') {
      // Polaroid/snapshot of real Agloe store!
      ctx.save(); ctx.translate(ex + dir * 16, ey - 18);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
      rrect(ctx, -28, -32, 56, 64, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#74c0fc'; ctx.fillRect(-20, -24, 40, 34);
      ctx.fillStyle = '#c47a3b'; ctx.fillRect(-14, -8, 28, 18);
      ctx.restore();
    } else if (pose === 'hammer') {
      ctx.save(); ctx.translate(ex + dir * 6, ey - 8); ctx.rotate(dir * 0.35);
      ctx.fillStyle = '#a86f3e'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
      rrect(ctx, -6, -42, 12, 54, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6c757d';
      rrect(ctx, -26, -58, 52, 22, 6); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  };
  drawArm('L', armL);
  drawArm('R', armR);

  // Bean Head
  ctx.fillStyle = pal.skin; ctx.strokeStyle = INK; ctx.lineWidth = 10;
  rrect(ctx, -68, -400, 136, 152, 64); ctx.fill(); ctx.stroke();

  // Headwear / Hair
  if (outfit === 'otto') {
    // 1920s green translucent draftsman's visor!
    ctx.fillStyle = pal.hair; ctx.strokeStyle = INK; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, -368, 70, Math.PI * 0.96, Math.PI * 2.04); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2f9e44';
    rrect(ctx, -66, -384, 132, 22, 10); ctx.fill(); ctx.stroke();
  } else if (outfit === 'rival') {
    // Classic 1930s fedora hat
    ctx.fillStyle = '#293e5c'; ctx.strokeStyle = INK; ctx.lineWidth = 9;
    rrect(ctx, -88, -388, 176, 20, 10); ctx.fill(); ctx.stroke();
    rrect(ctx, -56, -438, 112, 54, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8b53a'; ctx.fillRect(-54, -398, 108, 12);
  } else if (outfit === 'builder') {
    // Work cap
    ctx.fillStyle = '#d9a426'; ctx.strokeStyle = INK; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, -372, 68, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    rrect(ctx, -78, -382, 156, 18, 8); ctx.fill(); ctx.stroke();
  } else {
    // Ernest's neat parted hair
    ctx.fillStyle = pal.hair; ctx.strokeStyle = INK; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, -366, 70, Math.PI * 0.96, Math.PI * 2.04); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // Eyes
  const eyeY = -332;
  [-24, 24].forEach(ex => {
    if (blink) {
      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(ex - 14, eyeY); ctx.lineTo(ex + 14, eyeY); ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(ex, eyeY, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      const pr = expr === 'shock' ? 5 : 8;
      ctx.beginPath(); ctx.arc(ex + 4, eyeY, pr, 0, Math.PI * 2); ctx.fill();
    }
    if (outfit === 'ernest') {
      ctx.strokeStyle = '#5c4028'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(ex, eyeY, 21, 0, Math.PI * 2); ctx.stroke();
    }
  });

  // Eyebrows
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  if (expr === 'smug' || expr === 'skeptic') {
    ctx.beginPath(); ctx.moveTo(-40, -358); ctx.lineTo(-8, -352); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -362); ctx.lineTo(40, -356); ctx.stroke();
  } else if (expr === 'shock') {
    ctx.beginPath(); ctx.arc(-24, -358, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(24, -358, 16, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-38, -358); ctx.lineTo(-10, -358); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -358); ctx.lineTo(38, -358); ctx.stroke();
  }

  // Mouth
  ctx.strokeStyle = INK; ctx.lineWidth = 8;
  if (expr === 'happy' || expr === 'eureka') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -296, 22, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (expr === 'shock') {
    ctx.fillStyle = '#751c29';
    ctx.beginPath(); ctx.ellipse(0, -288, 16, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (expr === 'smug') {
    ctx.beginPath(); ctx.moveTo(-16, -292); ctx.quadraticCurveTo(6, -284, 24, -302); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-16, -292); ctx.lineTo(16, -292); ctx.stroke();
  }

  ctx.restore();
}

export function drawFxCard(ctx, kind) {
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';

  if (kind === 'trapPop') {
    ctx.fillStyle = '#e03131'; ctx.lineWidth = 10;
    rrect(ctx, -205, -68, 410, 136, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9db'; ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('COPYRIGHT TRAP!', 0, 16);
  } else if (kind === 'bustedPop') {
    ctx.fillStyle = '#ff6b35'; ctx.lineWidth = 10;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 195 : 128;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9c4'; ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('COPYCAT!', 0, 18);
  } else if (kind === 'twistPop') {
    ctx.fillStyle = '#15803d'; ctx.lineWidth = 10;
    rrect(ctx, -185, -68, 370, 136, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9db'; ctx.font = 'bold 50px Georgia, serif';
    ctx.fillText("IT'S REAL!", 0, 18);
  } else if (kind === 'innocentPop') {
    ctx.fillStyle = '#15803d'; ctx.lineWidth = 10;
    rrect(ctx, -205, -72, 410, 144, 30); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9c4'; ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('100% INNOCENT!', 0, 16);
  }
  ctx.restore();
}
