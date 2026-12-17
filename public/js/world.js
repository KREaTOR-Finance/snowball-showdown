import * as THREE from 'three';

// ---------- canvas textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

export const snowTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e9eef8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const v = 200 + Math.random() * 55;
    g.fillStyle = 'rgba(' + v + ',' + (v + 4) + ',255,' + (0.15 + Math.random() * 0.35) + ')';
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(170,190,225,' + (0.05 + Math.random() * 0.08) + ')';
    g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 4 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill();
  }
}, [24, 24]);

const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a3a22'; g.fillRect(0, 0, w, h);
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    g.fillStyle = r % 2 ? '#6a452a' : '#5e3d25';
    g.fillRect(0, r * rh + 1, w, rh - 2);
    g.strokeStyle = 'rgba(30,15,8,.55)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, r * rh); g.lineTo(w, r * rh); g.stroke();
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = 'rgba(40,22,10,.25)'; g.lineWidth = 1;
      g.beginPath(); const y = r * rh + 4 + Math.random() * (rh - 6);
      g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 3, w * .6, y - 3, w, y); g.stroke();
    }
  }
}, [3, 2]);

function glowTexture(color) {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, color); grd.addColorStop(0.35, color.replace('1)', '0.45)')); grd.addColorStop(1, color.replace('1)', '0)'));
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}
export const glowWarm = glowTexture('rgba(255,200,110,1)');
export const glowWhite = glowTexture('rgba(255,255,255,1)');
export const glowCyan = glowTexture('rgba(140,230,255,1)');
export const glowRed = glowTexture('rgba(255,60,60,1)');

const flakeTex = canvasTex(32, 32, (g) => {
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,.7)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
});

// ---------- materials ----------
const M = {
  snow: new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.95, metalness: 0 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.8 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.95 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x1f4d33, roughness: 0.9 }),
  pineSnow: new THREE.MeshStandardMaterial({ color: 0xe6edf8, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x3b2a2a, roughness: 0.9 }),
  window: new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffa83a, emissiveIntensity: 1.6, roughness: 0.4 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x6d6a70, roughness: 1 }),
};

function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  return m;
}

// ---------- scenery ----------
function pineTree(scale = 1, snowy = true) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.2, 7), M.trunk, 0, 0.6, 0));
  const tiers = [[1.9, 2.2, 1.6], [1.5, 2.0, 2.9], [1.05, 1.8, 4.1]];
  for (const [r, h, y] of tiers) {
    g.add(mesh(new THREE.ConeGeometry(r, h, 9), M.pine, 0, y, 0));
    if (snowy) {
      const s = mesh(new THREE.ConeGeometry(r * 0.72, h * 0.5, 9), M.pineSnow, 0, y + h * 0.3, 0, false);
      g.add(s);
    }
  }
  g.scale.setScalar(scale);
  return g;
}

function hill(r, x, z, sx = 1, color = 0xdde5f3) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  m.position.set(x, -r * 0.62, z); m.scale.set(sx, 0.55, 1); m.receiveShadow = true;
  return m;
}

function lodge() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(16, 6, 7), M.wood, 0, 3, 0);
  g.add(body);
  // roof: triangular prism via extruded shape
  const shape = new THREE.Shape(); shape.moveTo(-9.2, 0); shape.lineTo(9.2, 0); shape.lineTo(0, 4.6); shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 8.6, bevelEnabled: false });
  const roof = mesh(roofGeo, M.roof, 0, 6, -4.3); g.add(roof);
  const snowShape = new THREE.Shape(); snowShape.moveTo(-9.3, 0.05); snowShape.lineTo(9.3, 0.05); snowShape.lineTo(0, 4.75); snowShape.closePath();
  const snowRoof = new THREE.Mesh(new THREE.ExtrudeGeometry(snowShape, { depth: 8.8, bevelEnabled: false }), M.pineSnow);
  snowRoof.position.set(0, 6.18, -4.4); snowRoof.scale.set(1, 1, 1); g.add(snowRoof);
  // chimney
  g.add(mesh(new THREE.BoxGeometry(1.4, 3.6, 1.4), M.stone, 5, 8.4, -1));
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.3, 1.7), M.pineSnow, 5, 10.3, -1, false));
  // door
  const door = mesh(new THREE.BoxGeometry(2.2, 3.6, 0.2), M.darkWood, 0, 1.8, 3.55, false); g.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.14, 8, 20), new THREE.MeshStandardMaterial({ color: 0x2a6b3a }));
  wreath.position.set(0, 2.5, 3.7); g.add(wreath);
  const bow = mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc4262e }), 0, 2.0, 3.8, false); g.add(bow);
  // windows
  for (const x of [-5.6, -2.9, 2.9, 5.6]) {
    g.add(mesh(new THREE.BoxGeometry(1.8, 2.0, 0.15), M.window, x, 3.2, 3.55, false));
    g.add(mesh(new THREE.BoxGeometry(0.12, 2.0, 0.2), M.darkWood, x, 3.2, 3.6, false));
    g.add(mesh(new THREE.BoxGeometry(1.8, 0.12, 0.2), M.darkWood, x, 3.2, 3.6, false));
    g.add(mesh(new THREE.BoxGeometry(2.1, 0.18, 0.4), M.pineSnow, x, 2.15, 3.6, false));
  }
  // porch posts + garland
  for (const x of [-7.6, 7.6]) g.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8), M.darkWood, x, 1.6, 5.2));
  const sign = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#3a2414'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e0b341'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffe9b0'; c.font = 'bold 64px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('NORTH POLE', w / 2, h / 2 + 4);
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 }));
  signMesh.position.set(0, 5.0, 3.6); g.add(signMesh);
  return g;
}

