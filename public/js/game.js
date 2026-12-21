// Snowball Showdown — 2.5D illustrated depth-layered Canvas engine.
import { LEVELS, ROUND_TIME, BADGES } from './levels.js';
import { ICONS, ICON_IDS, iconSVG, iconDataURL } from './icons.js';
import { sfx, unlockAudio, isMuted, setMuted } from './audio.js?v=elf1';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

// ======================= profile persistence =======================
const PKEY = 'snowball_showdown_profile_v1';
const profile = Object.assign({
  name: '', icon: 'elf', unlockedLevel: 1, selectedLevel: 1, coins: 0,
  unlockedIcons: [], best: {}, emergencyUsed: false,
}, safeParse(localStorage.getItem(PKEY)));
function safeParse(s) { try { return JSON.parse(s) || {}; } catch (e) { return {}; } }
function saveProfile() { try { localStorage.setItem(PKEY, JSON.stringify(profile)); } catch (e) {} }
function iconUnlocked(id) {
  const u = ICONS[id].unlock;
  if (!u) return true;
  if (profile.unlockedIcons.includes(id)) return true;
  if (u.level && profile.unlockedLevel >= u.level) return true;
  return false;
}
function lockText(id) {
  const u = ICONS[id].unlock; if (!u) return '';
  if (u.level) return '🔒 Tree L' + u.level;
  return '🔒 ' + u.coins + ' 🪙';
}

// ======================= assets =======================
const ASSETS = ['bg-village', 'tree-board', 'elf', 'reindeer', 'santa-sleigh', 'gift-parachute', 'candy-cane-pack', 'golden-star', 'mitten-snowball'];
const IMG = {};
let assetsReady = false;
Promise.all(ASSETS.map((n) => new Promise((res) => {
  const im = new Image(); im.decoding = 'async';
  im.onload = () => res(); im.onerror = () => res();
  im.src = 'assets/' + n + '.webp'; IMG[n] = im;
}))).then(() => { assetsReady = true; document.body.classList.add('ready'); });
const iconCache = {};
function iconImg(id) {
  if (!iconCache[id]) { const im = new Image(); im.src = iconDataURL(id); iconCache[id] = im; }
  return iconCache[id];
}

// ======================= canvas & projection =======================
const canvas = $('scene');
const ctx = canvas.getContext('2d', { alpha: false });
let W = 1, H = 1, DPR = 1, F = 800, HY = 400, CX = 400, portrait = false;
const EYE = 1.6, BG_HORIZON = 0.63, GRAV = 9.8;
const cam = { x: 0, y: 0, tx: 0, ty: 0, shake: 0 };
let vignette = null, aurora = null, soft = null, warm = null, gold = null, cyan = null;

function makeGlow(color, size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, color); gr.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.45)')); gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
}
soft = makeGlow('rgba(255,255,255,1)');
warm = makeGlow('rgba(255,196,110,1)');
gold = makeGlow('rgba(255,214,90,1)');
cyan = makeGlow('rgba(150,235,255,1)');

function buildOverlays() {
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
  let g = vignette.getContext('2d');
  const vr = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.8);
  vr.addColorStop(0, 'rgba(8,10,40,0)'); vr.addColorStop(1, 'rgba(6,8,30,0.55)');
  g.fillStyle = vr; g.fillRect(0, 0, W, H);
  // aurora ribbons pre-rendered once per resize
  const aw = Math.ceil(W * 1.4), ah = Math.ceil(H * 0.5);
  aurora = document.createElement('canvas'); aurora.width = aw; aurora.height = ah;
  g = aurora.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  const bands = [[0.15, 0.25, 'rgba(90,255,190,'], [0.45, 0.15, 'rgba(140,120,255,'], [0.7, 0.3, 'rgba(80,220,255,']];
  for (const [bx, by, col] of bands) {
    for (let i = 0; i < 26; i++) {
      const x = (bx + i * 0.012) * aw, y = (by + Math.sin(i * 0.5) * 0.08) * ah;
      const lg = g.createLinearGradient(0, y, 0, y + ah * 0.55);
      lg.addColorStop(0, col + '0)'); lg.addColorStop(0.25, col + '0.10)'); lg.addColorStop(1, col + '0)');
      g.fillStyle = lg; g.fillRect(x, y, aw * 0.014, ah * 0.55);
    }
  }
}
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  portrait = H > W;
  F = portrait ? Math.min(H * 0.78, W * 1.75) : Math.min(H * 1.12, W * 0.8);
  HY = H * (portrait ? 0.5 : 0.52);
  CX = W / 2;
  buildOverlays();
  initSnow();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 150));

function proj(x, y, z) { const k = F / z; return [CX + (x - cam.x) * k, HY - (y - EYE - cam.y) * k, k]; }
function xEdge(z, marginPx) { return (W / 2 + marginPx) * z / F; }

// ======================= game state =======================
const G = {
  mode: 'menu', paused: false, level: 1, time: ROUND_TIME,
  score: 0, coins: 0, coinsEarned: 0, balls: 20, golden: 0,
  throws: 0, hits: 0, curveHits: 0, streak: 0, maxStreak: 0,
  mult: 1, multTimer: 0, emergencyUsed: false,
  wind: 0, windTarget: 0, windTimer: 0, spawnTimer: 0, dropTimer: 4, elapsed: 0, submitted: false,
};
const targets = [], balls = [], particles = [];
let globalT = 0;

// ======================= targets =======================
const TYPES = {
  elf:      { img: 'elf',             h: 1.35, z: 8.5, y: 0,   speed: 3.0, points: 100, label: 'Elf' },
  reindeer: { img: 'reindeer',        h: 2.05, z: 13,  y: 0,   speed: 4.2, points: 200, label: 'Reindeer' },
  santa:    { img: 'santa-sleigh',    h: 2.9,  z: 24,  y: 5.6, speed: 5.2, points: 400, label: 'Santa' },
  gift:     { img: 'gift-parachute',  h: 1.5,  points: 150, label: 'Gift', falling: true },
  candy:    { img: 'candy-cane-pack', h: 1.05, points: 50,  label: 'Candy Canes', falling: true },
  star:     { img: 'golden-star',     h: 0.95, points: 75,  label: 'Golden Star', falling: true },
};
function levelCfg() { return LEVELS[G.level - 1]; }
function aspect(t) { const im = IMG[TYPES[t.type].img]; return im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : 1; }

function spawnTarget(type, dir, x) {
  const T = TYPES[type];
  dir = dir || (Math.random() < (G.level >= 2 ? 0.35 : 0.15) ? -1 : 1);
  const t = { type, dir, z: T.z + (type === 'elf' ? rand(-0.6, 0.6) : 0), y: T.y, baseY: T.y, h: T.h,
    speed: T.speed * (G.mode === 'play' ? levelCfg().speed : 0.8) * rand(0.9, 1.1), alive: true, dead: 0,
    phase: Math.random() * 6.28, flash: 0, rot: 0, sx: 1, sy: 1, x: 0 };
  const w = T.h * aspect(t);
  t.x = x !== undefined ? x : -dir * (xEdge(t.z, 0) + w * 0.7 + Math.abs(cam.x));
  targets.push(t);
  return t;
}
function spawnDrop() {
  const r = Math.random();
  const type = r < 0.5 ? 'gift' : r < 0.8 ? 'candy' : 'star';
  const T = TYPES[type];
  const z = rand(10, 15);
  const t = { type, falling: true, z, h: T.h, alive: true, dead: 0, phase: Math.random() * 6.28, flash: 0, rot: 0, sx: 1, sy: 1,
    x: cam.x + rand(-0.7, 0.7) * xEdge(z, -60), y: EYE + (HY + 80) * z / F, vy: -rand(1.0, 1.4) * (0.9 + G.level * 0.05), vx: rand(-0.3, 0.3), dir: 1 };
  targets.push(t);
}
function clearTargets() { targets.length = 0; balls.length = 0; }

// ======================= particles =======================
function burst(sx, sy, n, color, speed, size, kind = 'puff') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * rand(0.3, 1);
    particles.push({ x: sx, y: sy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.35, life: 0, max: rand(0.45, 0.9),
      size: size * rand(0.5, 1.2), color, kind, g: kind === 'spark' ? 120 : 420 });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt; if (p.life >= p.max) { particles.splice(i, 1); continue; }
    p.vy += p.g * dt; p.vx *= 1 - dt * 2.2; p.vy *= 1 - dt * 1.2;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function drawParticles() {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const k = 1 - p.life / p.max;
    const spr = p.color === 'gold' ? gold : p.color === 'cyan' ? cyan : p.color === 'warm' ? warm : soft;
    const s = p.size * (p.kind === 'spark' ? 1 : 0.6 + k * 0.6);
    ctx.globalAlpha = k * (p.kind === 'spark' ? 0.9 : 0.8);
    ctx.drawImage(spr, p.x - s, p.y - s, s * 2, s * 2);
  }
  ctx.restore();
}

