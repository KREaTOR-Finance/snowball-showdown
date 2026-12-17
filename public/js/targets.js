import * as THREE from 'three';
import { starGeometry, glowRed } from './world.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const SKIN = mat(0xf2c9a3), ELF_GREEN = mat(0x2e9a4a), RED = mat(0xcf2436), WHITE = mat(0xf6f6f6);
const BROWN = mat(0x8a5a33), DARKBROWN = mat(0x5a371c), TAN = mat(0xd9b48a), BLACK = mat(0x1a1a1a);
const GOLD = mat(0xe8b93a, { metalness: 0.6, roughness: 0.3 });

function m(geo, material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = true; return o;
}

// Cane-striped texture for candy canes
function stripeTex() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 64);
  g.fillStyle = '#d7263d'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 32, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const STRIPE = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.35 });

export const TARGET_INFO = {
  elf: { points: 100, radius: 1.05, label: 'Elf' },
  reindeer: { points: 200, radius: 1.35, label: 'Reindeer' },
  santa: { points: 400, radius: 1.7, label: 'Santa' },
  gift: { points: 150, radius: 1.0, label: 'Gift', falling: true },
  candy: { points: 50, radius: 0.95, label: 'Candy Canes', falling: true },
  star: { points: 75, radius: 1.0, label: 'Golden Star', falling: true },
};

function elf(variant) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const tunic = variant ? mat(0xc9303f) : ELF_GREEN;
  const trim = variant ? ELF_GREEN : RED;
  // legs
  const legL = m(new THREE.CylinderGeometry(0.11, 0.1, 0.6, 8), trim, -0.17, 0.3, 0);
  const legR = m(new THREE.CylinderGeometry(0.11, 0.1, 0.6, 8), trim, 0.17, 0.3, 0);
  body.add(legL, legR);
  const shoeL = m(new THREE.SphereGeometry(0.16, 8, 6), BLACK, -0.17, 0.08, 0.08); shoeL.scale.set(1, 0.6, 1.6);
  const shoeR = shoeL.clone(); shoeR.position.x = 0.17; body.add(shoeL, shoeR);
  // tunic
  body.add(m(new THREE.CylinderGeometry(0.32, 0.46, 0.85, 12), tunic, 0, 1.0, 0));
  body.add(m(new THREE.CylinderGeometry(0.44, 0.46, 0.12, 12), BLACK, 0, 0.66, 0));
  body.add(m(new THREE.BoxGeometry(0.14, 0.12, 0.05), GOLD, 0, 0.66, 0.45));
  // arms
  const armL = m(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), tunic, -0.46, 1.05, 0); armL.rotation.z = 0.35;
  const armR = m(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), tunic, 0.46, 1.05, 0); armR.rotation.z = -0.35;
  body.add(armL, armR);
  body.add(m(new THREE.SphereGeometry(0.1, 8, 6), WHITE, -0.56, 0.78, 0), m(new THREE.SphereGeometry(0.1, 8, 6), WHITE, 0.56, 0.78, 0));
  // collar
  const collar = m(new THREE.TorusGeometry(0.24, 0.08, 6, 14), WHITE, 0, 1.42, 0); collar.rotation.x = Math.PI / 2; body.add(collar);
  // head
  body.add(m(new THREE.SphereGeometry(0.3, 16, 12), SKIN, 0, 1.68, 0));
  for (const s of [-1, 1]) {
    const ear = m(new THREE.ConeGeometry(0.07, 0.22, 6), SKIN, s * 0.31, 1.7, 0); ear.rotation.z = -s * 1.3; body.add(ear);
    body.add(m(new THREE.SphereGeometry(0.035, 6, 5), BLACK, s * 0.1, 1.72, 0.28));
    const cheek = m(new THREE.SphereGeometry(0.05, 6, 5), mat(0xf09a90), s * 0.18, 1.62, 0.24); body.add(cheek);
  }
  body.add(m(new THREE.SphereGeometry(0.05, 6, 5), mat(0xe08a70), 0, 1.66, 0.3));
  // hat
  const hatCol = variant ? ELF_GREEN : RED;
  body.add(m(new THREE.CylinderGeometry(0.33, 0.33, 0.12, 14), WHITE, 0, 1.93, 0));
  const hat = m(new THREE.ConeGeometry(0.31, 0.85, 12), hatCol, 0.12, 2.35, 0); hat.rotation.z = -0.35; body.add(hat);
  body.add(m(new THREE.SphereGeometry(0.12, 10, 8), WHITE, 0.3, 2.75, 0));
  g.userData = { body, legL, legR, armL, armR, center: new THREE.Vector3(0, 1.2, 0) };
  return g;
}

