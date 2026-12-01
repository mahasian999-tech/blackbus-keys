import * as THREE from 'three';

const W = 720, H = 1280, DUR = 60;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setPixelRatio(1);
document.getElementById('wrap').prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, W / H, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8890a8, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(4, 8, 6);
scene.add(sun);

// ---------- toon helpers ----------
const grad = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...extra });
const INK = 0x0c0c12;

function outline(mesh, t = 0.035) {
  const g = mesh.geometry;
  let m;
  if (g.type === 'BoxGeometry') {
    const p = g.parameters;
    m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
    m.scale.set((p.width + 2 * t) / p.width, (p.height + 2 * t) / p.height, (p.depth + 2 * t) / p.depth);
  } else {
    const mat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>',
        `vec3 transformed = position + normalize(normal) * ${t.toFixed(4)};`);
    };
    m = new THREE.Mesh(g, mat);
  }
  mesh.add(m);
  return mesh;
}
function mk(geo, color, { ol = 0.035, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], parent } = {}) {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl);
  if (ol) outline(m, ol);
  if (parent) parent.add(m);
  return m;
}
const box = (w, h, d, color, o = {}) => mk(new THREE.BoxGeometry(w, h, d), color, o);
const cyl = (r, h, color, o = {}) => mk(new THREE.CylinderGeometry(r, r, h, 20), color, o);
const sph = (r, color, o = {}) => mk(new THREE.SphereGeometry(r, 28, 20), color, o);
const ink = (geo, pos = [0, 0, 0], parent) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: INK }));
  m.position.set(...pos); if (parent) parent.add(m); return m;
};

function canvasTex(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { c, g: c.getContext('2d'), tex };
}
const FONT = '700 {S}px Loma, Garuda, sans-serif';
const fnt = (s) => FONT.replace('{S}', s);

// ---------- characters ----------
function makeChar(kind) {
  const root = new THREE.Group();
  const suit = kind === 'teacher' ? 0x2a2a3c : kind === 'principal' ? 0x1e2a5c : null;
  const g = {};
  g.root = root;
  g.inner = new THREE.Group(); root.add(g.inner);
  const P = g.inner;
  // legs + shoes
  g.legL = new THREE.Group(); g.legR = new THREE.Group();
  [[g.legL, -0.17], [g.legR, 0.17]].forEach(([lg, x]) => {
    lg.position.set(x, 0.58, 0); P.add(lg);
    ink(new THREE.CylinderGeometry(0.065, 0.065, 0.58, 12), [0, -0.29, 0], lg);
    const sh = sph(0.14, INK, { ol: 0, pos: [0, -0.56, 0.05], scl: [1, 0.55, 1.5], parent: lg });
  });
  // body
  g.body = new THREE.Group(); g.body.position.y = 0; P.add(g.body);
  box(0.62, 0.62, 0.38, suit || 0xf4f4f4, { pos: [0, 0.9, 0], parent: g.body });
  if (!suit) box(0.64, 0.24, 0.4, 0x2f5db0, { pos: [0, 0.69, 0], ol: 0.02, parent: g.body });
  else box(0.1, 0.4, 0.04, 0xd02030, { pos: [0, 0.95, 0.2], ol: 0.015, parent: g.body });
  // arms
  g.armL = new THREE.Group(); g.armR = new THREE.Group();
  [[g.armL, -0.36], [g.armR, 0.36]].forEach(([ag, x]) => {
    ag.position.set(x, 1.12, 0); g.body.add(ag);
    ink(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 10), [0, -0.27, 0], ag);
    sph(0.085, 0xffffff, { ol: 0.02, pos: [0, -0.58, 0], parent: ag });
  });
  // head
  g.head = new THREE.Group(); g.head.position.y = 1.78; P.add(g.head);
  const head = sph(0.62, 0xffffff, { ol: 0.04, scl: [1, 0.9, 0.95], parent: g.head });
  const hairMat = new THREE.MeshToonMaterial({ color: kind === 'teacher' || kind === 'principal' ? 0x9a9aa4 : 0x111118, gradientMap: grad });
  const cap = (theta, r = 0.635, o = [0, 0, 0], sc = [1, 0.9, 0.95]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, theta), hairMat);
    m.position.set(...o); m.scale.set(...sc); g.head.add(m); return m;
  };
  if (kind === 'hero') { cap(0.82); sph(0.13, 0x111118, { ol: 0, pos: [0.08, 0.62, 0], parent: g.head }); }
  if (kind === 'girl') {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 16), hairMat);
    back.position.set(0, -0.05, -0.1); back.scale.set(1, 0.95, 0.9); g.head.add(back);
    cap(0.95, 0.64, [0, 0.01, 0.02]);
  }
  if (kind === 'teacher' || kind === 'principal') {
    cap(0.6, 0.64);
    [-0.2, 0.2].forEach((x) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), new THREE.MeshBasicMaterial({ color: INK }));
      t.position.set(x, 0.04, 0.57); g.head.add(t);
    });
    ink(new THREE.BoxGeometry(0.1, 0.025, 0.02), [0, 0.06, 0.6], g.head);
  }
  // eyes
  g.eyes = [];
  [-0.21, 0.21].forEach((x) => {
    const e = ink(new THREE.SphereGeometry(0.07, 12, 10), [x, 0.04, 0.56], g.head);
    e.scale.set(1, 1.35, 0.5); g.eyes.push(e);
  });
  // mouths
  g.mouths = {};
  const mg = new THREE.Group(); mg.position.set(0, -0.2, 0.55); g.head.add(mg); g.mouthG = mg;
  const mm = new THREE.MeshBasicMaterial({ color: INK });
  const tor = (r, rotz) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 20, Math.PI), mm); m.rotation.z = rotz; return m; };
  g.mouths.smile = tor(0.14, Math.PI);
  g.mouths.worry = tor(0.12, 0); g.mouths.worry.position.y = -0.04;
  g.mouths.o = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), mm); g.mouths.o.scale.set(1, 1.3, 0.5);
  g.mouths.flat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.02), mm);
  g.mouths.sleep = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mm); g.mouths.sleep.scale.z = 0.5;
  const grin = new THREE.Group();
  const gb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.02), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const go = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.01), mm); go.position.z = -0.01;
  grin.add(go, gb); g.mouths.grin = grin;
  Object.values(g.mouths).forEach((m) => { mg.add(m); m.visible = false; });
  // sweat drop
  g.sweat = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7ac0f0 }));
  g.sweat.scale.y = 1.4; g.head.add(g.sweat); g.sweat.visible = false;
  scene.add(root); root.visible = false;
  return g;
}