// ======================= ambient snow =======================
const snow = [[], [], []];
function initSnow() {
  const area = W * H / 9000;
  const counts = [Math.round(area * 1.4), Math.round(area * 0.7), Math.round(area * 0.18)];
  for (let l = 0; l < 3; l++) {
    snow[l] = [];
    for (let i = 0; i < counts[l]; i++) snow[l].push({ x: Math.random(), y: Math.random(), ph: Math.random() * 6.28, s: rand(0.7, 1.3) });
  }
}
const SNOW_L = [{ size: 1.4, sp: 0.035, par: 6, a: 0.55 }, { size: 2.6, sp: 0.07, par: 16, a: 0.75 }, { size: 9, sp: 0.16, par: 40, a: 0.35 }];
function drawSnow(l, dt) {
  const L = SNOW_L[l];
  ctx.save();
  if (l === 2) ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#fff';
  for (const f of snow[l]) {
    f.y += L.sp * f.s * dt; f.x += (Math.sin(globalT * 0.7 + f.ph) * 0.004 + G.wind * 0.0025 * (l + 1)) * dt * 6;
    if (f.y > 1.05) { f.y = -0.05; f.x = Math.random(); }
    if (f.x > 1.05) f.x -= 1.1; else if (f.x < -0.05) f.x += 1.1;
    const x = f.x * W - cam.x * L.par, y = f.y * H;
    const s = L.size * f.s;
    if (l === 2) { ctx.globalAlpha = L.a; ctx.drawImage(soft, x - s, y - s, s * 2, s * 2); }
    else { ctx.globalAlpha = L.a; ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.fill(); }
  }
  ctx.restore();
}

// ======================= background layers =======================
const bokeh = Array.from({ length: 14 }, (_, i) => ({ u: (i + 0.5) / 14, v: rand(0.03, 0.16), r: rand(10, 24), ph: Math.random() * 6.28 }));
function drawBackground() {
  ctx.fillStyle = '#0b1033'; ctx.fillRect(0, 0, W, H);
  const im = IMG['bg-village'];
  if (im && im.naturalWidth) {
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * 1.08;
    const iw = im.naturalWidth * s, ih = im.naturalHeight * s;
    let oy = HY - BG_HORIZON * ih; oy = clamp(oy, H - ih, 0);
    let ox = (W - iw) / 2 - cam.x * 22; ox = clamp(ox, W - iw, 0);
    ctx.drawImage(im, ox, oy + cam.y * 10, iw, ih);
  }
  // animated aurora shimmer
  if (aurora) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55 + Math.sin(globalT * 0.6) * 0.25;
    ctx.drawImage(aurora, -W * 0.2 + Math.sin(globalT * 0.12) * W * 0.05 - cam.x * 10, 0);
    ctx.restore();
  }
  drawSnow(0, dtFrame);
  // warm string-light bokeh swaying in the foreground air
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of bokeh) {
    const x = b.u * W + Math.sin(globalT * 0.8 + b.ph) * 6 - cam.x * 50;
    const y = b.v * H + Math.cos(globalT * 0.6 + b.ph) * 3 + Math.sin(b.u * Math.PI) * H * 0.05;
    ctx.globalAlpha = 0.12 + 0.1 * Math.sin(globalT * 2.2 + b.ph * 3);
    ctx.drawImage(warm, x - b.r, y - b.r, b.r * 2, b.r * 2);
  }
  ctx.restore();
}

// ======================= target rendering =======================
function animTarget(t, dt) {
  const tt = globalT + t.phase;
  if (t.falling) { t.rot = Math.sin(tt * 2.1) * 0.22; return; }
  if (t.type === 'elf') { t.bob = Math.abs(Math.sin(tt * 11)) * 0.14; t.rot = Math.sin(tt * 11) * 0.06; t.sx = 1; t.sy = 1 + Math.sin(tt * 22) * 0.02; }
  else if (t.type === 'reindeer') { const g = Math.sin(tt * 7); t.bob = Math.max(0, g) * 0.42; t.rot = -g * 0.08; t.sy = 1 + Math.cos(tt * 14) * 0.05; t.sx = 1 - Math.cos(tt * 14) * 0.03; }
  else { t.bob = Math.sin(tt * 1.6) * 0.18; t.rot = Math.sin(tt * 1.3) * 0.04; t.sx = 1; t.sy = 1;
    if (t.alive && Math.random() < dt * 40) { // golden stardust trail
      const [sx, sy, k] = proj(t.x - t.dir * t.h * 0.9, t.y + t.h * 0.25, t.z);
      particles.push({ x: sx + rand(-6, 6), y: sy + rand(-6, 6), vx: -t.dir * rand(5, 25), vy: rand(-8, 12), life: 0, max: rand(0.6, 1.3), size: rand(3, 7), color: Math.random() < 0.7 ? 'gold' : 'warm', kind: 'spark', g: 18 });
    } }
}
function drawTarget(t) {
  const im = IMG[TYPES[t.type].img];
  if (!im || !im.naturalWidth) return;
  const a = im.naturalWidth / im.naturalHeight;
  const yy = t.y + (t.bob || 0);
  const [sx, sy, k] = proj(t.x, yy, t.z);
  const hp = t.h * k, wp = hp * a;
  let alpha = 1, sc = 1;
  if (!t.alive) { alpha = Math.max(0, 1 - t.dead / 0.75); sc = 1 + t.dead * 0.4; }
  // grounded shadow
  if (!t.falling && t.type !== 'santa') {
    const [gx, gy] = proj(t.x, 0, t.z);
    const lift = clamp(1 - (t.bob || 0) / 1.2, 0.4, 1);
    ctx.save(); ctx.globalAlpha = 0.38 * alpha * lift;
    ctx.fillStyle = '#0b1640';
    ctx.beginPath(); ctx.ellipse(gx, gy, wp * 0.36 * lift, wp * 0.07 * lift + 2, 0, 0, 6.283); ctx.fill(); ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  if (t.falling) {
    ctx.translate(sx, sy - hp * 0.5); ctx.rotate(t.rot + (t.spinOut || 0)); ctx.scale(sc, sc);
    ctx.drawImage(im, -wp / 2, 0, wp, hp);
    if (t.type === 'star') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(globalT * 5); ctx.drawImage(gold, -wp, hp * 0.5 - wp, wp * 2, wp * 2); }
  } else {
    ctx.translate(sx, sy); ctx.rotate(t.rot + (t.spinOut || 0));
    ctx.scale((t.dir < 0 ? -1 : 1) * t.sx * sc, t.sy * sc);
    ctx.drawImage(im, -wp / 2, -hp, wp, hp);
  }
  if (t.flash > 0) { // white hit flash
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = t.flash * alpha;
    if (t.falling) ctx.drawImage(im, -wp / 2, 0, wp, hp); else ctx.drawImage(im, -wp / 2, -hp, wp, hp);
  }
  ctx.restore();
  t._box = t.falling ? [sx - wp / 2, sy - hp, sx + wp / 2, sy] : [sx - wp * 0.4, sy - hp, sx + wp * 0.4, sy];
}