function reindeer() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const torso = m(new THREE.SphereGeometry(0.62, 16, 12), BROWN, 0, 1.25, 0); torso.scale.set(0.8, 0.8, 1.45); body.add(torso);
  const belly = m(new THREE.SphereGeometry(0.5, 12, 10), TAN, 0, 1.1, 0); belly.scale.set(0.75, 0.55, 1.3); body.add(belly);
  const legs = [];
  for (const [x, z] of [[-0.28, 0.55], [0.28, 0.55], [-0.28, -0.55], [0.28, -0.55]]) {
    const leg = new THREE.Group(); leg.position.set(x, 1.0, z);
    leg.add(m(new THREE.CylinderGeometry(0.09, 0.07, 1.0, 7), DARKBROWN, 0, -0.5, 0));
    leg.add(m(new THREE.CylinderGeometry(0.09, 0.1, 0.14, 7), BLACK, 0, -0.95, 0.02));
    body.add(leg); legs.push(leg);
  }
  // neck + head (facing direction of travel, rotated at runtime)
  const neck = m(new THREE.CylinderGeometry(0.2, 0.3, 0.8, 8), BROWN, 0, 1.85, 0.75); neck.rotation.x = 0.5; body.add(neck);
  const head = m(new THREE.SphereGeometry(0.34, 14, 10), BROWN, 0, 2.2, 1.05); head.scale.set(0.85, 0.85, 1.2); body.add(head);
  const snout = m(new THREE.SphereGeometry(0.22, 10, 8), TAN, 0, 2.1, 1.38); snout.scale.set(0.9, 0.8, 1); body.add(snout);
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 2.5 });
  body.add(m(new THREE.SphereGeometry(0.12, 10, 8), noseMat, 0, 2.1, 1.58));
  const noseGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowRed, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  noseGlow.scale.setScalar(0.9); noseGlow.position.set(0, 2.1, 1.58); body.add(noseGlow);
  for (const s of [-1, 1]) {
    body.add(m(new THREE.SphereGeometry(0.045, 6, 5), BLACK, s * 0.2, 2.3, 1.25));
    const ear = m(new THREE.SphereGeometry(0.16, 8, 6), BROWN, s * 0.32, 2.42, 0.92); ear.scale.set(1.3, 0.5, 0.7); ear.rotation.z = s * 0.4; body.add(ear);
    // antlers
    const ant = new THREE.Group(); ant.position.set(s * 0.16, 2.48, 0.95);
    const main = m(new THREE.CylinderGeometry(0.035, 0.05, 0.8, 6), TAN, s * 0.12, 0.38, 0); main.rotation.z = -s * 0.35; ant.add(main);
    const b1 = m(new THREE.CylinderGeometry(0.025, 0.035, 0.4, 5), TAN, s * 0.25, 0.5, 0.1); b1.rotation.z = -s * 1.1; ant.add(b1);
    const b2 = m(new THREE.CylinderGeometry(0.025, 0.035, 0.45, 5), TAN, s * 0.3, 0.78, -0.05); b2.rotation.x = 0.5; b2.rotation.z = -s * 0.6; ant.add(b2);
    const b3 = m(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 5), TAN, s * 0.05, 0.62, 0.15); b3.rotation.x = -0.9; ant.add(b3);
    body.add(ant);
  }
  const tail = m(new THREE.SphereGeometry(0.14, 8, 6), WHITE, 0, 1.5, -0.9); body.add(tail);
  // harness with bells
  const harness = m(new THREE.TorusGeometry(0.5, 0.06, 6, 16), RED, 0, 1.3, 0.35); harness.scale.set(0.95, 0.95, 1); body.add(harness);
  g.userData = { body, legs, noseMat, center: new THREE.Vector3(0, 1.35, 0) };
  return g;
}