function pose(c, o = {}) {
  const { x = 0, y = 0, z = 0, ry = 0, s = 1, mouth = 'smile', t = 0, look = 0,
    armL = [0, 0], armR = [0, 0], tilt = 0, nod = 0, swing = 0, bob = 1, sweat = false, sleep = false } = o;
  c.root.visible = true;
  c.root.position.set(x, y + Math.abs(Math.sin(t * 5 + x)) * 0.04 * bob, z);
  c.root.rotation.y = ry; c.root.scale.setScalar(s);
  c.armL.rotation.set(armL[0], 0, armL[1]); c.armR.rotation.set(armR[0], 0, armR[1]);
  c.legL.rotation.x = Math.sin(t * 10) * swing; c.legR.rotation.x = -Math.sin(t * 10) * swing;
  c.head.rotation.set(nod, look, tilt);
  Object.entries(c.mouths).forEach(([k, m]) => (m.visible = k === mouth));
  const blink = sleep || (((t * 1.7 + x * 3) % 3) < 0.09);
  c.eyes.forEach((e) => (e.scale.y = blink ? 0.12 : 1.35));
  c.sweat.visible = sweat;
  if (sweat) c.sweat.position.set(0.55, 0.3 - ((t * 0.6) % 0.4), 0.3);
}

const hero = makeChar('hero'), girl = makeChar('girl'), teacher = makeChar('teacher'), principal = makeChar('principal');
const runners = [makeChar('hero'), makeChar('girl'), makeChar('hero'), makeChar('girl')];
const allChars = [hero, girl, teacher, principal, ...runners];