// ======================= foreground prankster =======================
const ELF_Z = 2.8, ELF_PEEK = 1.55;
const prank = { next: 0, age: -1, side: 1, bonk: -1, riseAtBonk: 0, laughed: false };
const easePop = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function resetPrank() {
  Object.assign(prank, { next: rand(11, 15), age: -1, side: Math.random() < 0.5 ? -1 : 1, bonk: -1, laughed: false });
}
function prankRise() {
  if (prank.age < 0) return 0;
  if (prank.bonk >= 0) return prank.riseAtBonk * (1 - easePop(prank.bonk / 0.24));
  return easePop(prank.age / 0.34) * easePop((ELF_PEEK - prank.age) / 0.31);
}
function updatePrank(dt) {
  if (prank.age < 0) {
    if (G.elapsed < prank.next || G.time < 4) return;
    prank.age = 0; prank.bonk = -1; prank.laughed = false; prank.side *= -1;
  }
  prank.age += dt;
  if (prank.bonk >= 0) prank.bonk += dt;
  if (prank.age >= ELF_PEEK || prank.bonk >= 0.24) {
    prank.age = -1; prank.next = G.elapsed + rand(16, 22);
  } else if (prank.bonk < 0 && !prank.laughed && prank.age >= 0.34) {
    prank.laughed = true;
    sfx.elfLaugh();
  }
}
function prankPose() {
  const rise = prankRise();
  if (rise <= 0) return null;
  const size = Math.min(W * 0.52, H * 0.43, 320);
  const height = portrait ? Math.min(size * 1.6, H * 0.40, 330) : size;
  const x = clamp(CX + F * 0.38 / ELF_Z + prank.side * W * 0.11, W * 0.24, W * 0.81);
  return { x, y: H + 3 - height * rise + 3 * Math.sin(prank.age * 34) * rise, size, height };
}
function inPrankSilhouette(x, y, pose) {
  if (!pose || y < 0 || y >= H) return false;
  const u = (x - pose.x) / pose.size, v = (y - pose.y) / pose.height;
  return (u / 0.245) ** 2 + ((v - 0.48) / 0.205) ** 2 <= 1 || // face
    (u / 0.285) ** 2 + ((v - 0.82) / 0.25) ** 2 <= 1 || // coat
    (v >= 0.18 && v < 0.39 && Math.abs(u) < 0.12 + (v - 0.18) * 0.52); // hat
}
function tryPrankBlock(b) {
  if (prank.bonk >= 0 || !(b.prev.z < ELF_Z && b.p.z >= ELF_Z)) return false;
  const pose = prankPose();
  if (!pose) return false;
  const f = (ELF_Z - b.prev.z) / (b.p.z - b.prev.z);
  const [x, y] = proj(lerp(b.prev.x, b.p.x, f), lerp(b.prev.y, b.p.y, f), ELF_Z);
  if (!inPrankSilhouette(x, y, pose)) return false;
  prank.riseAtBonk = prankRise(); prank.bonk = 0;
  burst(x, y, 18, 'white', 320, 11);
  popup(x, y - 30, 'BLOCKED!', 'Sneaky elf');
  sfx.splat(false);
  return true;
}
function drawPrank(pose) {
  const { x, y, size, height } = pose;
  const hit = prank.bonk >= 0;
  ctx.save(); ctx.translate(x - size * 0.5, y); ctx.scale(size / 180, height / 180);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#202945';
  const shape = (path, color) => { const p = new Path2D(path); ctx.fillStyle = color; ctx.fill(p); ctx.stroke(p); };
  const oval = (x, y, rx, ry, color, rim = true) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283);
    ctx.fillStyle = color; ctx.fill(); if (rim) ctx.stroke();
  };
  // Scarf and coat. Match the village palette without reusing a target sprite.
  shape('M 36 180 Q 36 127 68 113 L 112 113 Q 145 124 144 180 Z', '#196858');
  shape('M 57 123 Q 89 140 122 122 L 117 141 Q 94 151 66 140 Z M 114 139 L 138 159 L 124 170 L 105 143 Z', '#c34760');
  oval(45, 151, 11, 13, '#f2d782'); oval(133, 147, 11, 13, '#f2d782');
  shape('M 53 77 Q 38 70 29 66 Q 32 94 52 95 Z M 126 77 Q 142 70 152 66 Q 149 94 126 95 Z', '#e7a98c');
  oval(90, 86, 43, 36, '#ffd0a5');
  shape('M 47 70 Q 56 38 69 35 Q 94 30 134 12 Q 128 43 112 58 Q 121 59 132 68 Z', '#bc3956');
  oval(134, 14, 10, 10, '#fff5db');
  shape('M 47 67 Q 85 53 131 64 L 135 79 Q 92 69 47 82 Z', '#fff4dd');
  oval(66, 99, 8, 4, '#ee8b83', false); oval(114, 99, 8, 4, '#ee8b83', false);
  if (hit) { oval(75, 86, 5, 7, '#242c43', false); oval(105, 86, 5, 7, '#242c43', false); oval(91, 105, 8, 9, '#4f2f45'); }
  else {
    ctx.beginPath(); ctx.moveTo(65, 88); ctx.quadraticCurveTo(73, 78, 81, 87);
    ctx.moveTo(99, 86); ctx.quadraticCurveTo(107, 76, 115, 84); ctx.stroke();
    shape('M 75 100 Q 94 107 108 96 Q 107 118 92 118 Q 80 118 75 100 Z', '#563049');
    shape('M 79 102 Q 92 106 104 100 L 102 105 Q 91 110 81 106 Z', '#fff6dc');
  }
  ctx.restore();
}

// ======================= snowball physics =======================
const CURVE_K = 15;
function aimWorld(ax, ay) {
  // depth under crosshair: a target there, else the snow ground, else the sky lane
  let D = null;
  for (const t of targets) {
    if (!t.alive || !t._box) continue;
    const b = t._box;
    if (ax >= b[0] && ax <= b[2] && ay >= b[1] && ay <= b[3] && (D === null || t.z < D)) D = t.z;
  }
  if (D === null) {
    if (ay > HY + 4) D = clamp((EYE + cam.y - 0.5) * F / (ay - HY), 6, 30);
    else D = 24;
  }
  return { x: cam.x + (ax - CX) * D / F, y: EYE + cam.y - (ay - HY) * D / F, z: D };
}
function launchParams(power, spinv) {
  const P0 = { x: cam.x + 0.55, y: EYE - 0.55, z: 0.7 };
  const P = aimWorld(aim.sx, aim.sy);
  const s = 15 + 17 * power;
  const dist = Math.hypot(P.x - P0.x, P.y - P0.y, P.z - P0.z);
  const T = dist / s;
  const ac = spinv * CURVE_K;
  const v = { x: (P.x - P0.x) / T - 0.5 * ac * T, y: (P.y - P0.y) / T + 0.5 * GRAV * T, z: (P.z - P0.z) / T };
  return { P0, v, ac, T };
}
function stepPhys(p, v, ac, dt) {
  v.x += (ac + G.wind * 0.55) * dt; v.y -= GRAV * dt;
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
}
function launchBall(power, spinv, golden) {
  const { P0, v, ac } = launchParams(power, spinv);
  balls.push({ p: { ...P0 }, prev: { ...P0 }, v, ac, spin: spinv, golden, life: 0, trail: [] });
  sfx.throw(power, spinv);
  handKick = 1;
}
let previewOn = false;
function drawPreview(power, spinv, golden) {
  const { P0, v, ac, T } = launchParams(power, spinv);
  const p = { ...P0 }, vv = { ...v };
  const steps = 90, dt = (T * 1.02) / steps;
  const col = golden ? '#ffd76a' : Math.abs(spinv) > 0.25 ? '#a8fff0' : '#ffffff';
  const glow = golden ? gold : cyan;
  let lx = null, ly = null;
  ctx.save();
  for (let i = 0; i <= steps; i++) {
    const [sx, sy, k] = proj(p.x, p.y, p.z);
    if (p.z > 1.6 && sx > -20 && sx < W + 20 && sy > -20 && sy < H + 20 && (lx === null || Math.hypot(sx - lx, sy - ly) > 16)) {
      const r = clamp(0.07 * k, 2, 5.5), f = i / steps;
      ctx.globalAlpha = 0.35 + 0.55 * (1 - f * 0.6);
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow, sx - r * 3, sy - r * 3, r * 6, r * 6);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
      lx = sx; ly = sy;
    }
    stepPhys(p, vv, ac, dt);
  }
  ctx.restore();
}
function drawBall(b) {
  // motion ribbon trail
  const pts = b.trail.map((q) => proj(q.x, q.y, q.z));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  const col = b.golden ? '255,210,80' : Math.abs(b.spin) > 0.25 ? '140,255,235' : '170,225,255';
  for (let i = 1; i < pts.length; i++) {
    const f = i / pts.length;
    ctx.strokeStyle = 'rgba(' + col + ',' + (f * 0.55) + ')';
    ctx.lineWidth = Math.max(1, 0.13 * pts[i][2] * f * 1.6);
    ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  ctx.restore();
  const [gx, gy, gk] = proj(b.p.x, 0, b.p.z);
  if (b.p.z > 1.5) { ctx.save(); ctx.globalAlpha = clamp(0.35 - b.p.y * 0.05, 0.08, 0.35); ctx.fillStyle = '#0b1640';
    ctx.beginPath(); ctx.ellipse(gx, gy, 0.16 * gk, 0.05 * gk, 0, 0, 6.283); ctx.fill(); ctx.restore(); }
  const [sx, sy, k] = proj(b.p.x, b.p.y, b.p.z);
  const r = Math.max(2.5, 0.13 * k);
  const gr = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  if (b.golden) { gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.6, '#ffcf3f'); gr.addColorStop(1, '#a8740c'); }
  else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.65, '#e6f0ff'); gr.addColorStop(1, '#9db6dd'); }
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5;
  ctx.drawImage(b.golden ? gold : cyan, sx - r * 2.2, sy - r * 2.2, r * 4.4, r * 4.4); ctx.restore();
}

// ======================= first-person mitten =======================
let handKick = 0;
function drawMitten(pw) {
  const im = IMG['mitten-snowball'];
  if (!im || !im.naturalWidth) return;
  const size = portrait ? Math.min(W * 0.5, H * 0.26) : Math.min(W * 0.3, H * 0.48);
  const a = im.naturalWidth / im.naturalHeight;
  const bob = Math.sin(globalT * 1.7) * size * 0.012;
  const pull = charging ? pw : 0;
  const lift = portrait ? 118 + size * 0.06 : 0;
  const cx = W - size * (portrait ? 0.3 : 0.36) + pull * size * 0.1 - handKick * size * 0.12;
  const cy = H - size * 0.3 - lift + pull * size * 0.16 - handKick * size * 0.22 + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.06 + effectiveSpin() * 0.32 - handKick * 0.3 + pull * 0.08);
  const sc = 1 - pull * 0.06 + handKick * 0.05;
  ctx.scale(sc, sc);
  const has = G.balls > 0 || G.golden > 0;
  ctx.globalAlpha = has ? 1 : 0.7;
  ctx.drawImage(im, -size * a * 0.5, -size * 0.5, size * a, size);
  if (G.golden > 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.2 * Math.sin(globalT * 6);
    const bx = -size * a * 0.5 + size * a * 0.2, by = -size * 0.5 + size * 0.14;
    ctx.drawImage(gold, bx - size * 0.2, by - size * 0.2, size * 0.4, size * 0.4);
  }
  ctx.restore();
}

