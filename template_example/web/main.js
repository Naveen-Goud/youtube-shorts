import * as THREE from './vendor/three.module.js';
import { woodFloorTex, wallpaperTex, grassTex, signTex, drawMapBoard } from './paint.js';
import { drawCharacterCard, drawFxCard } from './toon.js';
import { blinkAt, q } from './motion.js';
import { camAt, dofAt, lightFor, worldAt, actorsAt, fxAt } from './story.js';

const W = 540;
const H = 960;

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(41, W / H, 0.25, 260);

const gradData = new Uint8Array([155, 155, 155, 255, 255, 255, 255, 255]);
const toonGrad = new THREE.DataTexture(gradData, 2, 1, THREE.RGBAFormat);
toonGrad.minFilter = THREE.NearestFilter;
toonGrad.magFilter = THREE.NearestFilter;
toonGrad.needsUpdate = true;

function toonMat(opts) { return new THREE.MeshToonMaterial({ gradientMap: toonGrad, ...opts }); }

const tex = {
  wood: woodFloorTex(),
  wall: wallpaperTex(),
  grass: grassTex(),
  signStudio: signTex('NEW YORK ROAD MAPS · 1925', 'CATSKILL MOUNTAINS'),
  signStore: signTex('AGLOE GENERAL STORE', 'FISHING LODGE · N.Y.', '#fff8e1', '#5c341a', '#15803d', '#8a4a24'),
};

// Dynamic Vintage Road Map board
const bpCanvas = document.createElement('canvas');
bpCanvas.width = 512; bpCanvas.height = 512;
drawMapBoard(bpCanvas, 'map_agloe', 0);
const bpTex = new THREE.CanvasTexture(bpCanvas);
bpTex.colorSpace = THREE.SRGBColorSpace;
let lastBpKey = 'map_agloe|0';

