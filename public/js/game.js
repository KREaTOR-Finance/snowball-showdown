import * as THREE from 'three';
import { buildWorld, glowWhite, glowCyan, glowWarm } from './world.js';
import { createTarget, animateTarget, TARGET_INFO } from './targets.js';
import { TreeBoard } from './tree.js';
import { LEVELS, ROUND_TIME, BADGES } from './levels.js';
import { ICONS, ICON_IDS, iconSVG } from './icons.js';
import { sfx, unlockAudio, isMuted, setMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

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
  if (u.level) return '🔒 Tree L' + u.level + (u.coins ? '' : '');
  return '🔒 ' + u.coins + ' 🪙';
}

// ======================= renderer / scenes =======================
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
camera.position.set(0, 1.7, 3);
scene.add(camera);
const world = buildWorld(scene);
const tree = new TreeBoard();

// first-person mitten + snowball (view model)
const hand = new THREE.Group();
{
  const mittenMat = new THREE.MeshStandardMaterial({ color: 0xb5222f, roughness: 0.8 });
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.9 }));
  cuff.rotation.x = Math.PI / 2.4; cuff.position.set(0, -0.12, 0.12); hand.add(cuff);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), mittenMat); palm.scale.set(1, 0.8, 1.15); hand.add(palm);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mittenMat); thumb.position.set(-0.1, 0.02, -0.02); thumb.scale.set(1, 0.8, 1.4); hand.add(thumb);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.6 }));
  ball.position.set(0, 0.1, -0.06); ball.name = 'heldBall'; hand.add(ball);
  hand.position.set(0.36, -0.36, -0.8); hand.scale.setScalar(0.72);
  hand.rotation.set(0.2, -0.3, 0.1);
  camera.add(hand);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep a usable horizontal field of view on portrait phones
  const baseV = 58, minH = 62;
  const hFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseV / 2)) * camera.aspect));
  camera.fov = hFov < minH ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(minH / 2)) / camera.aspect)) : baseV;
  camera.fov = Math.min(camera.fov, 95);
  camera.updateProjectionMatrix();
  tree.resize(w, h);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 150));
resize();

// ======================= game state =======================
const G = {
  mode: 'menu',            // menu | tree | play | end
  paused: false,
  level: 1,
  time: ROUND_TIME,
  score: 0, coins: 0, coinsEarned: 0,
  balls: 20, golden: 0,
  throws: 0, hits: 0, curveHits: 0, streak: 0, maxStreak: 0,
  mult: 1, multTimer: 0,
  emergencyUsed: false,
  wind: 0, windTarget: 0, windTimer: 0,
  spawnTimer: 0, dropTimer: 4,
  elapsed: 0,
  submitted: false,
};
const targets = [];
const balls = [];
const particles = [];

// ======================= lanes =======================
const LANES = {
  elf: { z: -13, y: 0, speed: 3.1 },
  reindeer: { z: -20, y: 0, speed: 4.2 },
  santa: { z: -28, y: 4.0, speed: 3.4 },
};

function levelCfg() { return LEVELS[G.level - 1]; }

function spawnTarget(type, dir) {
  const lane = LANES[type];
  const t = createTarget(type);
  dir = dir || (Math.random() < (G.level >= 2 ? 0.35 : 0.15) ? -1 : 1);
  const x = dir > 0 ? -24 : 24;
  t.position.set(x, lane.y, lane.z);
  // models face +z by default; reindeer/santa should face travel direction
  // mostly face the player (readable faces), turned slightly toward travel direction
  t.rotation.y = dir * (type === 'elf' ? 0.55 : 0.95);
  t.userData.faceDir = dir;
  t.userData.dir = dir;
  t.userData.speed = lane.speed * levelCfg().speed * (0.9 + Math.random() * 0.2);
  t.userData.phase = Math.random() * 6.28;
  t.userData.baseY = lane.y;
  t.userData.alive = true;
  t.userData.hitT = 0;
  scene.add(t); targets.push(t);
  return t;
}