// ---------- sprites ----------
function textSprite(text, color = '#ffe650', size = 1) {
  const { c, g, tex } = canvasTex(256, 256);
  g.font = fnt(150); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 22; g.strokeStyle = '#111'; g.strokeText(text, 128, 138);
  g.fillStyle = color; g.fillText(text, 128, 138); tex.needsUpdate = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.setScalar(size); sp.visible = false; sp.renderOrder = 10; scene.add(sp); return sp;
}
const sprQ = textSprite('?!', '#ffe650', 1.3);
const sprEx = textSprite('!', '#ff3b30', 1.4);
const sprZ = [textSprite('Z', '#8a96ff', 0.7), textSprite('Z', '#8a96ff', 0.9), textSprite('Z', '#8a96ff', 1.1)];
const sprDots = textSprite('…', '#ff3b30', 1.4);
const sprKnock = (() => {
  const { c, g, tex } = canvasTex(512, 160);
  g.font = fnt(90); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 16; g.strokeStyle = '#111'; g.strokeText('ก๊อก ก๊อก', 256, 84); g.fillStyle = '#ff3b30'; g.fillText('ก๊อก ก๊อก', 256, 84);
  tex.needsUpdate = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(2.2, 0.7, 1); sp.visible = false; sp.renderOrder = 10; scene.add(sp); return sp;
})();
const notes = [];
for (let i = 0; i < 7; i++) {
  const gr = new THREE.Group();
  sph(0.13, 0xffe650, { ol: 0.02, parent: gr, scl: [1, 0.8, 0.8] });
  cyl(0.025, 0.55, 0xffe650, { ol: 0.01, pos: [0.12, 0.27, 0], parent: gr });
  box(0.22, 0.08, 0.03, 0xffe650, { ol: 0.01, pos: [0.22, 0.52, 0], parent: gr });
  gr.visible = false; scene.add(gr); notes.push(gr);
}

// ---------- shared props ----------
const laptop = new THREE.Group();
const lapScreen = canvasTex(512, 320);
const lapBase = box(1.3, 0.06, 0.85, 0x8c8c98, { pos: [0, 0.03, 0], parent: laptop, ol: 0.02 });
const lid = new THREE.Group(); lid.position.set(0, 0.06, -0.42); laptop.add(lid);
box(1.3, 0.85, 0.05, 0x23232b, { pos: [0, 0.43, 0], parent: lid, ol: 0.02 });
const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.72), new THREE.MeshBasicMaterial({ map: lapScreen.tex }));
scr.position.set(0, 0.43, 0.03); lid.add(scr);
scene.add(laptop); laptop.visible = false;
function drawCode(t, kind = 'code') {
  const g = lapScreen.g;
  g.fillStyle = '#04110a'; g.fillRect(0, 0, 512, 320);
  const seed = Math.floor(t * 10);
  for (let i = 0; i < 12; i++) {
    const ln = 4 + ((seed * 7 + i * 13) % 14);
    g.fillStyle = i % 3 === 0 ? '#9dffb0' : '#32e06a';
    g.fillRect(24 + (i % 4) * 14, 22 + i * 24, ln * 22, 10);
  }
  if (kind === 'hacked') { g.fillStyle = '#ff3b30'; g.font = fnt(46); g.fillText('ACCESS GRANTED', 40, 290); }
  lapScreen.tex.needsUpdate = true;
}

function deskAt(x, z, w = 2.4) {
  const gr = new THREE.Group(); gr.position.set(x, 0, z);
  box(w, 0.1, 1.1, 0xb87846, { pos: [0, 0.8, 0], parent: gr });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(0.05, 0.78, 0x6a4630, { ol: 0.02, pos: [a * (w / 2 - 0.1), 0.39, b * 0.45], parent: gr }));
  return gr;
}

// ---------- sets ----------
const sets = {};
function checkerTex(w, h, c1, c2, n) {
  const { c, g, tex } = canvasTex(256, 256);
  g.fillStyle = c1; g.fillRect(0, 0, 256, 256); g.fillStyle = c2;
  const s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2) g.fillRect(i * s, j * s, s, s);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(w, h); tex.needsUpdate = true; return tex;
}