// Sky Dome
const skyUniforms = {
  topColor: { value: new THREE.Color(0x3b78b8) },
  botColor: { value: new THREE.Color(0xf4e4c4) },
};
const skyMesh = new THREE.Mesh(
  new THREE.SphereGeometry(200, 20, 14),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 topColor; uniform vec3 botColor; varying vec3 vW; void main(){ float h=clamp(normalize(vW).y*1.6+0.15,0.0,1.0); gl_FragColor=vec4(mix(botColor,topColor,pow(h,0.7)),1.0); }`,
  })
);
skyMesh.userData.noInk = true;
scene.add(skyMesh);

const hemi = new THREE.HemisphereLight(0xb0dbff, 0x6b5139, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3d1, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(512, 512);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 60;
sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
sun.shadow.bias = -0.0008;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog(0xebd9b8, 38, 140);

// ---------- World: Cartography Studio + 3D Catskills Agloe General Store ----------
const world = new THREE.Group();
scene.add(world);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), toonMat({ map: tex.grass }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; ground.receiveShadow = true;
world.add(ground);

// 1. Cartography Studio Group (Shots 0, 1, 2, 3, 5)
const studioGroup = new THREE.Group();
world.add(studioGroup);

const studioFloor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 6.2), toonMat({ map: tex.wood }));
studioFloor.position.set(0, -0.02, -1.2); studioFloor.receiveShadow = true;
studioGroup.add(studioFloor);

const studioWall = new THREE.Mesh(new THREE.BoxGeometry(12, 6.6, 0.4), toonMat({ map: tex.wall }));
studioWall.position.set(0, 3.3, -3.5); studioWall.receiveShadow = true;
studioGroup.add(studioWall);

const labSign = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.85, 0.14),
  [toonMat({ color: 0x5c3a1d }), toonMat({ color: 0x5c3a1d }), toonMat({ color: 0x5c3a1d }),
   toonMat({ color: 0x5c3a1d }), toonMat({ map: tex.signStudio }), toonMat({ color: 0x5c3a1d })]
);
labSign.position.set(0, 4.64, -3.22);
studioGroup.add(labSign);

const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3.3, 0.16), toonMat({ color: 0x6b4226 }));
boardFrame.position.set(0, 2.56, -3.22); boardFrame.castShadow = true;
studioGroup.add(boardFrame);

const bpPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(3.05, 3.05),
  new THREE.MeshBasicMaterial({ map: bpTex })
);
bpPlane.position.set(0, 2.56, -3.12);
bpPlane.userData.noInk = true;
studioGroup.add(bpPlane);

const desk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 1.0), toonMat({ color: 0x7d4e2a }));
desk.position.set(0, 0.72, -2.6);
studioGroup.add(desk);

// 2. Sunny 3D Catskills Dirt Crossroads & Real Agloe General Store (Shot 4)
const storeScene = new THREE.Group();
world.add(storeScene);

// Dirt crossroads strips
const dirtMat = toonMat({ color: 0xc49562 });
const roadX = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 2.2), dirtMat);
roadX.position.set(0, 0.01, 5.2); storeScene.add(roadX);
const roadZ = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 40), dirtMat);
roadZ.position.set(0, 0.01, 5.2); storeScene.add(roadZ);

// Chunky 3D Wooden Agloe General Store at (0, 0, 1.6)
const cabin = new THREE.Group();
cabin.position.set(0, 0, 1.6);
const logMat = toonMat({ color: 0xa66a38 });
const roofMat = toonMat({ color: 0x9e3424 });
const winMat = toonMat({ color: 0xffe899 });

const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 2.8), logMat);
body.position.y = 1.2; body.castShadow = true; cabin.add(body);

// Pitched roof
const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.5, 4), roofMat);
roof.rotation.y = Math.PI / 4; roof.position.y = 3.38; roof.castShadow = true; cabin.add(roof);

// Front door + 2 cozy lit windows
const sDoor = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.16), toonMat({ color: 0x5c341a }));
sDoor.position.set(0, 0.78, 1.42); cabin.add(sDoor);
[-1.35, 1.35].forEach(wx => {
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.16), winMat);
  win.position.set(wx, 1.25, 1.42); cabin.add(win);
});

// Crisp non-mirrored AGLOE GENERAL STORE signboard mounted on front gable!
const storeSign = new THREE.Mesh(
  new THREE.BoxGeometry(3.8, 0.95, 0.16),
  [toonMat({ color: 0x5c341a }), toonMat({ color: 0x5c341a }), toonMat({ color: 0x5c341a }),
   toonMat({ color: 0x5c341a }), toonMat({ map: tex.signStore }), toonMat({ color: 0x5c341a })]
);
storeSign.position.set(0, 2.08, 1.62);
cabin.add(storeSign);
storeScene.add(cabin);

// Evergreen Catskill pine trees + blue-green mountains
const pineMat = toonMat({ color: 0x2d6a4f });
const trunkMat = toonMat({ color: 0x5c3a1d });
[[-4.2, 2.2], [4.4, 2.4], [-5.6, -2.5], [5.8, -2.0]].forEach(([px, pz]) => {
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.4, 8), trunkMat);
  tr.position.set(px, 0.7, pz); storeScene.add(tr);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.2, 7), pineMat);
  fl.position.set(px, 2.6, pz); fl.castShadow = true; storeScene.add(fl);
});
const hillMat = toonMat({ color: 0x52826c });
[[-10, 3.2, -16, 9, 6.5], [4, 4.0, -20, 11, 8]].forEach(([hx, hy, hz, rad, hgt]) => {
  const hill = new THREE.Mesh(new THREE.ConeGeometry(rad, hgt, 6), hillMat);
  hill.position.set(hx, hy, hz); storeScene.add(hill);
});

// ---------- Character & FX Cards ----------
const cardPool = new Map();
const fxPool = new Map();

function makeCardNdMat(cardTex) {
  return new THREE.ShaderMaterial({
    uniforms: { tMap: { value: cardTex } },
    transparent: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying float vDepth; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vDepth=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D tMap; varying vec2 vUv; varying float vDepth; void main(){ if(texture2D(tMap,vUv).a < 0.35) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, vDepth); }`,
  });
}

function getActorCard(id) {
  if (cardPool.has(id)) return cardPool.get(id);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), mat);
  mesh.position.y = 1.075;
  mesh.userData.isCard = true;
  mesh.userData.cardTex = texture;
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 16),
    new THREE.MeshBasicMaterial({ color: 0x26171e, transparent: true, opacity: 0.32, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.05;
  blob.userData.noInk = true;
  const grp = new THREE.Group();
  grp.add(mesh, blob);
  scene.add(grp);
  const entry = { grp, mesh, blob, canvas, ctx, texture, lastKey: '' };
  cardPool.set(id, entry);
  return entry;
}

function getFxCard(id) {
  if (fxPool.has(id)) return fxPool.get(id);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.1, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), mat);
  mesh.renderOrder = 20;
  mesh.userData.noInk = true;
  scene.add(mesh);
  const entry = { mesh, canvas, ctx, texture, lastKey: '' };
  fxPool.set(id, entry);
  return entry;
}