function lantern(x, z) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), new THREE.MeshStandardMaterial({ color: 0x1c1c22, metalness: 0.6, roughness: 0.4 }), 0, 1.6, 0));
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.45), new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffa63a, emissiveIntensity: 2.2 }));
  lamp.position.y = 3.35; g.add(lamp);
  g.add(mesh(new THREE.ConeGeometry(0.4, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0x1c1c22 }), 0, 3.8, 0, false));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWarm, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
  glow.scale.setScalar(3.2); glow.position.y = 3.35; g.add(glow);
  const light = new THREE.PointLight(0xffb45a, 18, 16, 1.6); light.position.y = 3.3; g.add(light);
  g.position.set(x, 0, z);
  return g;
}

function stringLights(points, count = 40) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.025, 5), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  g.add(tube);
  const colors = [0xff4d4d, 0xffd24a, 0x5dff8a, 0x5db8ff, 0xff8ad8, 0xffa64d];
  const bulbs = [];
  for (let i = 0; i < count; i++) {
    const p = curve.getPoint((i + 0.5) / count);
    const col = colors[i % colors.length];
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.4 }));
    b.position.copy(p); b.position.y -= 0.16; g.add(b);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWhite, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 }));
    s.scale.setScalar(0.9); s.position.copy(b.position); g.add(s);
    bulbs.push(b);
  }
  g.userData.bulbs = bulbs;
  return g;
}

function skyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'varying vec3 vP;',
      'void main(){',
      '  float h = normalize(vP).y;',
      '  vec3 top = vec3(0.015, 0.03, 0.10);',
      '  vec3 mid = vec3(0.08, 0.13, 0.32);',
      '  vec3 hor = vec3(0.36, 0.30, 0.52);',
      '  vec3 glow = vec3(0.62, 0.40, 0.42);',
      '  vec3 c = mix(hor, mid, smoothstep(0.0, 0.28, h));',
      '  c = mix(c, top, smoothstep(0.25, 0.8, h));',
      '  c = mix(glow, c, smoothstep(-0.05, 0.10, h));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'].join('\n'),
  });
  return new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
}

function stars() {
  const n = 1400, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, y = 0.06 + Math.random() * 0.94, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380], i * 3);
    const b = 0.55 + Math.random() * 0.45, warm = Math.random() < 0.2;
    col.set(warm ? [b, b * 0.9, b * 0.7] : [b * 0.85, b * 0.9, b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, map: flakeTex, transparent: true, depthWrite: false, sizeAttenuation: false, fog: false }));
}