// ======================= input =======================
const aim = { sx: 0, sy: 0 };
let charging = false, chargeT = 0, chargePtr = null;
let spin = 0, btnSpin = 0, dragStartX = 0, lastX = 0, lastMoveT = 0, flickVX = 0, pointerIsTouch = false;
function setAimFromEvent(e) {
  aim.sx = e.clientX;
  aim.sy = e.clientY - (e.pointerType === 'touch' ? 56 : 0);
}
function effectiveSpin() { return clamp(spin + btnSpin, -1, 1); }
function powerNow() { return clamp(0.35 + chargeT / 0.9 * 0.65, 0.35, 1); }

canvas.addEventListener('pointerdown', (e) => {
  if (G.mode === 'tree') { treeClick(e.clientX, e.clientY); return; }
  if (G.mode !== 'play' || G.paused || anyModalOpen()) return;
  unlockAudio();
  pointerIsTouch = e.pointerType === 'touch';
  setAimFromEvent(e);
  if (G.balls <= 0 && G.golden <= 0) { openShop(true); sfx.empty(); return; }
  charging = true; chargeT = 0; chargePtr = e.pointerId;
  spin = 0; dragStartX = e.clientX; lastX = e.clientX; lastMoveT = performance.now(); flickVX = 0;
  canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (G.mode !== 'play') return;
  if (e.pointerType !== 'touch' || !charging) setAimFromEvent(e);
  if (charging && e.pointerId === chargePtr) {
    const now = performance.now();
    const dx = e.clientX - lastX, dtm = Math.max(1, now - lastMoveT);
    flickVX = flickVX * 0.6 + (dx / dtm) * 0.4;
    lastX = e.clientX; lastMoveT = now;
    const range = pointerIsTouch ? W * 0.22 : W * 0.16;
    spin = clamp((e.clientX - dragStartX) / range, -1, 1);
    if (pointerIsTouch && Math.abs(flickVX) > 0.6) spin = clamp(spin + Math.sign(flickVX) * 0.15, -1, 1);
  }
});
function releaseThrow(e) {
  if (!charging || (e && e.pointerId !== chargePtr)) return;
  charging = false; chargePtr = null;
  if (G.mode !== 'play' || G.paused) return;
  throwBall(powerNow());
}
canvas.addEventListener('pointerup', releaseThrow);
canvas.addEventListener('pointercancel', () => { charging = false; });
window.addEventListener('pointerup', releaseThrow);

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && G.mode === 'play') togglePause();
  if (G.mode === 'play' && !G.paused && !anyModalOpen()) {
    if (e.code === 'KeyQ') btnSpin = clamp(btnSpin - 0.25, -1, 1);
    if (e.code === 'KeyE') btnSpin = clamp(btnSpin + 0.25, -1, 1);
    if (e.code === 'Space' && !charging) {
      e.preventDefault();
      if (G.balls <= 0 && G.golden <= 0) { openShop(true); return; }
      unlockAudio(); charging = true; chargeT = 0; chargePtr = 'kb'; spin = 0;
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space' && charging && chargePtr === 'kb') { charging = false; chargePtr = null; throwBall(powerNow()); }
});
function bindCurveBtn(id, sgn) {
  const b = $(id); let iv = null;
  const start = (e) => { e.preventDefault(); e.stopPropagation(); btnSpin = clamp(btnSpin + sgn * 0.34, -1, 1);
    iv = setInterval(() => { btnSpin = clamp(btnSpin + sgn * 0.12, -1, 1); }, 120); };
  const stop = () => { clearInterval(iv); iv = null; };
  b.addEventListener('pointerdown', start);
  b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
}
bindCurveBtn('curveL', -1); bindCurveBtn('curveR', 1);

function throwBall(power) {
  const golden = G.golden > 0;
  if (golden) G.golden--; else if (G.balls > 0) G.balls--; else return;
  G.throws++;
  launchBall(power, effectiveSpin(), golden);
  btnSpin = 0; spin = 0;
  updateHUD();
  if (G.balls <= 0 && G.golden <= 0) setTimeout(() => { if (G.mode === 'play' && !anyModalOpen() && balls.length === 0) openShop(true); }, 900);
}

// ======================= hits & scoring =======================
function popup(sx, sy, text, sub, cls = '') {
  const el = document.createElement('div');
  el.className = 'popup ' + cls;
  el.innerHTML = text + (sub ? '<small>' + sub + '</small>' : '');
  el.style.left = clamp(sx, 90, W - 90) + 'px';
  el.style.top = clamp(sy, 120, H - 60) + 'px';
  $('popups').appendChild(el);
  setTimeout(() => el.remove(), 1150);
}
let bannerTimer = null;
function banner(text) {
  const b = $('banner'); b.textContent = text; b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.add('hidden'), 1650);
}
function onHit(t, b, hx, hy) {
  const type = t.type, info = TYPES[type];
  t.alive = false; t.dead = 0; t.flash = 1;
  t.kvx = b.v.x * 0.05 + (t.dir || 1) * 0.5; t.kvy = 2.2; t.spinDir = b.spin >= 0 ? 1 : -1;
  G.hits++; G.streak++; G.maxStreak = Math.max(G.maxStreak, G.streak);
  const curved = Math.abs(b.spin) > 0.3;
  let pts = info.points, coins = 0; const sub = [];
  if (type === 'gift') { coins += 40; sub.push('+40 🪙'); sfx.gift(); }
  else if (type === 'candy') { G.balls += 6; sub.push('+6 ❄ snowballs'); sfx.gift(); }
  else if (type === 'star') { G.mult = 2; G.multTimer = 10; sub.push('2x SCORE for 10s!'); sfx.powerup(); banner('★ GOLDEN STAR · 2X SCORE ★'); }
  else { coins += type === 'elf' ? 10 : type === 'reindeer' ? 18 : 30; sfx.jingle(Math.min(4, G.streak - 1)); }
  pts = pts * G.mult * (b.golden ? 2 : 1);
  if (curved) { pts = Math.round(pts * 1.5); coins += 8; G.curveHits++; }
  if (G.streak >= 3) pts += Math.min(5, Math.floor(G.streak / 3)) * 10;
  G.score += pts; G.coins += coins; G.coinsEarned += coins;
  const [sx, sy] = proj(hx, hy, t.z);
  const head = curved ? 'CURVEBALL! +' + pts : t.falling ? (type === 'gift' ? 'GIFT CAPTURED! +' : type === 'star' ? 'STAR CAUGHT! +' : 'CANDY CANES! +') + pts : (b.golden ? '★ +' : '+') + pts;
  popup(sx, sy - 30, head, (t.falling ? '' : info.label + ' ') + sub.join(' · ') + (G.streak >= 3 ? ' · Streak x' + G.streak : ''), curved ? 'curve' : (b.golden || type === 'star' ? 'gold' : ''));
  burst(sx, sy, curved ? 34 : 24, 'white', curved ? 520 : 400, curved ? 16 : 13);
  if (curved) burst(sx, sy, 16, 'cyan', 460, 10, 'spark');
  if (b.golden || type === 'star') burst(sx, sy, 18, 'gold', 420, 9, 'spark');
  if (type === 'gift') burst(sx, sy, 14, 'warm', 380, 9, 'spark');
  sfx.splat(curved);
  cam.shake = curved ? 0.22 : 0.12;
  updateHUD();
  checkGoalReached();
}

let goalAnnounced = false;
function checkGoalReached() {
  if (!goalAnnounced && G.score >= levelCfg().goal) {
    goalAnnounced = true;
    banner(G.level < 6 ? '🎄 GOAL REACHED! NEXT BRANCH UNLOCKED' : '⭐ SUMMIT GOAL REACHED!');
    sfx.levelup();
  }
}