// classroom
const board = canvasTex(1024, 400);
sets.room = (() => {
  const gr = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: checkerTex(7, 7, '#cfcfd8', '#9a9aae', 2) }));
  floor.rotation.x = -Math.PI / 2; gr.add(floor);
  box(16, 7, 0.3, 0xd7d9e4, { pos: [0, 3.5, -5.2], parent: gr, ol: 0 });
  box(0.3, 7, 14, 0xc9ccdc, { pos: [-8, 3.5, 0], parent: gr, ol: 0 });
  box(0.3, 7, 14, 0xc9ccdc, { pos: [8, 3.5, 0], parent: gr, ol: 0 });
  box(16, 0.4, 0.4, 0x6e6e80, { pos: [0, 0.2, -5.0], parent: gr, ol: 0.02 });
  box(7.4, 3.0, 0.15, 0xffffff, { pos: [0, 2.9, -5.0], parent: gr, ol: 0.05 });
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 2.6), new THREE.MeshBasicMaterial({ map: board.tex }));
  bp.position.set(0, 2.9, -4.91); gr.add(bp);
  for (let i = 0; i < 3; i++) box(1.6, 0.12, 0.5, 0xffffff, { pos: [-4 + i * 4, 6.4, -2], parent: gr, ol: 0.02 });
  for (let i = 0; i < 3; i++) box(0.12, 1.8, 2.4, 0x58a0e8, { pos: [-7.8, 3.4, -3 + i * 2.8], parent: gr, ol: 0.04 });
  // speaker + podium (toggled by scene)
  const spk = new THREE.Group(); spk.position.set(0, 4.7, -4.7);
  box(1.8, 1.8, 0.5, 0x3a3a46, { parent: spk });
  cyl(0.6, 0.12, 0x15151b, { ol: 0.02, rot: [Math.PI / 2, 0, 0], pos: [0, 0, 0.3], parent: spk });
  gr.add(spk); gr.userData.spk = spk;
  const pod = box(2.2, 1.4, 1.0, 0x8a5a36, { pos: [0, 0.7, -2.6], ol: 0.05 }); gr.add(pod); gr.userData.pod = pod;
  scene.add(gr); gr.visible = false; return gr;
})();
function drawBoard(mode, p = 0, t = 0) {
  const g = board.g; g.fillStyle = '#f7f7f0'; g.fillRect(0, 0, 1024, 400);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222';
  if (mode === 'math') { g.font = fnt(170); g.fillText('1 + 1 = ?', 512, 205); }
  if (mode === 'grades') {
    g.font = fnt(56); g.fillText('ผลสอบ ม.4', 512, 44);
    const subs = ['คณิต', 'ฟิสิกส์', 'อังกฤษ', 'เคมี', 'สังคม'];
    const n = Math.floor(p * 9) + 1;
    subs.forEach((s, i) => {
      const y = 112 + i * 58; g.textAlign = 'left'; g.font = fnt(46); g.fillStyle = '#222'; g.fillText(s, 200, y);
      if (i < n) {
        g.fillStyle = '#999'; g.fillText('F', 580, y);
        if (n - i > 1 || (p * 9) % 1 > 0.4) { g.strokeStyle = '#e02020'; g.lineWidth = 6; g.beginPath(); g.moveTo(570, y - 22); g.lineTo(615, y + 22); g.stroke();
          g.fillStyle = '#1a9a3a'; g.fillText('4.00', 680, y); }
      }
    });
  }
  if (mode === 'score') {
    g.fillStyle = '#1d4d33'; g.fillRect(60, 30, 904, 340);
    g.strokeStyle = '#a87a4a'; g.lineWidth = 14; g.strokeRect(60, 30, 904, 340);
    g.fillStyle = '#fff'; g.font = fnt(70); g.fillText('อันดับ 1', 512, 120);
    g.fillStyle = '#ffe650'; g.font = fnt(110); g.fillText('ผม (4.00)', 512, 250);
  }
  if (mode === 'timetable') {
    g.textAlign = 'center';
    const days = ['จ', 'อ', 'พ', 'พฤ', 'ศ'];
    days.forEach((d, c) => { g.fillStyle = '#222'; g.font = fnt(34); g.fillText(d, 200 + c * 130, 24); });
    const n = Math.floor(p * 30) + 1;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const x = 135 + c * 130, y = 48 + r * 70, on = r * 5 + c < n;
      g.fillStyle = on ? '#7bdc8a' : '#e6e6e6'; g.fillRect(x, y, 124, 64);
      g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(x, y, 124, 64);
      if (on) { g.fillStyle = '#222'; g.font = fnt(36); g.fillText('พละ', x + 62, y + 34); }
    }
  }
  board.tex.needsUpdate = true;
}