export function makeSnowfall(count = 1600) {
  const pos = new Float32Array(count * 3);
  const speeds = new Float32Array(count), phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * 90, Math.random() * 30, -Math.random() * 80 + 8], i * 3);
    speeds[i] = 0.8 + Math.random() * 1.4; phase[i] = Math.random() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: flakeTex, transparent: true, depthWrite: false, opacity: 0.9 }));
  pts.frustumCulled = false;
  pts.userData.update = (dt, t, wind) => {
    const p = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      p[i * 3 + 1] -= speeds[i] * dt;
      p[i * 3] += (Math.sin(t * 0.7 + phase[i]) * 0.35 + wind * 0.8) * dt;
      if (p[i * 3 + 1] < 0) { p[i * 3 + 1] = 28 + Math.random() * 3; p[i * 3] = (Math.random() - 0.5) * 90; }
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

export function buildWorld(scene) {
  scene.fog = new THREE.FogExp2(0x2a2f55, 0.0115);
  scene.add(skyDome());
  scene.add(stars());

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.snow);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // hills
  scene.add(hill(40, -60, -110, 1.6));
  scene.add(hill(55, 30, -140, 1.8, 0xd2dbee));
  scene.add(hill(35, 90, -100, 1.4));
  scene.add(hill(30, -110, -80, 1.3, 0xc9d4ea));

  // lodge backdrop
  const lg = lodge(); lg.position.set(0, 0, -50); scene.add(lg);

  // pines
  const spots = [[-14, -46, 1.3], [-20, -42, 1.0], [15, -45, 1.25], [21, -40, 1.0], [-27, -36, 1.2], [28, -34, 1.1],
    [-34, -50, 1.6], [36, -52, 1.5], [-9, -56, 1.1], [10, -57, 1.2], [-42, -30, 1.0], [44, -28, 1.0], [-24, -60, 1.7], [25, -62, 1.6]];
  for (const [x, z, s] of spots) { const t = pineTree(s); t.position.set(x, 0, z); t.rotation.y = Math.random() * 6; scene.add(t); }

  // decorated hero tree to the side of the lodge
  const hero = pineTree(2.0, true); hero.position.set(-17, 0, -40); scene.add(hero);
  const ornCols = [0xff3b3b, 0xffd24a, 0x4aa3ff, 0xff7ad9];
  for (let i = 0; i < 26; i++) {
    const y = 2.2 + Math.random() * 6.5, r = (9.2 - y) * 0.42 + 0.3, a = Math.random() * 6.28;
    const c = ornCols[i % 4];
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.3 }));
    o.position.set(-17 + Math.cos(a) * r, y, -40 + Math.sin(a) * r); scene.add(o);
  }
  const heroStar = new THREE.Mesh(starGeometry(0.8, 0.34, 5), new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffb820, emissiveIntensity: 1.8 }));
  heroStar.position.set(-17, 12.2, -40); scene.add(heroStar);

  // lanterns
  for (const [x, z] of [[-11, -12], [11, -12], [-16, -26], [16, -26]]) scene.add(lantern(x, z));

  // string lights
  const strings = [];
  strings.push(stringLights([new THREE.Vector3(-11, 3.9, -12), new THREE.Vector3(0, 2.6, -19), new THREE.Vector3(11, 3.9, -12)], 26));
  strings.push(stringLights([new THREE.Vector3(-16, 3.9, -26), new THREE.Vector3(-24, 3.2, -36), new THREE.Vector3(-17, 6, -40)], 22));
  strings.push(stringLights([new THREE.Vector3(16, 3.9, -26), new THREE.Vector3(12, 5.6, -46), new THREE.Vector3(8, 6.2, -46.4)], 24));
  strings.push(stringLights([new THREE.Vector3(-8, 6.2, -46.4), new THREE.Vector3(0, 4.9, -46.2), new THREE.Vector3(8, 6.2, -46.4)], 20));
  strings.forEach((s) => scene.add(s));

  // fence posts with garland near lanes (subtle depth cue)
  const postMat = M.darkWood;
  for (let x = -30; x <= 30; x += 6) {
    const p = mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 6), postMat, x, 0.55, -36.5); scene.add(p);
    const cap = mesh(new THREE.SphereGeometry(0.14, 8, 6), M.pineSnow, x, 1.12, -36.5, false); scene.add(cap);
  }

  // lighting
  scene.add(new THREE.HemisphereLight(0x8fa6e6, 0x4a5580, 0.75));
  const moon = new THREE.DirectionalLight(0xc9dcff, 1.7);
  moon.position.set(-18, 30, -28);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 1, far: 120 });
  moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03;
  scene.add(moon);
  const fill = new THREE.DirectionalLight(0xffc79a, 0.35); fill.position.set(10, 8, 14); scene.add(fill);

  // moon disc
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xf2f6ff, fog: false }));
  moonDisc.position.set(-70, 85, -300); moonDisc.lookAt(0, 0, 0); scene.add(moonDisc);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowWhite, color: 0xa9c4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false }));
  moonGlow.scale.setScalar(60); moonGlow.position.copy(moonDisc.position); scene.add(moonGlow);

  const snow = makeSnowfall(window.innerWidth < 700 ? 900 : 1800);
  scene.add(snow);

  let lt = 0;
  return {
    snow, strings,
    update(dt, t, wind) {
      snow.userData.update(dt, t, wind);
      lt += dt;
      if (lt > 0.12) {
        lt = 0;
        for (const s of strings) s.userData.bulbs.forEach((b, i) => {
          b.material.emissiveIntensity = 1.8 + Math.sin(t * 3 + i * 0.9) * 0.8;
        });
      }
      heroStar.rotation.y = t * 0.8;
    },
  };
}

export function starGeometry(outer, inner, points = 5) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner, a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: outer * 0.25, bevelEnabled: true, bevelSize: outer * 0.05, bevelThickness: outer * 0.05, bevelSegments: 1 });
  geo.center();
  return geo;
}
