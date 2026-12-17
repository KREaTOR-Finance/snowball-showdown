import * as THREE from 'three';
import { starGeometry, snowTex, glowWarm, makeSnowfall } from './world.js';
import { iconDataURL } from './icons.js';
import { LEVELS } from './levels.js';

// Renders the 3D Christmas Tree progression board into the shared renderer.
export class TreeBoard {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    const s = this.scene;
    s.fog = new THREE.FogExp2(0x141a3a, 0.012);
    s.background = new THREE.Color(0x0d1230);
    s.add(new THREE.HemisphereLight(0x9fb4ff, 0x3a3a55, 0.8));
    const key = new THREE.DirectionalLight(0xdfe8ff, 1.6); key.position.set(6, 14, 10);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -8, right: 8, top: 14, bottom: -4, near: 1, far: 50 });
    s.add(key);
    const warm = new THREE.PointLight(0xffb35a, 25, 30, 1.5); warm.position.set(-4, 5, 6); s.add(warm);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);

    // trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 2.2, 10), new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.9 }));
    trunk.position.y = 1.1; trunk.castShadow = true; s.add(trunk);
    // foliage tiers
    const pine = new THREE.MeshStandardMaterial({ color: 0x1f5a38, roughness: 0.85 });
    const snowCap = new THREE.MeshStandardMaterial({ color: 0xe8eef9, roughness: 0.9 });
    const tiers = [[4.2, 3.6, 2.4], [3.5, 3.4, 4.6], [2.8, 3.2, 6.7], [2.0, 2.9, 8.6], [1.2, 2.4, 10.2]];
    for (const [r, h, y] of tiers) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), pine); c.position.y = y; c.castShadow = true; c.receiveShadow = true; s.add(c);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.42, 14), snowCap); cap.position.y = y + h * 0.33; s.add(cap);
    }
    // garland spiral
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, a = t * Math.PI * 2 * 4.2, y = 1.6 + t * 9.2, r = 4.3 * (1 - t * 0.86) + 0.15;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    s.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.07, 6), new THREE.MeshStandardMaterial({ color: 0xc9a23a, metalness: 0.5, roughness: 0.4 })));

    // ornaments scattered
    const cols = [0xd7263d, 0x3a78d6, 0xe0b341, 0xd65aa8, 0xc0c8d8];
    for (let i = 0; i < 70; i++) {
      const t = Math.random(), a = Math.random() * Math.PI * 2, y = 1.5 + t * 9.0, r = 4.0 * (1 - t * 0.85) + 0.05;
      const c = cols[i % cols.length];
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.16 + Math.random() * 0.08, 10, 8), new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.25 }));
      o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); s.add(o);
    }
    // twinkle lights
    this.lights = [];
    for (let i = 0; i < 60; i++) {
      const t = i / 60, a = t * Math.PI * 2 * 5 + 1, y = 1.7 + t * 9.0, r = 4.1 * (1 - t * 0.85) + 0.1;
      const c = [0xff5a5a, 0xffd24a, 0x5dff8a, 0x6cc0ff][i % 4];
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshBasicMaterial({ color: c }));
      b.position.set(Math.cos(a) * r, y, Math.sin(a) * r); s.add(b); this.lights.push(b);
    }

    // presents at base
    const pcols = [0xd7263d, 0x2f7fd1, 0x2f9e4f, 0x8e44ad];
    [[-2.4, 1.4, 0], [2.2, -1.6, 1], [-1.2, -2.4, 2], [2.8, 1.2, 3], [0.6, 2.8, 1]].forEach(([x, z, i], k) => {
      const sz = 0.6 + (k % 3) * 0.2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.8, sz), new THREE.MeshStandardMaterial({ color: pcols[i], roughness: 0.45 }));
      b.position.set(x, sz * 0.4, z); b.rotation.y = k; b.castShadow = true; s.add(b);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.02, sz * 0.82, sz * 0.2), new THREE.MeshStandardMaterial({ color: 0xffd24a, metalness: 0.4 }));
      rib.position.copy(b.position); rib.rotation.y = k; s.add(rib);
    });

    // level nodes spiraling up the front
    this.nodes = [];
    this.nodeHeights = [1.9, 3.6, 5.3, 7.0, 8.6, 10.1];
    LEVELS.forEach((lv, i) => {
      const a = Math.PI / 2 + (i - 2.5) * 0.42; // spread across the front
      const y = this.nodeHeights[i];
      const r = 4.3 * (1 - ((y - 1.6) / 9.2) * 0.86) + 0.55;
      const pos = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const grp = new THREE.Group(); grp.position.copy(pos);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 14), new THREE.MeshStandardMaterial({ color: 0x8a1d2a, metalness: 0.5, roughness: 0.25 }));
      ball.castShadow = true; grp.add(ball);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3 }));
      cap.position.y = 0.52; grp.add(cap);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      glow.scale.setScalar(2.6); grp.add(glow);
      const label = makeLabel(lv.n + ' · ' + lv.name);
      label.position.set(0, -0.85, 0); grp.add(label);
      s.add(grp);
      this.nodes.push({ grp, ball, glow, label, pos, level: lv.n });
    });

    // star on top
    this.star = new THREE.Mesh(starGeometry(1.0, 0.42, 5), new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb000, emissiveIntensity: 1.6, metalness: 0.5, roughness: 0.25 }));
    this.star.position.y = 12.2; s.add(this.star);
    this.starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    this.starGlow.scale.setScalar(4.5); this.starGlow.position.y = 12.2; s.add(this.starGlow);

    // player marker (profile icon sprite)
    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.marker.scale.set(1.25, 1.25, 1); this.marker.renderOrder = 10; s.add(this.marker);
    this.markerRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, color: 0xfff0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
    this.markerRing.scale.setScalar(2.2); s.add(this.markerRing);
    this.markerIcon = null;

    this.snow = makeSnowfall(700); s.add(this.snow);
    this.unlocked = 1; this.current = 1;
    this.loader = new THREE.TextureLoader();
  }

  setProgress(unlocked, current, icon) {
    this.unlocked = unlocked; this.current = current;
    this.nodes.forEach((n) => {
      const open = n.level <= unlocked;
      n.ball.material.color.set(open ? (n.level === current ? 0xffd24a : 0xd7263d) : 0x4a4f66);
      n.ball.material.metalness = open ? 0.6 : 0.2;
      n.ball.material.emissive.set(open ? (n.level === current ? 0x8a6a10 : 0x4a0810) : 0x000000);
      n.glow.material.opacity = open ? 0.85 : 0;
      n.label.material.opacity = open ? 1 : 0.55;
    });
    const summit = unlocked >= 6;
    this.star.material.emissiveIntensity = summit ? 2.6 : 0.7;
    this.starGlow.material.opacity = summit ? 1 : 0.35;
    if (icon !== this.markerIcon) {
      this.markerIcon = icon;
      this.loader.load(iconDataURL(icon), (t) => { t.colorSpace = THREE.SRGBColorSpace; this.marker.material.map = t; this.marker.material.needsUpdate = true; });
    }
  }

  resize(w, h) {
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // portrait: pull back so the whole tree fits
    const portrait = h > w * 1.1;
    this.dist = portrait ? 27 : 21;
  }

  update(dt, t) {
    this.star.rotation.y = t * 0.9;
    this.snow.userData.update(dt, t, 0);
    this.lights.forEach((b, i) => { b.visible = Math.sin(t * 3 + i * 1.3) > -0.6; });
    // gentle orbit
    const a = Math.sin(t * 0.12) * 0.35;
    const d = this.dist || 21;
    this.camera.position.set(Math.sin(a) * d, 7.2, Math.cos(a) * d);
    // desktop: list sits on the right, so frame the tree left of centre; portrait: list sits at the bottom, frame tree higher
    const portrait = this.camera.aspect < 0.9;
    const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    const look = new THREE.Vector3(0, portrait ? 4.6 : 6.4, 0).addScaledVector(right, portrait ? 0 : 2.6);
    this.camera.lookAt(look);
    // marker floats beside current node, on the camera side
    const n = this.nodes[Math.max(0, Math.min(5, this.current - 1))];
    const bob = Math.sin(t * 2.2) * 0.12;
    const side = new THREE.Vector3().subVectors(this.camera.position, n.pos).setY(0).normalize();
    const mp = n.pos.clone().add(side.multiplyScalar(1.0)).add(new THREE.Vector3(0, 0.95 + bob, 0));
    this.marker.position.copy(mp); this.markerRing.position.copy(mp);
    n.grp.scale.setScalar(1 + Math.sin(t * 3) * 0.04);
  }
}

function makeLabel(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'bold 44px Georgia, "Times New Roman", serif';
  const w = Math.min(500, g.measureText(text).width + 48);
  g.fillStyle = 'rgba(10,14,36,.82)';
  roundRect(g, (512 - w) / 2, 10, w, 76, 22); g.fill();
  g.strokeStyle = 'rgba(255,214,120,.8)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#fff4d6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(3.4, 0.64, 1);
  return s;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