// ======================= round flow =======================
function startRound(level) {
  unlockAudio();
  G.level = clamp(level, 1, profile.unlockedLevel);
  Object.assign(G, { mode: 'play', paused: false, time: ROUND_TIME, score: 0, coinsEarned: 0, balls: 20, golden: 0,
    throws: 0, hits: 0, curveHits: 0, streak: 0, maxStreak: 0, mult: 1, multTimer: 0, emergencyUsed: false,
    wind: 0, windTarget: 0, windTimer: 3, spawnTimer: 0.6, dropTimer: 4.5, elapsed: 0, submitted: false });
  goalAnnounced = false;
  clearTargets();
  resetPrank();
  // opening wave
  spawnTarget('elf', 1, -3.2);
  spawnTarget('reindeer', -1, 4.5);
  show('menu', false); show('treeView', false); hideAllModals();
  $('hud').classList.remove('hidden');
  document.body.classList.remove('ui-cursor');
  $('hudLevel').textContent = 'L' + G.level + ' · ' + levelCfg().name;
  $('hudName').textContent = profile.name || 'Player';
  $('hudIcon').innerHTML = iconSVG(profile.icon);
  hint(isTouch ? 'Hold to charge · swipe sideways to curve · let go to throw' : 'Hold click to charge · drag sideways or Q/E for curve · release to throw', 5000);
  banner('LEVEL ' + G.level + ' · ' + levelCfg().name.toUpperCase());
  updateHUD();
}

let hintTimer = null;
function hint(text, ms) {
  const h = $('hint'); h.textContent = text; h.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('show'), ms);
}

function endRound() {
  G.mode = 'end';
  charging = false; previewOn = false;
  const cfg = levelCfg();
  const passed = G.score >= cfg.goal;
  let unlockedNew = false;
  if (passed && G.level === profile.unlockedLevel && profile.unlockedLevel < 6) { profile.unlockedLevel++; unlockedNew = true; }
  profile.best[G.level] = Math.max(profile.best[G.level] || 0, G.score);
  profile.coins = G.coins;
  saveProfile();
  sfx.bell();

  $('endEyebrow').textContent = 'LEVEL ' + G.level + ' · ' + cfg.name.toUpperCase();
  $('endTitle').textContent = passed ? (G.level === 6 ? '⭐ North Pole Summit cleared!' : '🎄 Branch cleared!') : "Time's up!";
  $('endScore').textContent = G.score.toLocaleString();
  $('endHits').textContent = G.hits;
  $('endCurves').textContent = G.curveHits;
  $('endAcc').textContent = (G.throws ? Math.round(G.hits / G.throws * 100) : 0) + '%';
  $('endStreak').textContent = G.maxStreak;
  $('endCoins').textContent = G.coinsEarned;
  const ep = $('endProgress');
  if (passed) {
    ep.className = 'end-progress win';
    ep.innerHTML = unlockedNew
      ? '🎉 You climbed to <b>Level ' + profile.unlockedLevel + ' · ' + LEVELS[profile.unlockedLevel - 1].name + '</b>! Badge earned: <b>' + BADGES[G.level].name + '</b>'
      : '✅ Goal ' + cfg.goal.toLocaleString() + ' reached! Badge: <b>' + BADGES[G.level].name + '</b>' + (G.level === 6 && profile.unlockedLevel >= 6 ? ' · Summit star shines!' : '');
  } else {
    ep.className = 'end-progress';
    ep.innerHTML = 'Goal: <b>' + cfg.goal.toLocaleString() + '</b> · You need <b>' + (cfg.goal - G.score).toLocaleString() + '</b> more to climb higher.';
  }
  const next = $('btnNext');
  next.classList.toggle('hidden', !(passed && G.level < 6));
  next.textContent = 'Next: Level ' + (G.level + 1) + ' ▶';
  $('endName').value = profile.name || '';
  $('submitMsg').textContent = '';
  $('btnSubmit').disabled = false;
  show('endModal', true);
  document.body.classList.add('ui-cursor');
}

function togglePause() {
  if (G.mode !== 'play') return;
  if (!$('shopModal').classList.contains('hidden') || !$('boardModal').classList.contains('hidden')) return;
  G.paused = !G.paused;
  show('pauseModal', G.paused);
  charging = false; previewOn = false;
  document.body.classList.toggle('ui-cursor', G.paused);
}

// ======================= HUD =======================
function updateHUD() {
  $('hudScore').textContent = G.score.toLocaleString();
  const goal = levelCfg().goal;
  $('hudGoal').textContent = G.score >= goal ? 'Goal reached ✓' : 'Goal ' + goal.toLocaleString();
  $('goalFill').style.width = Math.min(100, G.score / goal * 100) + '%';
  const t = Math.max(0, Math.ceil(G.time));
  $('hudTimer').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  $('hudTimer').classList.toggle('low', t <= 10);
  $('hudBalls').textContent = G.balls;
  $('hudBalls').classList.toggle('low', G.balls <= 3);
  $('hudCoins').textContent = G.coins;
  $('hudGolden').classList.toggle('hidden', G.golden <= 0);
  $('goldenCount').textContent = G.golden;
  const st = $('hudStreak');
  st.classList.toggle('hidden', G.streak < 2);
  st.textContent = 'Streak x' + G.streak;
  const w = G.wind;
  $('hudWind').textContent = Math.abs(w) < 0.3 ? 'Wind: calm' : 'Wind: ' + (w > 0 ? '→ ' : '← ') + Math.abs(w).toFixed(1);
  const buffs = $('buffs');
  buffs.innerHTML = (G.multTimer > 0 ? '<div class="buff">★ 2X SCORE ' + Math.ceil(G.multTimer) + 's</div>' : '');
  // spin meter
  const s = effectiveSpin();
  const f = $('spinFill');
  f.style.left = (s < 0 ? 50 + s * 50 : 50) + '%';
  f.style.width = Math.abs(s) * 50 + '%';
  f.style.background = s < 0 ? '#3aa0ff' : '#ffb347';
  f.style.mixBlendMode = 'normal';
  $('curveL').classList.toggle('active', btnSpin < -0.05);
  $('curveR').classList.toggle('active', btnSpin > 0.05);
}

// ======================= shop =======================
const SHOP = [
  { id: 'p10', title: '+10 Snowballs', desc: 'Quick refill', cost: 50, balls: 10 },
  { id: 'p25', title: '+25 Snowballs', desc: 'Big refill', cost: 100, balls: 25 },
  { id: 'mega', title: 'Mega Pack', desc: '+20 ❄ + 3 ★ Golden Curveballs (2x pts)', cost: 150, balls: 20, golden: 3 },
  { id: 'free', title: 'Family Emergency Pack', desc: '+10 ❄ · free once per round', cost: 0, balls: 10, free: true },
];
let shopFromZero = false;
function openShop(fromZero = false) {
  if (G.mode !== 'play') { toast('Start a round to use the shop'); return; }
  shopFromZero = fromZero;
  G.paused = true; charging = false; previewOn = false;
  renderShop();
  show('shopModal', true);
  document.body.classList.add('ui-cursor');
  if (fromZero) hint('Out of snowballs! Grab a refill.', 2500);
}
function renderShop() {
  $('shopCoins').textContent = G.coins;
  const items = $('shopItems'); items.innerHTML = '';
  for (const it of SHOP) {
    const b = document.createElement('button');
    b.className = 'shop-item';
    const disabled = it.free ? G.emergencyUsed : G.coins < it.cost;
    b.disabled = disabled;
    b.innerHTML = '<b>' + it.title + '</b><small>' + it.desc + '</small><span class="price' + (it.free ? ' free' : '') + '">' +
      (it.free ? (G.emergencyUsed ? 'USED' : 'FREE') : it.cost + ' 🪙') + '</span>';
    b.onclick = () => {
      if (it.free) { if (G.emergencyUsed) return; G.emergencyUsed = true; }
      else { if (G.coins < it.cost) { sfx.deny(); return; } G.coins -= it.cost; }
      G.balls += it.balls; if (it.golden) G.golden += it.golden;
      profile.coins = G.coins; saveProfile();
      sfx.buy(); renderShop(); updateHUD();
      toast(it.title + ' added!');
    };
    items.appendChild(b);
  }
  const si = $('shopIcons'); si.innerHTML = '';
  const locked = ICON_IDS.filter((id) => !iconUnlocked(id));
  if (!locked.length) si.innerHTML = '<small style="color:#c9d4ff">All icons unlocked! 🎉</small>';
  for (const id of locked) {
    const u = ICONS[id].unlock;
    const cost = u.coins || (u.level >= 6 ? 400 : u.level >= 4 ? 250 : 150);
    const b = document.createElement('button');
    b.className = 'shop-item';
    b.disabled = G.coins < cost;
    b.innerHTML = iconSVG(id) + '<b>' + ICONS[id].name + '</b><small>' + (u.level ? 'Or climb to Tree L' + u.level : 'Special icon') + '</small><span class="price">' + cost + ' 🪙</span>';
    b.onclick = () => {
      if (G.coins < cost) { sfx.deny(); return; }
      G.coins -= cost; profile.unlockedIcons.push(id); profile.coins = G.coins; saveProfile();
      sfx.powerup(); toast(ICONS[id].name + ' unlocked!'); renderShop(); renderIconGrid(); updateHUD();
    };
    si.appendChild(b);
  }
}
function closeShop() {
  show('shopModal', false);
  if (G.mode === 'play') { G.paused = false; document.body.classList.remove('ui-cursor'); }
}