// exterior
const wallTex = (() => {
  const { c, g, tex } = canvasTex(512, 1024);
  g.fillStyle = '#ecedf5'; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = '#c8202e'; g.fillRect(0, 70, 512, 70);
  g.fillStyle = '#3f74c4';
  for (let r = 0; r < 10; r++) for (let cc = 0; cc < 6; cc++) g.fillRect(24 + cc * 80, 190 + r * 80, 56, 52);
  tex.needsUpdate = true; return tex;
})();
sets.ext = (() => {
  const gr = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x7c7e88 })); ground.rotation.x = -Math.PI / 2; gr.add(ground);
  const bmat = [0, 1, 2, 3, 4, 5].map(() => toon(0xecedf5)); bmat[4] = new THREE.MeshBasicMaterial({ map: wallTex });
  const b = new THREE.Mesh(new THREE.BoxGeometry(11, 15, 4), bmat); b.position.set(0, 7.5, -9); outline(b, 0.06); gr.add(b);
  [[-9.5, 11, 0x5a8fd8], [9.5, 13, 0x4d7fc6]].forEach(([x, h, c]) => box(6, h, 4, c, { pos: [x, h / 2, -10], parent: gr, ol: 0.06 }));
  box(2.4, 3, 0.3, 0x3a3a4c, { pos: [0, 1.5, -6.95], parent: gr, ol: 0.04 });
  const em = cyl(1.1, 0.3, 0xc8202e, { rot: [Math.PI / 2, 0, 0], pos: [0, 4.4, -6.9], ol: 0.05, parent: gr });
  cyl(2.0, 0.35, 0x4a9a52, { pos: [0, 0.17, -2], parent: gr, ol: 0.05 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.14, 8, 40), toon(0xc8202e)); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.3, -2); outline(ring, 0.03); gr.add(ring);
  box(0.12, 4, 0.12, 0xaaaaaa, { pos: [3.8, 2, -4], parent: gr, ol: 0.03 });
  box(1.3, 0.8, 0.05, 0xffffff, { pos: [4.5, 3.6, -4], parent: gr, ol: 0.02 });
  gr.userData.emblem = em;
  scene.add(gr); gr.visible = false; return gr;
})();

// hack room (dark)
const rain = canvasTex(512, 512);
sets.hack = (() => {
  const gr = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x0d1318 })); floor.rotation.x = -Math.PI / 2; gr.add(floor);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: rain.tex })); w.position.set(0, 4, -4); gr.add(w);
  scene.add(gr); gr.visible = false; return gr;
})();
function drawRain(t) {
  const g = rain.g; g.fillStyle = '#04080a'; g.fillRect(0, 0, 512, 512);
  g.font = '700 22px monospace'; g.textAlign = 'center';
  const chars = '01ABXZ';
  for (let i = 0; i < 22; i++) {
    const x = 12 + i * 23, sp = 120 + ((i * 37) % 100), y0 = (t * sp + i * 97) % 640 - 60;
    for (let j = 0; j < 10; j++) {
      g.fillStyle = `rgba(40,${255 - j * 22},90,${1 - j * 0.09})`;
      g.fillText(chars[(i * 5 + j + Math.floor(t * 6 * (j % 3 + 1))) % 6], x, y0 - j * 26);
    }
  }
  rain.tex.needsUpdate = true;
}

// canteen
const sign = canvasTex(1024, 512);
sets.canteen = (() => {
  const gr = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ map: checkerTex(7, 7, '#ead9b8', '#cdb48a', 2) })); floor.rotation.x = -Math.PI / 2; gr.add(floor);
  box(16, 7, 0.3, 0xf0e2c4, { pos: [0, 3.5, -5.2], parent: gr, ol: 0 });
  const g = sign.g; g.fillStyle = '#ffc828'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#111'; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 496);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.font = fnt(170); g.fillText('โรงอาหาร', 512, 150);
  g.fillStyle = '#d82020'; g.font = fnt(190); g.fillText('ฟรีทุกเมนู!!', 512, 360); sign.tex.needsUpdate = true;
  box(7, 3.2, 0.2, 0xffffff, { pos: [0, 4.6, -5.0], parent: gr, ol: 0.05 });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.0), new THREE.MeshBasicMaterial({ map: sign.tex })); sp.position.set(0, 4.6, -4.89); gr.add(sp);
  box(9, 1.2, 1.4, 0xbfc2d2, { pos: [0, 0.6, -3.4], parent: gr, ol: 0.05 });
  [0xf0b43c, 0xd0463c, 0x5ab050, 0xf0b43c, 0xd0463c].forEach((c, i) => {
    cyl(0.5, 0.06, 0xffffff, { pos: [-3.2 + i * 1.6, 1.25, -3.4], parent: gr, ol: 0.02 });
    sph(0.36, c, { pos: [-3.2 + i * 1.6, 1.5, -3.4], parent: gr, scl: [1, 0.7, 1], ol: 0.025 });
  });
  scene.add(gr); gr.visible = false; return gr;
})();