function spawnDrop() {
  const r = Math.random();
  const type = r < 0.5 ? 'gift' : r < 0.8 ? 'candy' : 'star';
  const t = createTarget(type);
  const z = -12 - Math.random() * 12;
  t.position.set((Math.random() - 0.5) * 24, 17, z);
  t.userData.vy = -(1.25 + G.level * 0.08);
  t.userData.vx = (Math.random() - 0.5) * 0.8;
  t.userData.phase = Math.random() * 6.28;
  t.userData.alive = true;
  t.userData.falling = true;
  scene.add(t); targets.push(t);
}

function clearTargets() {
  for (const t of targets) scene.remove(t);
  targets.length = 0;
  for (const b of balls) scene.remove(b.mesh, b.trail);
  balls.length = 0;
}

// ======================= snowball projectiles =======================
const GRAVITY = -11;
const ballGeo = new THREE.SphereGeometry(0.14, 12, 10);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.55 });
const goldBallMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xb8860b, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 });
const TRAIL_N = 22;

function launchBall(dir, power, spin, golden) {
  const mesh = new THREE.Mesh(ballGeo, golden ? goldBallMat : ballMat);
  mesh.castShadow = true;
  const start = new THREE.Vector3(0.25, -0.25, -0.6).applyQuaternion(camera.quaternion).add(camera.position);
  mesh.position.copy(start);
  const speed = 17 + power * 15;
  const vel = dir.clone().multiplyScalar(speed);
  vel.y += 1.2 + power * 1.2; // slight loft so charged lobs carry
  const curved = Math.abs(spin) > 0.25 || golden;
  const trailGeo = new THREE.BufferGeometry();
  const tp = new Float32Array(TRAIL_N * 3);
  for (let i = 0; i < TRAIL_N; i++) tp.set([start.x, start.y, start.z], i * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  const trailColor = golden ? 0xffd24a : curved ? 0x7fe8ff : 0xffffff;
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: trailColor, transparent: true, opacity: curved ? 0.85 : 0.35 }));
  trail.frustumCulled = false;
  scene.add(mesh, trail);
  balls.push({ mesh, trail, vel, spin, golden, curved, prev: start.clone(), life: 0, hist: [] });
  sfx.throw(power, spin);
  handKick = 1;
}

function stepBall(b, dt) {
  b.prev.copy(b.mesh.position);
  const v = b.vel;
  v.y += GRAVITY * dt;
  // Magnus effect: lateral acceleration perpendicular to horizontal velocity, proportional to spin
  const hx = v.x, hz = v.z, hl = Math.hypot(hx, hz) || 1;
  const magnus = b.spin * 7.5 * (hl / 24);
  v.x += (-hz / hl) * magnus * dt * -1; // spin>0 curves right relative to flight direction
  v.z += (hx / hl) * magnus * dt * -1;
  // wind pushes snowballs sideways; curves interact with it
  v.x += G.wind * dt * 0.9;
  b.mesh.position.addScaledVector(v, dt);
  b.mesh.rotation.x += dt * 12; b.mesh.rotation.y += dt * b.spin * 20;
  b.life += dt;
  // trail
  b.hist.unshift(b.mesh.position.clone());
  if (b.hist.length > TRAIL_N) b.hist.pop();
  const arr = b.trail.geometry.attributes.position.array;
  for (let i = 0; i < TRAIL_N; i++) { const p = b.hist[Math.min(i, b.hist.length - 1)]; arr.set([p.x, p.y, p.z], i * 3); }
  b.trail.geometry.attributes.position.needsUpdate = true;
  if (b.curved && Math.random() < 0.6) spawnSpark(b.mesh.position, b.golden ? 0xffd24a : 0x8feaff);
}