function santa() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  // sleigh hull
  const hull = m(new THREE.SphereGeometry(1.3, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), RED, 0, 1.3, 0);
  hull.scale.set(0.85, 0.8, 1.5); body.add(hull);
  const inner = m(new THREE.SphereGeometry(1.2, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), mat(0x5a1420), 0, 1.32, 0);
  inner.scale.set(0.82, 0.75, 1.45); body.add(inner);
  const rim = m(new THREE.TorusGeometry(1.25, 0.08, 6, 28), GOLD, 0, 1.62, 0); rim.rotation.x = Math.PI / 2; rim.scale.set(0.86, 1.5, 1); body.add(rim);
  // front curl
  const curl = m(new THREE.TorusGeometry(0.45, 0.09, 6, 14, Math.PI * 1.2), GOLD, 0, 1.75, 1.75); curl.rotation.y = Math.PI / 2; body.add(curl);
  // runners
  for (const s of [-1, 1]) {
    const run = m(new THREE.BoxGeometry(0.08, 0.08, 3.0), GOLD, s * 0.75, 0.35, 0); body.add(run);
    const tip = m(new THREE.TorusGeometry(0.3, 0.04, 5, 10, Math.PI * 0.6), GOLD, s * 0.75, 0.62, 1.45); tip.rotation.y = Math.PI / 2; body.add(tip);
    body.add(m(new THREE.BoxGeometry(0.06, 0.6, 0.06), GOLD, s * 0.75, 0.65, -0.8), m(new THREE.BoxGeometry(0.06, 0.6, 0.06), GOLD, s * 0.75, 0.65, 0.7));
  }
  // gift sack in back
  const sack = m(new THREE.SphereGeometry(0.6, 12, 10), mat(0x8a6a3a), 0, 1.8, -1.1); sack.scale.set(1, 1.1, 0.9); body.add(sack);
  body.add(m(new THREE.BoxGeometry(0.45, 0.45, 0.45), mat(0x3f8f4f), 0.25, 2.35, -1.1), m(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat(0x3a6fc0), -0.3, 2.3, -1.2));
  // Santa
  const torso = m(new THREE.SphereGeometry(0.62, 14, 10), RED, 0, 2.0, 0.1); torso.scale.set(1, 1.05, 0.9); body.add(torso);
  const belt = m(new THREE.CylinderGeometry(0.6, 0.62, 0.16, 14), BLACK, 0, 1.75, 0.1); belt.scale.set(1, 1, 0.9); body.add(belt);
  body.add(m(new THREE.BoxGeometry(0.2, 0.18, 0.06), GOLD, 0, 1.75, 0.66));
  for (const s of [-1, 1]) {
    const arm = m(new THREE.CylinderGeometry(0.14, 0.16, 0.7, 8), RED, s * 0.6, 2.05, 0.35); arm.rotation.x = -1.0; arm.rotation.z = s * 0.3; body.add(arm);
    body.add(m(new THREE.SphereGeometry(0.15, 8, 6), BLACK, s * 0.68, 1.95, 0.68));
  }
  body.add(m(new THREE.TorusGeometry(0.34, 0.1, 6, 14), WHITE, 0, 2.5, 0.1).rotateX(Math.PI / 2));
  body.add(m(new THREE.SphereGeometry(0.4, 16, 12), SKIN, 0, 2.8, 0.1));
  const beard = m(new THREE.SphereGeometry(0.36, 12, 10), WHITE, 0, 2.62, 0.28); beard.scale.set(1, 1.25, 0.75); body.add(beard);
  body.add(m(new THREE.SphereGeometry(0.12, 8, 6), WHITE, 0, 2.86, 0.42));
  body.add(m(new THREE.SphereGeometry(0.08, 8, 6), mat(0xee9a86), 0, 2.8, 0.5));
  for (const s of [-1, 1]) body.add(m(new THREE.SphereGeometry(0.04, 6, 5), BLACK, s * 0.13, 2.92, 0.46));
  body.add(m(new THREE.CylinderGeometry(0.43, 0.43, 0.14, 14), WHITE, 0, 3.08, 0.1));
  const hat = m(new THREE.ConeGeometry(0.4, 0.95, 12), RED, -0.15, 3.5, -0.05); hat.rotation.z = 0.4; body.add(hat);
  body.add(m(new THREE.SphereGeometry(0.15, 10, 8), WHITE, -0.42, 3.92, -0.1));
  g.userData = { body, center: new THREE.Vector3(0, 2.0, 0) };
  return g;
}

function parachute(color1, color2) {
  const grp = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: color1, roughness: 0.6, side: THREE.DoubleSide }));
  canopy.scale.set(1, 0.75, 1); canopy.castShadow = true; grp.add(canopy);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.06, 6, 20), new THREE.MeshStandardMaterial({ color: color2 }));
  band.rotation.x = Math.PI / 2; grp.add(band);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), new THREE.Vector3(0, -1.5, 0)]);
    grp.add(new THREE.Line(geo, lineMat));
  }
  grp.position.y = 1.6;
  return grp;
}