// track
sets.track = (() => {
  const gr = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ color: 0x5cae52 })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.02; gr.add(grass);
  const tr = new THREE.Mesh(new THREE.PlaneGeometry(120, 7), new THREE.MeshBasicMaterial({ color: 0xc4503a })); tr.rotation.x = -Math.PI / 2; tr.position.set(0, 0, 0.5); gr.add(tr);
  for (let i = -3; i <= 3; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(120, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, 0.5 + i); gr.add(l); }
  for (let i = 0; i < 6; i++) box(7, 9 + (i % 3) * 3, 4, i % 2 ? 0x4d7fc6 : 0x5a8fd8, { pos: [-30 + i * 12, 5, -14], parent: gr, ol: 0.06 });
  box(3, 0.2, 1, 0x9a6a3c, { pos: [10, 0.6, -2.2], parent: gr, ol: 0.04 });
  const sb = canvasTex(512, 160), g = sb.g; g.fillStyle = '#4e9650'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#fff'; g.font = fnt(100); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('คาบ พละ', 256, 86); sb.tex.needsUpdate = true;
  box(5, 1.6, 0.2, 0xffffff, { pos: [10, 4, -6], parent: gr, ol: 0.05 });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.5), new THREE.MeshBasicMaterial({ map: sb.tex })); sp.position.set(10, 4, -5.89); gr.add(sp);
  scene.add(gr); gr.visible = false; return gr;
})();

// ---------- scene logic ----------
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const SKY = 0x8cc8f0, ROOMBG = 0xd7d9e4, DARK = 0x04080a;
let shakeAmt = 0;

function cam(pos, look, shake = 0, t = 0) {
  camera.position.set(pos[0] + Math.sin(t * 47) * shake, pos[1] + Math.cos(t * 53) * shake, pos[2]);
  camera.lookAt(look[0], look[1], look[2]);
}
function place(lp, x, y, z) { lp.visible = true; lp.position.set(x, y, z); }
const typeArms = (t) => ({ armL: [-1.1 + Math.sin(t * 22) * 0.12, 0.2], armR: [-1.1 - Math.sin(t * 22) * 0.12, -0.2] });