// ---------- Render Targets & Ink + DoF Post-Pass ----------
const colorRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const ndRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const inkRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });

const worldNdMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ gl_FragColor=vec4(vN*0.5+0.5, vD); }`,
});

const fsScene = new THREE.Scene();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsGeo = new THREE.PlaneGeometry(2, 2);

const inkMat = new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: colorRT.texture }, tND: { value: ndRT.texture }, uRes: { value: new THREE.Vector2(W, H) },
    uSat: { value: 1.15 }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uVig: { value: 0.20 }, uFlash: { value: 0.0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `
    uniform sampler2D tColor; uniform sampler2D tND; uniform vec2 uRes;
    uniform float uSat; uniform vec3 uGain; uniform float uVig; uniform float uFlash;
    varying vec2 vUv;
    void main() {
      vec4 col = texture2D(tColor, vUv);
      vec4 c0 = texture2D(tND, vUv);
      vec2 px = 1.0 / uRes;
      vec4 cL = texture2D(tND, vUv - vec2(px.x, 0.0));
      vec4 cR = texture2D(tND, vUv + vec2(px.x, 0.0));
      vec4 cU = texture2D(tND, vUv + vec2(0.0, px.y));
      vec4 cD = texture2D(tND, vUv - vec2(0.0, px.y));
      float dEdge = max(max(abs(cL.a - c0.a), abs(cR.a - c0.a)), max(abs(cU.a - c0.a), abs(cD.a - c0.a))) / max(c0.a, 1.0);
      float nEdge = length(cL.rgb - cR.rgb) + length(cU.rgb - cD.rgb);
      float edge = smoothstep(0.055, 0.14, dEdge) + smoothstep(0.42, 0.85, nEdge);
      if (length(c0.rgb) < 0.01) edge = 0.0;
      vec3 rgb = mix(col.rgb, vec3(0.11, 0.07, 0.12), clamp(edge, 0.0, 0.82));
      float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
      rgb = mix(vec3(luma), rgb, uSat) * uGain;
      float d = distance(vUv, vec2(0.5));
      rgb *= (1.0 - smoothstep(0.38, 0.88, d) * uVig);
      rgb = mix(rgb, vec3(1.0, 0.98, 0.93), clamp(uFlash, 0.0, 0.9));
      gl_FragColor = vec4(rgb, 1.0);
    }
  `,
});
fsScene.add(new THREE.Mesh(fsGeo, inkMat));

const dofScene = new THREE.Scene();
const dofMat = new THREE.ShaderMaterial({
  uniforms: {
    tInk: { value: inkRT.texture }, tND: { value: ndRT.texture },
    uRes: { value: new THREE.Vector2(W, H) }, uFocus: { value: 10.0 }, uBlur: { value: 0.0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `
    uniform sampler2D tInk; uniform sampler2D tND; uniform vec2 uRes; uniform float uFocus; uniform float uBlur;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tInk, vUv).rgb;
      if (uBlur < 0.1) { gl_FragColor = vec4(c, 1.0); return; }
      float depth = texture2D(tND, vUv).a;
      float coc = clamp(abs(depth - uFocus) / max(uFocus, 1.0), 0.0, 1.0) * uBlur;
      vec2 px = coc / uRes;
      vec3 sum = c * 2.0;
      sum += texture2D(tInk, vUv + vec2( px.x,  0.0)).rgb;
      sum += texture2D(tInk, vUv + vec2(-px.x,  0.0)).rgb;
      sum += texture2D(tInk, vUv + vec2( 0.0,  px.y)).rgb;
      sum += texture2D(tInk, vUv + vec2( 0.0, -px.y)).rgb;
      gl_FragColor = vec4(sum / 6.0, 1.0);
    }
  `,
});
dofScene.add(new THREE.Mesh(fsGeo, dofMat));

const savedMats = new Map();
function enterNdPass() {
  scene.traverse(obj => {
    if (!obj.isMesh || !obj.visible) return;
    if (obj.userData.noInk) { obj.userData._wasVis = true; obj.visible = false; return; }
    savedMats.set(obj, obj.material);
    if (obj.userData.isCard) {
      if (!obj.userData._ndMat) obj.userData._ndMat = makeCardNdMat(obj.userData.cardTex);
      obj.material = obj.userData._ndMat;
    } else {
      obj.material = worldNdMat;
    }
  });
}
function exitNdPass() {
  scene.traverse(obj => {
    if (obj.userData._wasVis) { obj.visible = true; obj.userData._wasVis = false; }
    if (savedMats.has(obj)) obj.material = savedMats.get(obj);
  });
  savedMats.clear();
}

window.renderFrame = function renderFrame(f) {
  const L = lightFor(f);
  skyUniforms.topColor.value.setHex(L.skyTop);
  skyUniforms.botColor.value.setHex(L.skyBot);
  scene.fog.color.setHex(L.fog);
  hemi.color.setHex(L.hemiSky); hemi.groundColor.setHex(L.hemiGnd); hemi.intensity = L.hemiInt;
  sun.color.setHex(L.sunColor); sun.intensity = L.sunInt;
  sun.position.set(Math.cos(L.az) * Math.cos(L.el) * 28, Math.sin(L.el) * 28, Math.sin(L.az) * Math.cos(L.el) * 28);

  const cam = camAt(f);
  camera.fov = cam.fov; camera.updateProjectionMatrix();
  camera.position.set(...cam.pos);
  camera.lookAt(...cam.target);
  if (cam.roll) camera.rotateZ(cam.roll * Math.PI / 180);

  const ws = worldAt(f);
  storeScene.visible = ws.showStore;
  studioGroup.visible = !ws.showStore;

  const bpKey = `${ws.mapMode}|${ws.mapMode === 'map_agloe' || ws.mapMode === 'map_rival' ? ws.mapPhase : 0}`;
  if (bpKey !== lastBpKey) {
    drawMapBoard(bpCanvas, ws.mapMode, ws.mapPhase);
    bpTex.needsUpdate = true;
    lastBpKey = bpKey;
  }

  const activeActors = new Set();
  for (const a of actorsAt(f)) {
    activeActors.add(a.id);
    const entry = getActorCard(a.id);
    entry.grp.visible = true;
    entry.grp.position.set(a.x, a.y, a.z);
    entry.grp.scale.setScalar(a.scale || 1.0);
    entry.mesh.quaternion.copy(camera.quaternion);
    const blink = blinkAt(f, a.seed || 1);
    const bob = q(Math.sin(f * 0.16 + (a.seed || 1)), 0.25);
    const key = `${a.outfit}|${a.facing}|${a.expr}|${blink}|${a.armL}|${a.armR}|${bob}`;
    if (key !== entry.lastKey) {
      drawCharacterCard(entry.ctx, { ...a, blink, bob });
      entry.texture.needsUpdate = true;
      entry.lastKey = key;
    }
  }
  for (const [id, entry] of cardPool) {
    if (!activeActors.has(id)) entry.grp.visible = false;
  }

  const activeFx = new Set();
  for (const fx of fxAt(f)) {
    activeFx.add(fx.id);
    const entry = getFxCard(fx.id);
    entry.mesh.visible = true;
    entry.mesh.position.set(fx.x, fx.y, fx.z);
    entry.mesh.scale.setScalar(fx.scale || 1.0);
    entry.mesh.quaternion.copy(camera.quaternion);
    if (fx.kind !== entry.lastKey) {
      drawFxCard(entry.ctx, fx.kind);
      entry.texture.needsUpdate = true;
      entry.lastKey = fx.kind;
    }
  }
  for (const [id, entry] of fxPool) {
    if (!activeFx.has(id)) entry.mesh.visible = false;
  }

  renderer.setRenderTarget(colorRT);
  renderer.render(scene, camera);

  enterNdPass();
  renderer.setRenderTarget(ndRT);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, camera);
  exitNdPass();

  inkMat.uniforms.uSat.value = L.sat;
  inkMat.uniforms.uGain.value.set(...L.gain);
  inkMat.uniforms.uVig.value = L.vignette;
  inkMat.uniforms.uFlash.value = L.flash;
  renderer.setRenderTarget(inkRT);
  renderer.render(fsScene, fsCam);

  const d = dofAt(f);
  dofMat.uniforms.uFocus.value = d.focus;
  dofMat.uniforms.uBlur.value = d.blur;
  renderer.setRenderTarget(null);
  renderer.render(dofScene, fsCam);
};

window.ready = true;