// ======================= leaderboard / ticker =======================
let boardCache = { top: [], recent: [] };
async function fetchScores() {
  try {
    const r = await fetch('/api/scores', { cache: 'no-store' });
    if (r.ok) boardCache = await r.json();
  } catch (e) {}
  renderTicker();
  return boardCache;
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function renderBoard() {
  const ol = $('boardList');
  if (!boardCache.top.length) ol.innerHTML = '<li class="empty">No scores yet — be the first to broadcast!</li>';
  else ol.innerHTML = boardCache.top.map((s) =>
    '<li class="' + (profile.name && s.name.toLowerCase() === profile.name.toLowerCase() ? 'me' : '') + '"><span class="rk">' + s.rank + '</span>' +
    '<span class="pl"><span class="pico">' + iconSVG(s.icon) + '</span><span>' + esc(s.name) + '</span></span>' +
    '<span class="tl">🎄 L' + (s.treeLevel || 1) + '</span><span class="sc">' + s.score.toLocaleString() + '</span></li>').join('');
  const rl = $('recentList');
  rl.innerHTML = boardCache.recent.map((s) => '<li><span class="pico">' + iconSVG(s.icon) + '</span>' + esc(broadcastText(s)) + '</li>').join('') || '<li>No broadcasts yet.</li>';
}
function broadcastText(s) {
  return s.name + ' scored ' + s.score.toLocaleString() + ' pts' + (s.curveballs ? ' (' + s.curveballs + ' curveball' + (s.curveballs === 1 ? '' : 's') + '!)' : '') + ' · Tree L' + (s.treeLevel || 1);
}
let tickIdx = 0;
function renderTicker() {
  const list = boardCache.recent && boardCache.recent.length ? boardCache.recent : null;
  let text, icon;
  if (list) { const s = list[tickIdx % list.length]; text = '🎄 ' + broadcastText(s); icon = s.icon; tickIdx++; }
  else { text = '🎄 Welcome to Snowball Showdown! Post the first high score.'; icon = 'santa'; }
  show('ticker', Boolean(list));
  $('tickerText').textContent = list ? text : '';
  $('tickerIcon').innerHTML = list ? iconSVG(icon) : '';
  $('menuTicker').innerHTML = '<span class="pico" style="width:20px;height:20px;vertical-align:middle;display:inline-block">' + iconSVG(icon) + '</span> ' + esc(text);
}
setInterval(renderTicker, 4500);
setInterval(fetchScores, 20000);

async function submitScore() {
  const name = $('endName').value.trim().slice(0, 20);
  if (!name) { $('submitMsg').textContent = 'Please enter your name.'; return; }
  profile.name = name; saveProfile();
  $('btnSubmit').disabled = true;
  $('submitMsg').textContent = 'Broadcasting…';
  try {
    const r = await fetch('/api/scores', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, score: G.score, curveballs: G.curveHits, accuracy: G.throws ? Math.round(G.hits / G.throws * 100) : 0,
        maxStreak: G.maxStreak, icon: profile.icon, treeLevel: profile.unlockedLevel }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not submit');
    $('submitMsg').textContent = '📡 Broadcast! You are #' + j.rank + ' on the family board.';
    sfx.bell();
    G.submitted = true;
    fetchScores();
  } catch (e) {
    $('submitMsg').textContent = e.message || 'Network error, try again.';
    $('btnSubmit').disabled = false;
  }
}

// ======================= sharing =======================
async function shareSafeLink() {
  const url = location.origin + location.pathname;
  const text = 'Come play Snowball Showdown with our family! 🎄⛄' + (G.score ? ' I scored ' + G.score.toLocaleString() + ' pts.' : '');
  if (navigator.share && isTouch) {
    try { await navigator.share({ title: 'Snowball Showdown', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('🔗 SafeLink copied: ' + url); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('🔗 SafeLink copied!'); } catch (e2) { prompt('Copy this SafeLink:', url); }
    ta.remove();
  }
}
let toastTimer = null;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

// ======================= profile UI =======================
function renderIconGrid() {
  const grid = $('iconGrid'); grid.innerHTML = '';
  for (const id of ICON_IDS) {
    const ok = iconUnlocked(id);
    const b = document.createElement('button');
    b.className = 'ic' + (profile.icon === id ? ' sel' : '') + (ok ? '' : ' locked');
    b.title = ICONS[id].name;
    b.innerHTML = iconSVG(id) + (ok ? '' : '<span class="lock">' + lockText(id) + '</span>');
    b.onclick = () => {
      if (!ok) { toast(ICONS[id].name + ' unlocks at ' + lockText(id).replace('🔒 ', '') + ' (or buy it in the shop)'); sfx.deny(); return; }
      profile.icon = id; sfx.click(); renderIconGrid(); refreshProfileUI();
    };
    grid.appendChild(b);
  }
  const bl = $('badgeList');
  bl.innerHTML = LEVELS.map((l) => '<span class="badge' + (profile.unlockedLevel > l.n || (l.n === 6 && profile.best[6] >= LEVELS[5].goal) ? '' : ' locked') + '">🎖 ' + BADGES[l.n].name + '</span>').join('');
}
function refreshProfileUI() {
  $('menuIcon').innerHTML = iconSVG(profile.icon);
  $('menuName').textContent = profile.name || 'Set your name';
  const lv = profile.unlockedLevel;
  $('menuRank').textContent = 'Tree Level ' + lv + ' · ' + LEVELS[lv - 1].name + ' · 🪙 ' + profile.coins;
  profile.selectedLevel = Math.min(profile.selectedLevel || lv, lv);
  $('playLvl').textContent = profile.selectedLevel;
  $('hudIcon').innerHTML = iconSVG(profile.icon);
  saveProfile();
}
function openProfile() { $('profileName').value = profile.name || ''; renderIconGrid(); show('profileModal', true); }

// ======================= tree map =======================
function renderTreeList() {
  const wrap = $('treeLevels'); wrap.innerHTML = '';
  LEVELS.forEach((l) => {
    const open = l.n <= profile.unlockedLevel;
    const b = document.createElement('button');
    b.className = 'tlvl' + (open ? ' open' : ' locked') + (l.n === profile.selectedLevel ? ' sel' : '');
    const best = profile.best[l.n] ? 'Best ' + profile.best[l.n].toLocaleString() : 'No best yet';
    b.innerHTML = '<span class="num">' + (open ? l.n : '🔒') + '</span><span><b>' + l.name + '</b><small>' + (open ? 'Goal ' + l.goal.toLocaleString() + ' · ' + best : 'Locked') +
      (l.n > 1 ? ' · 🎖 ' + BADGES[l.n - 1].name : '') + '</small></span>';
    b.onclick = () => { if (!open) { toast('Reach the Level ' + (l.n - 1) + ' goal to climb here'); sfx.deny(); return; } profile.selectedLevel = l.n; sfx.click(); renderTreeList(); refreshProfileUI(); treeSetProgress(profile.unlockedLevel, l.n, profile.icon); };
    wrap.appendChild(b);
  });
  $('treePlayLvl').textContent = profile.selectedLevel;
}
function openTree() {
  G.mode = 'tree';
  show('menu', false); show('treeView', true); hideAllModals(); $('hud').classList.add('hidden');
  document.body.classList.add('ui-cursor');
  if (profile.selectedLevel > profile.unlockedLevel) profile.selectedLevel = profile.unlockedLevel;
  treeSetProgress(profile.unlockedLevel, profile.selectedLevel, profile.icon);
  renderTreeList();
}
function goMenu() {
  G.mode = 'menu'; G.paused = false;
  clearTargets();
  hideAllModals(); show('treeView', false); show('menu', true); $('hud').classList.add('hidden');
  document.body.classList.add('ui-cursor');
  refreshProfileUI();
}

// ======================= helpers =======================
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function hideAllModals() { ['profileModal', 'shopModal', 'boardModal', 'pauseModal', 'endModal'].forEach((m) => show(m, false)); }
function anyModalOpen() { return ['profileModal', 'shopModal', 'boardModal', 'pauseModal', 'endModal'].some((m) => !$(m).classList.contains('hidden')); }

// ======================= UI bindings =======================
$('btnPlay').onclick = () => startRound(profile.selectedLevel || 1);
$('btnTree').onclick = openTree;
$('treeBack').onclick = goMenu;
$('treePlay').onclick = () => startRound(profile.selectedLevel || 1);
$('btnLeader').onclick = async () => { show('boardModal', true); renderBoard(); await fetchScores(); renderBoard(); };
$('btnBoard').onclick = $('btnLeader').onclick;
$('btnProfile').onclick = openProfile;
$('menuProfile').onclick = openProfile;
$('profileSave').onclick = () => { profile.name = $('profileName').value.trim().slice(0, 20); refreshProfileUI(); show('profileModal', false); sfx.click(); };
$('btnShareMenu').onclick = shareSafeLink;
$('btnEndShare').onclick = shareSafeLink;
$('btnShop').onclick = () => openShop(false);
$('shopDone').onclick = closeShop;
$('btnPause').onclick = togglePause;
$('btnResume').onclick = togglePause;
$('btnQuit').onclick = goMenu;
$('btnMute').onclick = () => { setMuted(!isMuted()); $('btnMute').textContent = isMuted() ? '🔇' : '🔊'; };
$('btnMute').textContent = isMuted() ? '🔇' : '🔊';
$('btnSubmit').onclick = submitScore;
$('btnRetry').onclick = () => startRound(G.level);
$('btnNext').onclick = () => startRound(Math.min(6, G.level + 1));
$('btnEndTree').onclick = openTree;
$('btnEndMenu').onclick = goMenu;
document.querySelectorAll('[data-close]').forEach((b) => b.onclick = () => {
  const id = b.dataset.close;
  if (id === 'shopModal') return closeShop();
  show(id, false);
  if (G.mode === 'play' && !G.paused) document.body.classList.remove('ui-cursor');
});
$('boardModal').addEventListener('pointerdown', (e) => { if (e.target === $('boardModal')) show('boardModal', false); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.paused && !anyModalOpen()) togglePause(); });


// ======================= illustrated Christmas tree board =======================
const NODES = [[0.43, 0.765], [0.585, 0.66], [0.435, 0.555], [0.57, 0.45], [0.46, 0.345], [0.535, 0.24]];
const STAR = [0.5, 0.085];
const treeState = { unlocked: 1, selected: 1, icon: 'elf', pulse: 0 };
const fairy = Array.from({ length: 90 }, () => {
  const v = rand(0.15, 0.84); const half = (v - 0.13) / 0.72 * 0.19;
  return { u: 0.5 + rand(-half, half), v, ph: Math.random() * 6.28, sp: rand(1.5, 4), r: rand(5, 11), c: Math.random() < 0.75 ? 'warm' : 'gold' };
});
function treeSetProgress(unlocked, selected, icon) { treeState.unlocked = unlocked; treeState.selected = selected; treeState.icon = icon; treeState.pulse = 1; }
let treeR = null;
function treeRect() {
  const im = IMG['tree-board'];
  const iw0 = im && im.naturalWidth ? im.naturalWidth : 1600, ih0 = im && im.naturalHeight ? im.naturalHeight : 900;
  let s, cx, cy;
  if (portrait || W <= 760) { s = Math.max(H * 0.98 / ih0, W / iw0); cx = W / 2; cy = H * 0.45; }
  else { const shift = Math.min(150, W * 0.12); s = Math.max(H / ih0, (W + shift * 2) / iw0); cx = W / 2 - shift; cy = Math.max(H / 2, ih0 * s / 2); }
  treeR = { s, ox: cx - iw0 * s / 2, oy: cy - ih0 * s / 2, iw: iw0 * s, ih: ih0 * s };
  return treeR;
}
function tp(u, v) { return [treeR.ox + u * treeR.iw, treeR.oy + v * treeR.ih]; }
function nodeR() { return clamp(treeR.ih * 0.032, 16, 30); }
function drawTree(dt) {
  treeRect();
  ctx.fillStyle = '#0b1033'; ctx.fillRect(0, 0, W, H);
  const im = IMG['tree-board'];
  if (im && im.naturalWidth) ctx.drawImage(im, treeR.ox, treeR.oy, treeR.iw, treeR.ih);
  const sc = treeR.ih / 900;
  // twinkling fairy lights
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const f of fairy) {
    const [x, y] = tp(f.u, f.v);
    const tw = 0.5 + 0.5 * Math.sin(globalT * f.sp + f.ph);
    ctx.globalAlpha = 0.15 + tw * 0.55;
    const r = f.r * sc * (0.7 + tw * 0.5);
    ctx.drawImage(f.c === 'gold' ? gold : warm, x - r, y - r, r * 2, r * 2);
  }
  // radiant star
  const [stx, sty] = tp(STAR[0], STAR[1]);
  const sr = (70 + Math.sin(globalT * 2) * 10) * sc * (treeState.unlocked >= 6 ? 1.5 : 1);
  ctx.globalAlpha = 0.7; ctx.drawImage(gold, stx - sr, sty - sr, sr * 2, sr * 2);
  ctx.restore();
  // glowing golden spiral path
  const pts = NODES.map(([u, v]) => tp(u, v)).concat([[stx, sty + 26 * sc]]);
  const pathTo = (n) => {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const mx = (p0[0] + p1[0]) / 2 + (i % 2 ? 1 : -1) * treeR.iw * 0.035, my = (p0[1] + p1[1]) / 2;
      ctx.quadraticCurveTo(mx, my, p1[0], p1[1]);
    }
  };
  ctx.save(); ctx.lineCap = 'round';
  pathTo(pts.length); ctx.setLineDash([2, 10 * sc + 4]); ctx.lineWidth = 3 * sc + 1.5; ctx.strokeStyle = 'rgba(255,240,200,0.45)'; ctx.stroke();
  const reached = Math.min(treeState.unlocked, 6);
  if (reached > 1) {
    pathTo(reached); ctx.setLineDash([14 * sc + 4, 8 * sc + 3]); ctx.lineDashOffset = -globalT * 30;
    ctx.lineWidth = 5 * sc + 2; ctx.strokeStyle = '#ffd35a'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 14; ctx.stroke();
  }
  ctx.restore();
  // ornament level nodes
  const R = nodeR();
  NODES.forEach(([u, v], i) => {
    const n = i + 1, [x, y] = tp(u, v);
    const open = n <= treeState.unlocked, sel = n === treeState.selected;
    ctx.save();
    if (sel) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(globalT * 4); ctx.drawImage(gold, x - R * 2.6, y - R * 2.6, R * 5.2, R * 5.2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    ctx.fillStyle = '#c9a227'; ctx.fillRect(x - R * 0.22, y - R * 1.28, R * 0.44, R * 0.36); // ornament cap
    const gr = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
    if (!open) { gr.addColorStop(0, '#8d97b8'); gr.addColorStop(1, '#2c3354'); }
    else if (sel) { gr.addColorStop(0, '#fff4c2'); gr.addColorStop(0.5, '#f1b82e'); gr.addColorStop(1, '#8a5a06'); }
    else { gr.addColorStop(0, '#ff8f8f'); gr.addColorStop(0.55, '#c8202f'); gr.addColorStop(1, '#5a0710'); }
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = open ? '#ffe08a' : 'rgba(255,255,255,0.35)'; ctx.stroke();
    ctx.fillStyle = sel ? '#3a2600' : '#fff'; ctx.font = 'bold ' + Math.round(R * 0.95) + 'px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = sel ? 0 : 4;
    ctx.fillText(open ? String(n) : '🔒', x, y + R * 0.05);
    ctx.restore();
  });
  // player's profile medallion perched on active level
  const [mx, my] = tp(NODES[treeState.selected - 1][0], NODES[treeState.selected - 1][1]);
  const side = NODES[treeState.selected - 1][0] < 0.5 ? -1 : 1;
  const MR = R * 1.25, px = mx + side * R * 2.3, py = my - R * 0.6 + Math.sin(globalT * 2.4) * 3;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,40,0.55)'; ctx.beginPath(); ctx.arc(px, py + 3, MR + 4, 0, 6.283); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffd35a'; ctx.beginPath(); ctx.arc(px, py, MR + 2, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, MR, 0, 6.283); ctx.clip();
  const ic = iconImg(treeState.icon);
  if (ic.complete && ic.naturalWidth) ctx.drawImage(ic, px - MR, py - MR, MR * 2, MR * 2);
  ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(255,211,90,0.8)'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(px - side * MR, py); ctx.lineTo(mx + side * R, my); ctx.stroke(); ctx.restore();
  drawSnow(1, dt); drawSnow(2, dt);
  if (vignette) ctx.drawImage(vignette, 0, 0, W, H);
}
function treeClick(x, y) {
  if (!treeR) return;
  const R = nodeR();
  NODES.forEach(([u, v], i) => {
    const [nx, ny] = tp(u, v);
    if (Math.hypot(x - nx, y - ny) <= R * 1.5) {
      const n = i + 1;
      if (n > profile.unlockedLevel) { toast('Reach the Level ' + (n - 1) + ' goal to climb here'); sfx.deny(); return; }
      profile.selectedLevel = n; sfx.click(); renderTreeList(); refreshProfileUI();
      treeSetProgress(profile.unlockedLevel, n, profile.icon);
    }
  });
}