// segment-sphere collision
function segHitsSphere(a, b, c, r) {
  const ab = new THREE.Vector3().subVectors(b, a);
  const ac = new THREE.Vector3().subVectors(c, a);
  const t = THREE.MathUtils.clamp(ac.dot(ab) / (ab.lengthSq() || 1), 0, 1);
  const p = a.clone().addScaledVector(ab, t);
  return p.distanceToSquared(c) <= r * r ? p : null;
}

function targetCenter(t) {
  const c = t.userData.center || new THREE.Vector3(0, 1, 0);
  return c.clone().applyEuler(t.rotation).multiply(t.scale).add(t.position);
}

// ======================= particles =======================
const puffTex = glowWhite;
function burst(pos, color = 0xffffff, n = 18, speed = 4, size = 0.35) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, transparent: true, depthWrite: false, opacity: 0.95 }));
    s.position.copy(pos);
    const sc = size * (0.6 + Math.random() * 0.8); s.scale.setScalar(sc);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
    scene.add(s);
    particles.push({ s, v, life: 0, max: 0.55 + Math.random() * 0.35, grav: -5, sc });
  }
}
function spawnSpark(pos, color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowCyan, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
  s.position.copy(pos); s.scale.setScalar(0.35 + Math.random() * 0.2);
  scene.add(s);
  particles.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4), life: 0, max: 0.35, grav: 0, sc: s.scale.x });
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.v.y += p.grav * dt;
    p.s.position.addScaledVector(p.v, dt);
    const k = 1 - p.life / p.max;
    p.s.material.opacity = Math.max(0, k);
    p.s.scale.setScalar(p.sc * (1 + (1 - k) * 1.2));
    if (p.life >= p.max) { scene.remove(p.s); p.s.material.dispose(); particles.splice(i, 1); }
  }
}

// ======================= trajectory preview =======================
const PREVIEW_N = 26;
const preview = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), PREVIEW_N);
preview.frustumCulled = false; preview.visible = false; scene.add(preview);
const dummy = new THREE.Object3D();
function updatePreview(dir, power, spin, golden) {
  const p = new THREE.Vector3(0.25, -0.25, -0.6).applyQuaternion(camera.quaternion).add(camera.position);
  const speed = 17 + power * 15;
  const v = dir.clone().multiplyScalar(speed); v.y += 1.2 + power * 1.2;
  const dt = 0.05;
  const col = new THREE.Color(golden ? 0xffd24a : Math.abs(spin) > 0.25 ? 0x7fe8ff : 0xffffff);
  preview.material.color.copy(col);
  for (let i = 0; i < PREVIEW_N; i++) {
    for (let k = 0; k < 2; k++) {
      v.y += GRAVITY * dt;
      const hl = Math.hypot(v.x, v.z) || 1;
      const mg = spin * 7.5 * (hl / 24);
      v.x += (v.z / hl) * mg * dt; v.z += (-v.x / hl) * mg * dt;
      v.x += G.wind * dt * 0.9;
      p.addScaledVector(v, dt);
    }
    dummy.position.copy(p);
    dummy.scale.setScalar(0.07 * (1 - i / (PREVIEW_N * 1.4)));
    dummy.updateMatrix();
    preview.setMatrixAt(i, dummy.matrix);
    if (p.y < 0) { for (let j = i + 1; j < PREVIEW_N; j++) { dummy.scale.setScalar(0); dummy.updateMatrix(); preview.setMatrixAt(j, dummy.matrix); } break; }
  }
  preview.instanceMatrix.needsUpdate = true;
  preview.visible = true;
}

// ======================= input / aiming =======================
const aim = { x: 0, y: 0 };            // NDC
let charging = false, chargeT = 0, chargePtr = null;
let spin = 0, btnSpin = 0;
let dragStartX = 0, lastX = 0, lastMoveT = 0, flickVX = 0;
let handKick = 0;
let pointerIsTouch = false;