function gift() {
  const g = new THREE.Group();
  const cols = [[0xd7263d, 0xffd24a], [0x2f7fd1, 0xf4f4f4], [0x2f9e4f, 0xe23b4a], [0x8e44ad, 0xffd24a]];
  const [c, r] = cols[Math.floor(Math.random() * cols.length)];
  const box = m(new THREE.BoxGeometry(1.1, 1.0, 1.1), mat(c, { roughness: 0.45 }), 0, 0, 0); g.add(box);
  const rib = mat(r, { metalness: 0.3, roughness: 0.35 });
  g.add(m(new THREE.BoxGeometry(1.13, 1.03, 0.2), rib), m(new THREE.BoxGeometry(0.2, 1.03, 1.13), rib));
  for (const s of [-1, 1]) { const loop = m(new THREE.TorusGeometry(0.2, 0.06, 6, 12), rib, s * 0.18, 0.62, 0); loop.rotation.y = Math.PI / 2; loop.rotation.x = s * 0.5; g.add(loop); }
  g.add(parachute(0xf7f1e3, 0xd7263d));
  g.userData = { center: new THREE.Vector3(0, 0, 0) };
  return g;
}

function candy() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    const stick = m(new THREE.CylinderGeometry(0.11, 0.11, 1.2, 10), STRIPE, 0, 0, 0); c.add(stick);
    const hook = m(new THREE.TorusGeometry(0.24, 0.11, 8, 12, Math.PI), STRIPE, 0.24, 0.6, 0); c.add(hook);
    c.rotation.z = (i - 1) * 0.45; c.position.x = (i - 1) * 0.3; c.rotation.y = i * 0.8;
    g.add(c);
  }
  const band = m(new THREE.TorusGeometry(0.42, 0.07, 6, 14), RED, 0, 0, 0); band.rotation.x = Math.PI / 2; g.add(band);
  g.add(parachute(0xd7263d, 0xffffff));
  g.userData = { center: new THREE.Vector3(0, 0, 0) };
  return g;
}

function starItem() {
  const g = new THREE.Group();
  const s = m(starGeometry(0.75, 0.32, 5), new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb000, emissiveIntensity: 1.4, metalness: 0.5, roughness: 0.25 }));
  g.add(s);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffd870, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(2.6); g.add(glow);
  g.add(parachute(0xffd24a, 0xffffff));
  g.userData = { center: new THREE.Vector3(0, 0, 0), spin: s };
  return g;
}

export function createTarget(type) {
  let g;
  if (type === 'elf') g = elf(Math.random() < 0.4);
  else if (type === 'reindeer') g = reindeer();
  else if (type === 'santa') g = santa();
  else if (type === 'gift') g = gift();
  else if (type === 'candy') g = candy();
  else g = starItem();
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.type = type;
  g.userData.baseScale = TARGET_INFO[type].falling ? 1.25 : 1.4;
  g.scale.setScalar(g.userData.baseScale);
  return g;
}

// Per-frame animation for a target. t: global time, phase: per-target offset.
export function animateTarget(target, t, dt) {
  const u = target.userData, type = u.type;
  const ph = u.phase || 0;
  if (type === 'elf') {
    const w = t * 11 + ph;
    u.legL.rotation.x = Math.sin(w) * 0.7; u.legR.rotation.x = -Math.sin(w) * 0.7;
    u.armL.rotation.x = -Math.sin(w) * 0.6; u.armR.rotation.x = Math.sin(w) * 0.6;
    u.body.position.y = Math.abs(Math.sin(w)) * 0.12;
    u.body.rotation.z = Math.sin(w) * 0.05;
  } else if (type === 'reindeer') {
    const w = t * 9 + ph;
    u.legs.forEach((l, i) => { l.rotation.x = Math.sin(w + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.4) * 0.75; });
    u.body.position.y = Math.max(0, Math.sin(w)) * 0.35;
    u.noseMat.emissiveIntensity = 2.2 + Math.sin(t * 6 + ph) * 0.8;
  } else if (type === 'santa') {
    u.body.position.y = Math.sin(t * 2.2 + ph) * 0.25;
    u.body.rotation.z = Math.sin(t * 1.7 + ph) * 0.05;
  } else {
    target.rotation.y += dt * 0.8;
    target.rotation.z = Math.sin(t * 1.8 + ph) * 0.12;
    if (u.spin) u.spin.rotation.y += dt * 2.5;
  }
}