const SC = [
  // 0 intro
  [0, 2, 'ext', (t, p) => {
    scene.background = new THREE.Color(SKY);
    cam([0, 1.8 + p * 1.2, 11 - p * 3], [0, 6.5 - p * 1.2, -8]);
    pose(hero, { x: 1.4, z: 2.5, ry: -0.35, mouth: 'smile', t, armR: [0, -2.6 + Math.sin(t * 10) * 0.3] });
  }],
  // 1 hack
  [2, 5, 'hack', (t, p) => {
    scene.background = new THREE.Color(DARK); drawRain(t); drawCode(t);
    const a = -0.5 + p * 1.0;
    cam([Math.sin(a) * 5.2, 1.9, Math.cos(a) * 5.2], [0, 1.5, 0]);
    const d = deskAt(0, 0, 2.8); d.visible = true; deskVis.push(d);
    place(laptop, 0, 0.85, 0.15); lid.rotation.x = -0.12;
    pose(hero, { z: -1.1, mouth: 'grin', t, ...typeArms(t) });
  }],
  // 2 grades
  [5, 9, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('grades', p); drawCode(t, 'hacked');
    cam([0.2, 2.3, 7.2 - p * 1.6], [0, 2.4 - p * 0.2, -2]);
    deskVis.push(deskAt(1.1, 1.6)); place(laptop, 1.1, 0.85, 1.7); lid.rotation.x = -0.12;
    pose(hero, { x: 1.1, z: 0.55, ry: -0.35, mouth: 'grin', t, ...typeArms(t) });
  }],
  // 3 friend
  [9, 13, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('score');
    cam([0.3 - p * 0.6, 1.9, 6.6 - p * 0.4], [0, 1.9, 0]);
    pose(girl, { x: -1.3, z: 0.3, y: Math.abs(Math.sin(t * 7)) * 0.25, ry: 0.35, mouth: 'o', t, armL: [0, 2.6], armR: [0, -2.6] });
    pose(hero, { x: 1.3, z: 0.3, ry: -0.35, mouth: 'grin', t, look: -0.3 });
    sprQ.visible = true; sprQ.position.set(-1.3, 3.9 + Math.sin(t * 6) * 0.08, 0.5);
  }],
  // 4 speaker
  [13, 18, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('math');
    sets.room.userData.spk.visible = true; sets.room.userData.pod.visible = true;
    cam([0, 2.2, 6.3 - p], [0, 2.6, -3], 0.05, t);
    pose(principal, { z: -3.1, mouth: 'o', t, armL: [0, 2.7], armR: [0, -2.7], look: Math.sin(t * 4) * 0.2 });
    notes.forEach((n, i) => { n.visible = true; const k = ((t * 0.7 + i / 7) % 1);
      n.position.set(-3.2 + (i % 4) * 2.2 + Math.sin(t * 5 + i) * 0.3, 4.2 + k * 1.2, -4 + k * 5.2); n.rotation.z = Math.sin(t * 6 + i) * 0.4; n.scale.setScalar(0.5 + k * 1.1); });
  }],
  // 5 canteen
  [18, 23, 'canteen', (t, p) => {
    scene.background = new THREE.Color(0xf0e2c4);
    cam([0, 1.9, 7 - p * 1.4], [0, 2.2, -3]);
    pose(hero, { x: -2.4, z: 0.4, y: Math.abs(Math.sin(t * 6)) * 0.2, mouth: 'grin', t, armL: [0, 2.6], armR: [0, -2.6] });
    pose(girl, { x: 0, z: 0.1, y: Math.abs(Math.sin(t * 6 + 1)) * 0.2, mouth: 'grin', t, armL: [0, 2.6], armR: [0, -2.6] });
    pose(runners[0], { x: 2.4, z: 0.4, y: Math.abs(Math.sin(t * 6 + 2)) * 0.2, mouth: 'grin', t, armL: [0, 2.6], armR: [0, -2.6] });
  }],
  // 6 timetable
  [23, 28, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('timetable', p);
    cam([-1 + p * 1, 2.2, 6.6], [0, 2.4, -2]);
    pose(hero, { x: 1.6, z: 0.8, y: Math.abs(Math.sin(t * 6)) * 0.15, ry: -0.4, mouth: 'grin', t, armL: [0, 2.7], armR: [0, -2.7] });
    pose(girl, { x: -1.6, z: 0.8, ry: 0.4, mouth: 'o', t, armL: [0, 2.7], armR: [0, -2.7] });
  }],
  // 7 run
  [28, 34, 'track', (t, p) => {
    scene.background = new THREE.Color(SKY);
    const cx = 2 + p * 10;
    cam([cx, 2.0, 8], [cx + 1, 1.3, 0]);
    runners.forEach((r, i) => pose(r, { x: ((t * 3.2 + i * 2.6) % 14) + cx - 6, z: 0.5 + (i % 2) * 1.6 - 1, ry: Math.PI / 2, mouth: 'grin', t: t * 1.3 + i, swing: 0.9, armL: [Math.sin(t * 12 + i) * 0.9, 0.2], armR: [-Math.sin(t * 12 + i) * 0.9, -0.2] }));
    pose(hero, { x: 10, z: -2.2, y: 0.7, mouth: 'smile', t, armL: [0, 0.5], armR: [0, -0.5] });
  }],
  // 8 teacher arrives
  [34, 40, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('math'); drawCode(t, 'hacked');
    cam([0, 2.2, 6.4], [0, 1.8, 0]);
    deskVis.push(deskAt(0, 0.6)); place(laptop, -0.4, 0.85, 0.7); lid.rotation.x = -0.12;
    pose(hero, { x: -0.4, z: -0.55, mouth: 'grin', t, ...typeArms(t) });
    const tx = 6.5 - ease(p * 1.5) * 4.1;
    pose(teacher, { x: tx, z: -0.2, ry: -1.1, s: 1.12, mouth: 'flat', t, swing: p < 0.67 ? 0.5 : 0, bob: 0, armL: [0, 0.25], armR: [0, -0.25] });
    if (p > 0.7) { sprDots.visible = true; sprDots.position.set(tx, 4.1, 0.5); }
  }],
  // 9 close
  [40, 46, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('math'); drawCode(t, 'hacked');
    cam([0, 2.2, 6.2], [0, 1.8, 0]);
    deskVis.push(deskAt(0, 0.6)); place(laptop, -0.4, 0.85, 0.7); lid.rotation.x = -0.12 + ease(p * 3) * 1.65;
    pose(hero, { x: -0.4, z: -0.55, mouth: 'worry', t, sweat: true, look: 0.5, armL: [0, 0.3], armR: [0, -0.3] });
    pose(teacher, { x: 1.9, z: -0.2, ry: -1.1, s: 1.12, mouth: 'flat', t, bob: 0, armL: [0, 0.25], armR: [0, -0.25] });
    notes.slice(0, 2).forEach((n, i) => { n.visible = true; n.position.set(-2.2 + i * 0.7, 3.5 + Math.sin(t * 3 + i) * 0.2 + i * 0.4, 0.5); n.rotation.z = Math.sin(t * 4 + i) * 0.3; n.scale.setScalar(0.7); });
  }],
  // 10 wake
  [46, 54, 'room', (t, p) => {
    scene.background = new THREE.Color(ROOMBG); drawBoard('math');
    cam([0.4, 2.1, 6.2], [0, 1.7, 0]);
    deskVis.push(deskAt(0, 0.6, 2.8));
    const awake = p > 0.58;
    if (!awake) {
      pose(hero, { x: -0.4, z: -0.5, y: -0.3, mouth: 'sleep', sleep: true, t, bob: 0, nod: 0.75, armL: [-1.2, 0.3], armR: [-1.2, -0.3] });
      sprZ.forEach((s, i) => { s.visible = true; s.position.set(0.9 + i * 0.5, 2.9 + i * 0.6 + ((t * 0.6) % 0.6), 0.4); });
    } else {
      const k = (p - 0.58) / 0.42;
      pose(hero, { x: -0.4, z: -0.5, y: Math.abs(Math.sin(k * 8)) * 0.3 * (1 - k), mouth: 'o', t, look: 0.4, armL: [0, 2.5], armR: [0, -2.5] });
      sprEx.visible = true; sprEx.position.set(0.9, 3.9, 0.5);
    }
    pose(teacher, { x: -3.2, z: 0.3, ry: 1.0, s: 1.12, mouth: 'flat', t, bob: 0, armL: [0, 0.25], armR: [-1.2 + Math.sin(t * 14) * 0.25, -0.3] });
    if (p > 0.2) { sprKnock.visible = true; sprKnock.position.set(-1.8, 4.1 + (Math.floor(t * 8) % 2) * 0.08, 0.5); }
  }],
  // 11 end
  [54, 60, 'ext', (t, p) => {
    scene.background = new THREE.Color(SKY);
    cam([0, 1.8 + ease(p) * 3, 11 + p * 2], [0, 5 + p * 1.5, -8]);
    const q = ease(p);
    pose(hero, { x: -2.6 + q * 2.6, z: 3 - q * 8, ry: 0.2 * (1 - q), s: 1, mouth: 'smile', t, swing: 0.6, armL: [Math.sin(t * 10) * 0.5, 0.15], armR: [-Math.sin(t * 10) * 0.5, -0.15] });
  }],
];