// ======================= simulation =======================
function updateTargets(dt, play) {
  const cfg = levelCfg();
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    t.flash = Math.max(0, t.flash - dt * 4);
    if (!t.alive) {
      t.dead += dt; t.x += t.kvx * dt; t.kvy -= 6 * dt; t.y += t.kvy * dt;
      t.spinOut = (t.spinOut || 0) + t.spinDir * dt * 7;
      if (t.dead > 0.75) targets.splice(i, 1);
      continue;
    }
    if (t.falling) {
      t.y += t.vy * dt;
      t.x += (t.vx + G.wind * 0.22) * dt + Math.sin(globalT * 1.6 + t.phase) * dt * 0.5;
      if (t.y < 0.3) { const [sx, sy] = proj(t.x, 0.1, t.z); burst(sx, sy, 10, 'white', 200, 8); targets.splice(i, 1); continue; }
    } else {
      let sp = t.speed;
      const trick = play ? cfg.trick : 'none';
      if ((trick === 'dash' || trick === 'all') && t.type !== 'elf') sp *= 1 + Math.max(0, Math.sin(globalT * 1.3 + t.phase)) * 0.6;
      t.x += t.dir * sp * dt;
      if ((trick === 'zigzag' || trick === 'all') && t.type === 'elf') t.z = TYPES.elf.z + Math.sin(globalT * 2.2 + t.phase) * 1.4;
      if (t.type === 'santa') t.y = t.baseY + Math.sin(globalT * 1.4 + t.phase) * (play ? cfg.santaBob : 0.2) * 1.4;
      if ((trick === 'hop' || trick === 'all') && t.type === 'reindeer') t.y = Math.max(0, Math.sin(globalT * 3 + t.phase)) * 0.6;
      const lim = xEdge(t.z, 0) + t.h * aspect(t) + Math.abs(cam.x) + 1;
      if ((t.dir > 0 && t.x > lim) || (t.dir < 0 && t.x < -lim)) { targets.splice(i, 1); continue; }
    }
    animTarget(t, dt);
  }
}
function updateBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    let done = false, hit = false;
    const sub = 3, h = dt / sub;
    for (let s = 0; s < sub && !done; s++) {
      b.prev = { ...b.p };
      stepPhys(b.p, b.v, b.ac, h);
      b.life += h;
      // The prankster is in front of every scoring target.
      if (tryPrankBlock(b)) { hit = true; done = true; break; }
      for (const t of targets) {
        if (!t.alive || !(b.prev.z < t.z && b.p.z >= t.z)) continue;
        const f = (t.z - b.prev.z) / (b.p.z - b.prev.z);
        const ix = lerp(b.prev.x, b.p.x, f), iy = lerp(b.prev.y, b.p.y, f);
        const hw = t.h * aspect(t) * 0.42 + 0.18;
        const yb = t.y + (t.bob || 0);
        const y0 = t.falling ? yb - t.h * 0.5 : yb, y1 = t.falling ? yb + t.h * 0.5 : yb + t.h;
        if (Math.abs(ix - t.x) < hw && iy > y0 - 0.15 && iy < y1 + 0.15) { onHit(t, b, ix, iy); hit = true; done = true; break; }
      }
      if (!done && (b.p.y < 0 || b.p.z > 42 || b.life > 4)) done = true;
    }
    b.trail.push({ ...b.p }); if (b.trail.length > 14) b.trail.shift();
    if (done) {
      if (!hit) {
        if (b.p.y < 0.05) { const [sx, sy] = proj(b.p.x, 0.02, b.p.z); burst(sx, sy, 12, 'white', 220, 9); sfx.miss(); }
        G.streak = 0;
      }
      balls.splice(i, 1);
      updateHUD();
    }
  }
}
function updatePlay(dt) {
  const cfg = levelCfg();
  if (G.paused) return;
  G.elapsed += dt; G.time -= dt;
  if (G.time <= 0) { G.time = 0; updateHUD(); endRound(); return; }
  if (G.multTimer > 0) { G.multTimer -= dt; if (G.multTimer <= 0) { G.mult = 1; G.multTimer = 0; } }
  if (cfg.wind > 0) {
    G.windTimer -= dt;
    if (G.windTimer <= 0) {
      G.windTimer = 3.5 + Math.random() * 3;
      G.windTarget = (Math.random() < 0.5 ? -1 : 1) * cfg.wind * (0.5 + Math.random() * 0.5);
      if (Math.abs(G.windTarget) > 2) sfx.wind();
    }
  }
  G.wind += (G.windTarget - G.wind) * Math.min(1, dt * 0.8);
  if (charging) {
    chargeT += dt;
    if (chargePtr === 'kb') {
      if (keys.KeyA || keys.ArrowLeft) spin = clamp(spin - dt * 1.6, -1, 1);
      if (keys.KeyD || keys.ArrowRight) spin = clamp(spin + dt * 1.6, -1, 1);
    }
  } else {
    if (keys.KeyA || keys.ArrowLeft) aim.sx = Math.max(0, aim.sx - dt * W * 0.6);
    if (keys.KeyD || keys.ArrowRight) aim.sx = Math.min(W, aim.sx + dt * W * 0.6);
  }
  if (keys.ArrowUp || keys.KeyW) aim.sy = Math.max(0, aim.sy - dt * H * 0.6);
  if (keys.ArrowDown || keys.KeyS) aim.sy = Math.min(H, aim.sy + dt * H * 0.6);
  G.spawnTimer -= dt;
  if (G.spawnTimer <= 0) {
    const r = Math.random();
    const type = r < 0.5 ? 'elf' : r < 0.82 ? 'reindeer' : 'santa';
    const active = targets.filter((t) => t.alive && t.type === type).length;
    if (active < (type === 'elf' ? 3 : 2)) spawnTarget(type);
    G.spawnTimer = (1.1 + Math.random() * 0.9) * cfg.spawn;
  }
  G.dropTimer -= dt;
  if (G.dropTimer <= 0) { spawnDrop(); G.dropTimer = cfg.drops * (0.8 + Math.random() * 0.4); }
  updateTargets(dt, true);
  updatePrank(dt);
  updateBalls(dt);
  updateHUD();
}
let attractTimer = 0;
function updateAttract(dt) {
  attractTimer -= dt;
  if (attractTimer <= 0 && targets.length < 5) {
    attractTimer = 2.2;
    const r = Math.random();
    if (r < 0.15) spawnDrop(); else spawnTarget(r < 0.55 ? 'elf' : r < 0.85 ? 'reindeer' : 'santa');
  }
  updateTargets(dt, false);
}