function setAimFromEvent(e) {
  aim.x = (e.clientX / window.innerWidth) * 2 - 1;
  aim.y = -((e.clientY / window.innerHeight) * 2 - 1);
  // touch: aim slightly above the finger so the finger doesn't cover the target
  if (e.pointerType === 'touch') aim.y = Math.min(1, aim.y + 0.12);
}
function aimDir() {
  const rc = new THREE.Raycaster();
  rc.setFromCamera(new THREE.Vector2(aim.x, aim.y), camera);
  return rc.ray.direction.clone();
}
function effectiveSpin() { return THREE.MathUtils.clamp(spin + btnSpin, -1, 1); }

canvas.addEventListener('pointerdown', (e) => {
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
  if (e.pointerType !== 'touch' || charging) setAimFromEvent(e);
  if (charging && e.pointerId === chargePtr) {
    const now = performance.now();
    const dx = e.clientX - lastX, dtm = Math.max(1, now - lastMoveT);
    flickVX = flickVX * 0.6 + (dx / dtm) * 0.4;
    lastX = e.clientX; lastMoveT = now;
    const total = e.clientX - dragStartX;
    const range = pointerIsTouch ? window.innerWidth * 0.22 : window.innerWidth * 0.16;
    spin = THREE.MathUtils.clamp(total / range, -1, 1);
    if (pointerIsTouch && Math.abs(flickVX) > 0.6) spin = THREE.MathUtils.clamp(spin + Math.sign(flickVX) * 0.15, -1, 1);
  }
});
function releaseThrow(e) {
  if (!charging || (e && e.pointerId !== chargePtr)) return;
  charging = false; chargePtr = null;
  preview.visible = false;
  if (G.mode !== 'play' || G.paused) return;
  const power = THREE.MathUtils.clamp(0.35 + chargeT / 0.9 * 0.65, 0.35, 1);
  throwBall(power);
}
canvas.addEventListener('pointerup', releaseThrow);
canvas.addEventListener('pointercancel', () => { charging = false; preview.visible = false; });
window.addEventListener('pointerup', releaseThrow);

// desktop mouse crosshair follows even without buttons; hide native cursor while playing
window.addEventListener('mousemove', (e) => { if (!charging && e.target === canvas) setAimFromEvent(e); });

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape' && G.mode === 'play') togglePause();
  if (G.mode === 'play' && !G.paused) {
    if (e.code === 'KeyQ') btnSpin = THREE.MathUtils.clamp(btnSpin - 0.25, -1, 1);
    if (e.code === 'KeyE') btnSpin = THREE.MathUtils.clamp(btnSpin + 0.25, -1, 1);
    if (e.code === 'Space' && !charging) { // keyboard throw: charge while held
      if (G.balls <= 0 && G.golden <= 0) { openShop(true); return; }
      charging = true; chargeT = 0; chargePtr = 'kb'; spin = 0; e.preventDefault();
    }
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space' && charging && chargePtr === 'kb') {
    charging = false; chargePtr = null; preview.visible = false;
    throwBall(THREE.MathUtils.clamp(0.35 + chargeT / 0.9 * 0.65, 0.35, 1));
  }
});

// curve buttons: tap to nudge, hold to keep
function bindCurveBtn(id, sgn) {
  const b = $(id);
  let iv = null;
  const start = (e) => { e.preventDefault(); e.stopPropagation(); btnSpin = THREE.MathUtils.clamp(btnSpin + sgn * 0.34, -1, 1);
    iv = setInterval(() => { btnSpin = THREE.MathUtils.clamp(btnSpin + sgn * 0.12, -1, 1); }, 120); };
  const stop = () => { clearInterval(iv); iv = null; };
  b.addEventListener('pointerdown', start);
  b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
}
bindCurveBtn('curveL', -1); bindCurveBtn('curveR', 1);

function throwBall(power) {
  const golden = G.golden > 0;
  if (golden) G.golden--; else if (G.balls > 0) G.balls--; else return;
  G.throws++;
  let s = effectiveSpin();
  if (golden && Math.abs(s) < 0.3) s = 0; // golden balls are 2x regardless
  launchBall(aimDir(), power, s, golden);
  btnSpin = 0; spin = 0;
  updateHUD();
  if (G.balls <= 0 && G.golden <= 0) setTimeout(() => { if (G.mode === 'play' && !anyModalOpen() && balls.length === 0) openShop(true); }, 900);
}