const CAPS = [
  [0, 2, 'โรงเรียนนี้...'], [2, 5, 'วันหนึ่งผมแฮ็กได้ทุกอย่าง'], [5, 9, 'เริ่มจาก... แก้เกรด'],
  [9, 13, 'เพื่อนถามว่า ทำได้ไง'], [13, 18, 'ต่อมา... เสียงตามสาย'], [18, 23, 'โรงอาหารฟรีทั้งโรงเรียน'],
  [23, 28, 'ตารางเรียน เหลือแต่พละ'], [28, 34, 'ทุกคนมีความสุข'], [34, 40, 'ยกเว้นครูฝ่ายปกครอง'],
  [40, 46, 'แต่ผมเนียนมาก'], [46, 50, '...แล้วผมก็ตื่น'], [50, 54, 'ครูเคาะโต๊ะ'], [54, 60, 'พรุ่งนี้... ลองใหม่'],
];

const deskVis = [];
const capEl = document.getElementById('cap'), endEl = document.getElementById('end'), flashEl = document.getElementById('flash');

window.frame = async (n) => {
  const t = n / 30;
  deskVis.splice(0).forEach((d) => scene.remove(d));
  Object.values(sets).forEach((s) => (s.visible = false));
  allChars.forEach((c) => (c.root.visible = false));
  [sprQ, sprEx, sprDots, sprKnock, ...sprZ].forEach((s) => (s.visible = false));
  notes.forEach((x) => (x.visible = false)); laptop.visible = false;
  sets.room.userData.spk.visible = false; sets.room.userData.pod.visible = false;
  let cur = SC.find((s) => t >= s[0] && t < s[1]) || SC[SC.length - 1];
  sets[cur[2]].visible = true;
  const p = (t - cur[0]) / (cur[1] - cur[0]);
  // desks created in scene fn are added to the scene
  const before = scene.children.length;
  cur[3](t, p);
  deskVis.forEach((d) => scene.add(d));
  const cp = CAPS.find((c) => t >= c[0] && t < c[1]);
  capEl.textContent = cp ? cp[2] : '';
  capEl.style.transform = cp ? `scale(${1 + 0.1 * Math.max(0, 1 - (t - cp[0]) * 8)})` : '';
  endEl.style.display = t >= 55 ? 'block' : 'none';
  const since = SC.map((s) => t - s[0]).filter((d) => d >= 0 && d < 0.12 && d > 0);
  flashEl.style.opacity = since.length && t > 0.2 ? 0.55 * (1 - since[0] / 0.12) : 0;
  renderer.render(scene, camera);
  await new Promise((r) => requestAnimationFrame(() => r()));
};
window.ready = true;