// ======================= render =======================
let dtFrame = 0.016;
function renderWorld() {
  drawBackground();
  const items = targets.slice().sort((a, b) => b.z - a.z);
  const bs = balls.slice().sort((a, b) => b.p.z - a.p.z);
  let bi = 0;
  for (const t of items) {
    while (bi < bs.length && bs[bi].p.z > t.z) drawBall(bs[bi++]);
    drawTarget(t);
  }
  const peek = G.mode === 'play' ? prankPose() : null;
  if (peek) {
    while (bi < bs.length && bs[bi].p.z > ELF_Z) drawBall(bs[bi++]);
    drawPrank(peek);
  }
  while (bi < bs.length) drawBall(bs[bi++]);
  drawSnow(1, dtFrame);
  drawParticles();
  if (G.mode === 'play' && charging && !G.paused) drawPreview(powerNow(), effectiveSpin(), G.golden > 0);
  if (G.mode === 'play') drawMitten(clamp(chargeT / 0.9, 0, 1));
  drawSnow(2, dtFrame);
  if (vignette) ctx.drawImage(vignette, 0, 0, W, H);
}
function updateCamera(dt) {
  if (G.mode === 'play') { cam.tx = ((aim.sx - W / 2) / W) * 0.9; cam.ty = -((aim.sy - H / 2) / H) * 0.25; }
  else { cam.tx = Math.sin(globalT * 0.15) * 0.5; cam.ty = 0; }
  const k = 1 - Math.exp(-dt * 6);
  cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k;
  handKick = Math.max(0, handKick - dt * 5);
}
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  now = now || performance.now();
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  dtFrame = dt; globalT += dt;
  updateParticles(dt);
  if (G.mode === 'tree') { drawTree(dt); return; }
  updateCamera(dt);
  if (G.mode === 'play') updatePlay(dt);
  else updateAttract(dt);
  ctx.save();
  if (cam.shake > 0) { cam.shake -= dt; const m = cam.shake * 40; ctx.translate(rand(-m, m), rand(-m, m)); }
  renderWorld();
  ctx.restore();
  if (G.mode === 'play') {
    const ch = $('crosshair');
    ch.style.left = aim.sx + 'px'; ch.style.top = aim.sy + 'px';
    ch.querySelector('circle').style.strokeDashoffset = String(163.4 * (1 - (charging ? clamp(chargeT / 0.9, 0, 1) : 0)));
    ch.classList.toggle('curve', Math.abs(effectiveSpin()) > 0.25);
    ch.classList.toggle('golden', G.golden > 0);
  }
}

// ======================= boot =======================
resize();
aim.sx = W / 2; aim.sy = HY - H * 0.04;
G.coins = profile.coins || 0;
if (!profile.selectedLevel) profile.selectedLevel = profile.unlockedLevel;
goMenu();
fetchScores();
requestAnimationFrame(frame);
if (/[?&]debug\b/.test(location.search)) window.__ss = { G, targets };