// ======================= hits & scoring =======================
function popup(worldPos, text, sub, cls = '') {
  const v = worldPos.clone().project(camera);
  const el = document.createElement('div');
  el.className = 'popup ' + cls;
  el.innerHTML = text + (sub ? '<small>' + sub + '</small>' : '');
  el.style.left = ((v.x + 1) / 2 * window.innerWidth) + 'px';
  el.style.top = ((-v.y + 1) / 2 * window.innerHeight) + 'px';
  $('popups').appendChild(el);
  setTimeout(() => el.remove(), 1150);
}
let bannerTimer = null;
function banner(text) {
  const b = $('banner'); b.textContent = text; b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.add('hidden'), 1650);
}

let shake = 0;
function onHit(t, b, point) {
  const type = t.userData.type, info = TARGET_INFO[type];
  t.userData.alive = false;
  G.hits++; G.streak++; G.maxStreak = Math.max(G.maxStreak, G.streak);
  const curved = Math.abs(b.spin) > 0.3;
  let pts = info.points, coins = 0, sub = [];
  if (type === 'gift') { coins += 40; sub.push('+40 🪙'); sfx.gift(); }
  else if (type === 'candy') { G.balls += 6; sub.push('+6 ❄ snowballs'); sfx.gift(); }
  else if (type === 'star') { G.mult = 2; G.multTimer = 10; sub.push('2x SCORE for 10s!'); sfx.powerup(); banner('★ GOLDEN STAR · 2X SCORE ★'); }
  else { coins += type === 'elf' ? 10 : type === 'reindeer' ? 18 : 30; sfx.jingle(Math.min(4, G.streak - 1)); }

  let mult = G.mult * (b.golden ? 2 : 1);
  pts = pts * mult;
  if (curved) { pts = Math.round(pts * 1.5); coins += 8; }
  if (G.streak >= 3) { const bonus = Math.min(5, Math.floor(G.streak / 3)) * 10; pts += bonus; }
  if (b.golden) G.curveHits += curved ? 1 : 0; else if (curved) G.curveHits++;
  G.score += pts; G.coins += coins; G.coinsEarned += coins;

  const head = (curved ? 'CURVEBALL! +50% · ' : '') + (b.golden ? '★ ' : '') + '+' + pts;
  popup(point, head, (info.label ? info.label + ' ' : '') + sub.join(' · '), curved ? 'curve' : (b.golden || type === 'star' ? 'gold' : ''));
  burst(point, 0xffffff, curved ? 30 : 20, curved ? 6 : 4.5, 0.38);
  if (curved) { burst(point, 0x8feaff, 14, 5, 0.3); sfx.splat(true); shake = 0.12; }
  else { sfx.splat(false); shake = 0.05; }
  if (type === 'gift' || type === 'star') burst(point, type === 'star' ? 0xffd24a : 0xff6b6b, 16, 5, 0.3);

  // knock target: tumble away
  t.userData.dead = 0;
  t.userData.kv = new THREE.Vector3(b.vel.x * 0.25, 4 + Math.random() * 2, b.vel.z * 0.15);
  t.userData.spinAxis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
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
  G.level = THREE.MathUtils.clamp(level, 1, profile.unlockedLevel);
  Object.assign(G, { mode: 'play', paused: false, time: ROUND_TIME, score: 0, coinsEarned: 0, balls: 20, golden: 0,
    throws: 0, hits: 0, curveHits: 0, streak: 0, maxStreak: 0, mult: 1, multTimer: 0, emergencyUsed: false,
    wind: 0, windTarget: 0, windTimer: 3, spawnTimer: 0.6, dropTimer: 4.5, elapsed: 0, submitted: false });
  goalAnnounced = false;
  clearTargets();
  // opening wave
  const e1 = spawnTarget('elf', 1); e1.position.x = -9;
  const r1 = spawnTarget('reindeer', -1); r1.position.x = 8;
  show('menu', false); show('treeView', false); hideAllModals();
  $('hud').classList.remove('hidden');
  document.body.classList.remove('ui-cursor');
  $('hudLevel').textContent = 'L' + G.level + ' · ' + levelCfg().name;
  $('hudName').textContent = profile.name || 'Player';
  $('hudIcon').innerHTML = iconSVG(profile.icon);
  hint(isTouch ? 'Touch & hold to charge · swipe sideways for curve · release to throw' : 'Hold click to charge · drag sideways or Q/E for curve · release to throw', 5000);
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
  charging = false; preview.visible = false;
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
  charging = false; preview.visible = false;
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
  G.paused = true; charging = false; preview.visible = false;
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
  $('tickerText').textContent = text;
  $('tickerIcon').innerHTML = iconSVG(icon);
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
    const best = profile.best[l.n] ? 'Best ' + profile.best[l.n].toLocaleString() : 'Goal ' + l.goal.toLocaleString();
    b.innerHTML = '<span class="num">' + (open ? l.n : '🔒') + '</span><span><b>' + l.name + '</b><small>' + (open ? 'Goal ' + l.goal.toLocaleString() + ' · ' + best : 'Locked') +
      (l.n > 1 ? ' · 🎖 ' + BADGES[l.n - 1].name : '') + '</small></span>';
    b.onclick = () => { if (!open) { toast('Reach the Level ' + (l.n - 1) + ' goal to climb here'); sfx.deny(); return; } profile.selectedLevel = l.n; sfx.click(); renderTreeList(); refreshProfileUI(); tree.setProgress(profile.unlockedLevel, l.n, profile.icon); };
    wrap.appendChild(b);
  });
  $('treePlayLvl').textContent = profile.selectedLevel;
}
function openTree() {
  G.mode = 'tree';
  show('menu', false); show('treeView', true); hideAllModals(); $('hud').classList.add('hidden');
  document.body.classList.add('ui-cursor');
  if (profile.selectedLevel > profile.unlockedLevel) profile.selectedLevel = profile.unlockedLevel;
  tree.setProgress(profile.unlockedLevel, profile.selectedLevel, profile.icon);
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

// ======================= simulation =======================
const clock = new THREE.Clock();
let globalT = 0;
const camTarget = new THREE.Vector2();
const camCur = new THREE.Vector2();

function updatePlay(dt) {
  const cfg = levelCfg();
  if (!G.paused) {
    G.elapsed += dt;
    G.time -= dt;
    if (G.time <= 0) { G.time = 0; updateHUD(); endRound(); return; }
    if (G.multTimer > 0) { G.multTimer -= dt; if (G.multTimer <= 0) { G.mult = 1; G.multTimer = 0; } }

    // wind gusts
    if (cfg.wind > 0) {
      G.windTimer -= dt;
      if (G.windTimer <= 0) {
        G.windTimer = 3.5 + Math.random() * 3;
        G.windTarget = (Math.random() < 0.5 ? -1 : 1) * cfg.wind * (0.5 + Math.random() * 0.5);
        if (Math.abs(G.windTarget) > 2) sfx.wind();
      }
    }
    G.wind += (G.windTarget - G.wind) * Math.min(1, dt * 0.8);

    // charging
    if (charging) {
      chargeT += dt;
      if (chargePtr === 'kb') {
        if (keys.KeyA || keys.ArrowLeft) spin = THREE.MathUtils.clamp(spin - dt * 1.6, -1, 1);
        if (keys.KeyD || keys.ArrowRight) spin = THREE.MathUtils.clamp(spin + dt * 1.6, -1, 1);
      }
      updatePreview(aimDir(), THREE.MathUtils.clamp(0.35 + chargeT / 0.9 * 0.65, 0.35, 1), effectiveSpin(), G.golden > 0);
    }
    if (!charging && (keys.KeyA || keys.ArrowLeft)) aim.x = Math.max(-1, aim.x - dt * 1.2);
    if (!charging && (keys.KeyD || keys.ArrowRight)) aim.x = Math.min(1, aim.x + dt * 1.2);
    if (keys.ArrowUp) aim.y = Math.min(1, aim.y + dt * 1.2);
    if (keys.ArrowDown) aim.y = Math.max(-1, aim.y - dt * 1.2);

    // spawning lane targets
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      const r = Math.random();
      const type = r < 0.5 ? 'elf' : r < 0.82 ? 'reindeer' : 'santa';
      const active = targets.filter((t) => t.userData.alive && t.userData.type === type).length;
      if (active < (type === 'elf' ? 3 : 2)) spawnTarget(type);
      G.spawnTimer = (1.1 + Math.random() * 0.9) * cfg.spawn;
    }
    G.dropTimer -= dt;
    if (G.dropTimer <= 0) { spawnDrop(); G.dropTimer = cfg.drops * (0.8 + Math.random() * 0.4); }

    // targets
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i], u = t.userData;
      if (!u.alive) {
        u.dead += dt;
        u.kv.y += -14 * dt;
        t.position.addScaledVector(u.kv, dt);
        t.rotateOnAxis(u.spinAxis, dt * 8);
        const k = Math.max(0, 1 - u.dead / 0.9);
        t.scale.setScalar(Math.max(0.001, k * (t.userData.baseScale || 1)));
        if (u.dead > 0.9) { scene.remove(t); targets.splice(i, 1); }
        continue;
      }
      if (u.falling) {
        t.position.y += u.vy * dt;
        t.position.x += (u.vx + G.wind * 0.25) * dt + Math.sin(globalT * 1.5 + u.phase) * dt * 0.6;
        if (t.position.y < 0.6) { burst(t.position, 0xffffff, 8, 2, 0.3); scene.remove(t); targets.splice(i, 1); continue; }
      } else {
        let sp = u.speed;
        const trick = cfg.trick;
        if ((trick === 'dash' || trick === 'all') && u.type !== 'elf') sp *= 1 + Math.max(0, Math.sin(globalT * 1.3 + u.phase)) * 0.6;
        t.position.x += u.dir * sp * dt;
        if ((trick === 'zigzag' || trick === 'all') && u.type === 'elf') t.position.z = LANES.elf.z + Math.sin(globalT * 2.2 + u.phase) * 1.6;
        if (u.type === 'santa') t.position.y = u.baseY + Math.sin(globalT * 1.4 + u.phase) * cfg.santaBob * 1.4;
        if ((trick === 'hop' || trick === 'all') && u.type === 'reindeer') t.position.y = Math.max(0, Math.sin(globalT * 3 + u.phase)) * 0.6;
        if (Math.abs(t.position.x) > 27) { scene.remove(t); targets.splice(i, 1); continue; }
      }
      animateTarget(t, globalT, dt);
    }

    // snowballs
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      stepBall(b, dt);
      let hit = false;
      for (const t of targets) {
        if (!t.userData.alive) continue;
        const info = TARGET_INFO[t.userData.type];
        const p = segHitsSphere(b.prev, b.mesh.position, targetCenter(t), info.radius * (t.userData.baseScale || 1) + 0.14);
        if (p) { onHit(t, b, p); hit = true; break; }
      }
      const p = b.mesh.position;
      if (hit || p.y < 0.05 || p.z < -70 || b.life > 5) {
        if (!hit) {
          if (p.y < 0.05) { burst(new THREE.Vector3(p.x, 0.1, p.z), 0xffffff, 8, 2.5, 0.28); sfx.miss(); }
          G.streak = 0;
        }
        scene.remove(b.mesh, b.trail); b.trail.geometry.dispose();
        balls.splice(i, 1);
        updateHUD();
      }
    }
    updateHUD();
  }

  // first-person camera: crisp follow of aim, no float
  const lookAmt = pointerIsTouch ? 0.35 : 0.55;
  camTarget.set(aim.x * lookAmt, aim.y * lookAmt * 0.8);
  camCur.lerp(camTarget, 1 - Math.exp(-dt * 18));
  camera.rotation.set(camCur.y * 0.45, -camCur.x * 0.6, 0, 'YXZ');
  if (shake > 0) { shake -= dt; camera.rotation.z += (Math.random() - 0.5) * shake * 0.3; camera.rotation.x += (Math.random() - 0.5) * shake * 0.2; }

  // crosshair
  const ch = $('crosshair');
  const portrait = window.innerHeight > window.innerWidth;
  let cx = (aim.x + 1) / 2 * window.innerWidth, cy = (-aim.y + 1) / 2 * window.innerHeight;
  ch.style.left = cx + 'px'; ch.style.top = cy + 'px';
  const pw = THREE.MathUtils.clamp(chargeT / 0.9, 0, 1);
  ch.querySelector('circle').style.strokeDashoffset = String(163.4 * (1 - (charging ? pw : 0)));
  ch.classList.toggle('curve', Math.abs(effectiveSpin()) > 0.25);
  ch.classList.toggle('golden', G.golden > 0);

  // hand animation
  handKick = Math.max(0, handKick - dt * 6);
  const bob = Math.sin(globalT * 1.6) * 0.006;
  hand.position.set(0.36 - (charging ? pw * 0.06 : 0), -0.36 + bob - (charging ? pw * 0.05 : 0) + handKick * 0.08, -0.8 + handKick * 0.12);
  hand.rotation.z = 0.1 + effectiveSpin() * 0.5;
  hand.rotation.x = 0.2 - handKick * 0.6;
  const held = hand.getObjectByName('heldBall');
  held.visible = G.balls > 0 || G.golden > 0;
  held.material = G.golden > 0 ? goldBallMat : ballMat;
  hand.visible = true;
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  globalT += dt;
  updateParticles(dt);

  if (G.mode === 'tree') {
    tree.update(dt, globalT);
    renderer.render(tree.scene, tree.camera);
    return;
  }
  world.update(dt, globalT, G.wind);
  if (G.mode === 'play') updatePlay(dt);
  else {
    // attract mode on menu: slow camera sway + demo targets strolling
    hand.visible = false;
    camera.rotation.set(-0.02, Math.sin(globalT * 0.15) * 0.12, 0, 'YXZ');
    if (G.mode === 'menu' || G.mode === 'end') updateAttract(dt);
  }
  renderer.render(scene, camera);
}

let attractTimer = 0;
function updateAttract(dt) {
  attractTimer -= dt;
  if (attractTimer <= 0 && targets.length < 5) {
    attractTimer = 2.2;
    const r = Math.random();
    spawnTarget(r < 0.5 ? 'elf' : r < 0.8 ? 'reindeer' : 'santa');
  }
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i], u = t.userData;
    if (u.falling) { t.position.y += u.vy * dt; if (t.position.y < 0.6) { scene.remove(t); targets.splice(i, 1); continue; } }
    else { t.position.x += u.dir * u.speed * 0.8 * dt; if (Math.abs(t.position.x) > 27) { scene.remove(t); targets.splice(i, 1); continue; } }
    animateTarget(t, globalT, dt);
  }
}

// ======================= boot =======================
G.coins = profile.coins || 0;
if (!profile.selectedLevel) profile.selectedLevel = profile.unlockedLevel;
goMenu();
fetchScores();
frame();

window.__proj = (t) => { const v = new THREE.Vector3(t.x, t.y, t.z).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (-v.y + 1) / 2 * innerHeight }; };
// debug/testing hook
window.__ss = { G, profile, targets, balls, startRound, endRound, get mode() { return G.mode; }, aim };
