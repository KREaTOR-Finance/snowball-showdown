// Crisp inline-SVG cosmetic profile icons. Each returns an <svg> string.
const S = (inner, bg1, bg2) =>
  '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<defs><radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="' + bg1 + '"/><stop offset="1" stop-color="' + bg2 + '"/></radialGradient></defs>' +
  '<circle cx="32" cy="32" r="31" fill="url(#g)" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>' + inner + '</svg>';

export const ICONS = {
  elf: { name: 'Elf Hat', unlock: null, svg: S(
    '<ellipse cx="32" cy="50" rx="15" ry="11" fill="#f6cfa8"/>' +
    '<circle cx="26" cy="49" r="1.8" fill="#2b1d14"/><circle cx="38" cy="49" r="1.8" fill="#2b1d14"/>' +
    '<path d="M27 55 q5 4 10 0" stroke="#b5563a" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="21" cy="53" rx="2.5" ry="1.5" fill="#f2a3a0" opacity=".7"/><ellipse cx="43" cy="53" rx="2.5" ry="1.5" fill="#f2a3a0" opacity=".7"/>' +
    '<path d="M17 44 L16 30 Q18 10 46 8 Q40 20 48 40 Z" fill="#2f9e4f"/>' +
    '<path d="M16 36 L48 33 L49 42 L16 45 Z" fill="#d7263d"/>' +
    '<circle cx="47" cy="8" r="5" fill="#fff8e7"/>' +
    '<path d="M15 44 l2 3 l-3 1 z" fill="#f6cfa8"/><path d="M49 41 l-2 3 l3 1 z" fill="#f6cfa8"/>',
    '#3b6fb6', '#1b2f5c') },
  reindeer: { name: 'Reindeer', unlock: null, svg: S(
    '<path d="M22 24 L18 12 M18 12 L12 14 M18 12 L17 5 M22 24 L25 15 M40 24 L44 12 M44 12 L50 14 M44 12 L45 5 M40 24 L37 15" stroke="#6b4423" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="17" cy="32" rx="7" ry="4" fill="#8a5a33" transform="rotate(-25 17 32)"/><ellipse cx="47" cy="32" rx="7" ry="4" fill="#8a5a33" transform="rotate(25 47 32)"/>' +
    '<ellipse cx="32" cy="38" rx="14" ry="15" fill="#9c6638"/>' +
    '<ellipse cx="32" cy="47" rx="8" ry="6" fill="#d9b48a"/>' +
    '<circle cx="26" cy="36" r="2.2" fill="#1d120b"/><circle cx="38" cy="36" r="2.2" fill="#1d120b"/>' +
    '<circle cx="26.7" cy="35.3" r=".8" fill="#fff"/><circle cx="38.7" cy="35.3" r=".8" fill="#fff"/>' +
    '<circle cx="32" cy="46" r="4" fill="#ff2b2b"/><circle cx="30.7" cy="44.7" r="1.3" fill="#ffb3b3"/>',
    '#2f7a5a', '#123b2e') },
  santa: { name: 'Santa', unlock: null, svg: S(
    '<circle cx="32" cy="40" r="16" fill="#f7d3b0"/>' +
    '<path d="M17 38 Q18 58 32 59 Q46 58 47 38 Q42 46 32 45 Q22 46 17 38Z" fill="#fbfbfb"/>' +
    '<path d="M24 40 Q32 44 40 40 Q38 47 32 47 Q26 47 24 40Z" fill="#fff"/>' +
    '<circle cx="26" cy="36" r="1.9" fill="#2b1d14"/><circle cx="38" cy="36" r="1.9" fill="#2b1d14"/>' +
    '<circle cx="32" cy="41" r="2.6" fill="#f0a48e"/>' +
    '<path d="M15 30 Q18 10 38 8 Q52 8 52 18 L50 30 Z" fill="#d7263d"/>' +
    '<rect x="14" y="27" width="36" height="7" rx="3.5" fill="#fbfbfb"/>' +
    '<circle cx="52" cy="19" r="4.5" fill="#fbfbfb"/>',
    '#b8323f', '#5a1420') },
  snowman: { name: 'Snowman', unlock: null, svg: S(
    '<circle cx="32" cy="46" r="14" fill="#f4f8ff"/><circle cx="32" cy="29" r="10.5" fill="#f8fbff"/>' +
    '<rect x="22" y="8" width="20" height="12" rx="1.5" fill="#1d2333"/><rect x="19" y="18" width="26" height="3.5" rx="1.5" fill="#1d2333"/>' +
    '<rect x="22" y="15" width="20" height="2.5" fill="#c4262e"/>' +
    '<circle cx="28.5" cy="27" r="1.6" fill="#1d120b"/><circle cx="35.5" cy="27" r="1.6" fill="#1d120b"/>' +
    '<path d="M32 30 L41 32.5 L32 34 Z" fill="#f08a24"/>' +
    '<path d="M20 40 Q32 45 44 40 L44 44 Q32 49 20 44Z" fill="#c4262e"/><path d="M40 43 l5 12 l-4 1 l-4 -11z" fill="#c4262e"/>' +
    '<circle cx="32" cy="44" r="1.4" fill="#222"/><circle cx="32" cy="50" r="1.4" fill="#222"/>',
    '#4a7fb8', '#1f3d6b') },
  gingerbread: { name: 'Gingerbread', unlock: null, svg: S(
    '<circle cx="32" cy="18" r="9" fill="#b5713a"/>' +
    '<path d="M25 27 h14 l3 12 l9 3 a3 3 0 0 1 -2 6 l-9 -3 v9 a3 3 0 0 1 -6 0 v-9 l-9 3 a3 3 0 0 1 -2 -6 l9 -3 z" fill="#b5713a"/>' +
    '<circle cx="29" cy="17" r="1.4" fill="#fff"/><circle cx="35" cy="17" r="1.4" fill="#fff"/>' +
    '<path d="M29 21 q3 3 6 0" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
    '<path d="M25 28 q7 5 14 0" stroke="#fff" stroke-width="1.5" fill="none"/>' +
    '<circle cx="32" cy="34" r="2" fill="#d7263d"/><circle cx="32" cy="40" r="2" fill="#2f9e4f"/>' +
    '<path d="M14 42 l3 -2 M47 42 l3 -2" stroke="#fff" stroke-width="1.4"/>',
    '#c98b4b', '#6b3d1c') },
  penguin: { name: 'Penguin', unlock: null, svg: S(
    '<ellipse cx="32" cy="38" rx="16" ry="19" fill="#1c2233"/>' +
    '<ellipse cx="32" cy="42" rx="10.5" ry="13" fill="#f6f8ff"/>' +
    '<ellipse cx="15" cy="40" rx="4" ry="11" fill="#1c2233" transform="rotate(15 15 40)"/><ellipse cx="49" cy="40" rx="4" ry="11" fill="#1c2233" transform="rotate(-15 49 40)"/>' +
    '<circle cx="27" cy="30" r="2.2" fill="#111"/><circle cx="37" cy="30" r="2.2" fill="#111"/>' +
    '<circle cx="27.7" cy="29.3" r=".8" fill="#fff"/><circle cx="37.7" cy="29.3" r=".8" fill="#fff"/>' +
    '<path d="M28 34 L36 34 L32 38.5 Z" fill="#f5a623"/>' +
    '<ellipse cx="26" cy="57" rx="5" ry="2.2" fill="#f5a623"/><ellipse cx="38" cy="57" rx="5" ry="2.2" fill="#f5a623"/>' +
    '<path d="M19 36 Q32 41 45 36 L45 40 Q32 45 19 40Z" fill="#d7263d"/>',
    '#5aa0c8', '#234a74') },
  polarbear: { name: 'Polar Bear', unlock: { level: 2 }, svg: S(
    '<circle cx="19" cy="20" r="6.5" fill="#eef3fb"/><circle cx="45" cy="20" r="6.5" fill="#eef3fb"/>' +
    '<circle cx="19" cy="20" r="3.2" fill="#d5dfef"/><circle cx="45" cy="20" r="3.2" fill="#d5dfef"/>' +
    '<ellipse cx="32" cy="36" rx="18" ry="17" fill="#f4f8ff"/>' +
    '<ellipse cx="32" cy="44" rx="9" ry="6.5" fill="#e3eaf6"/>' +
    '<circle cx="25" cy="33" r="2.2" fill="#16202e"/><circle cx="39" cy="33" r="2.2" fill="#16202e"/>' +
    '<ellipse cx="32" cy="41" rx="3.4" ry="2.5" fill="#16202e"/>' +
    '<path d="M32 43.5 v2 M32 45.5 q-2.5 2 -4.5 0 M32 45.5 q2.5 2 4.5 0" stroke="#16202e" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
    '<path d="M14 50 Q32 58 50 50 L50 55 Q32 62 14 55Z" fill="#2f9e4f"/>',
    '#7fb3d9', '#2c5680') },
  nutcracker: { name: 'Nutcracker', unlock: { level: 3 }, svg: S(
    '<rect x="18" y="6" width="28" height="18" rx="2" fill="#1d2333"/>' +
    '<rect x="18" y="20" width="28" height="3" fill="#e0b341"/>' +
    '<rect x="20" y="24" width="24" height="20" rx="3" fill="#f3cfaa"/>' +
    '<circle cx="26" cy="31" r="2" fill="#1d120b"/><circle cx="38" cy="31" r="2" fill="#1d120b"/>' +
    '<path d="M22 35 q4 4 8 0 M34 35 q4 4 8 0" stroke="#f4f4f4" stroke-width="2.4" fill="none"/>' +
    '<rect x="26" y="39" width="12" height="4" rx="1" fill="#7a1a1a"/>' +
    '<path d="M18 45 h28 v14 h-28z" fill="#c4262e"/>' +
    '<path d="M32 45 v14" stroke="#e0b341" stroke-width="1.5"/>' +
    '<circle cx="28" cy="49" r="1.5" fill="#e0b341"/><circle cx="36" cy="49" r="1.5" fill="#e0b341"/>' +
    '<circle cx="28" cy="55" r="1.5" fill="#e0b341"/><circle cx="36" cy="55" r="1.5" fill="#e0b341"/>',
    '#8a2a3a', '#3e1020') },
  cocoa: { name: 'Cocoa Mug', unlock: { level: 4 }, svg: S(
    '<path d="M44 30 h5 a6 6 0 0 1 0 14 h-5" stroke="#f4f4f4" stroke-width="4" fill="none"/>' +
    '<path d="M16 26 h28 v24 a6 6 0 0 1 -6 6 h-16 a6 6 0 0 1 -6 -6 z" fill="#c4262e"/>' +
    '<ellipse cx="30" cy="26" rx="14" ry="4.5" fill="#5a3418"/>' +
    '<circle cx="24" cy="25" r="3" fill="#fff"/><circle cx="30" cy="24.5" r="3.2" fill="#fff"/><circle cx="36" cy="25.5" r="2.8" fill="#fff"/>' +
    '<path d="M24 14 q-3 -4 0 -8 M31 14 q-3 -4 0 -8 M38 14 q-3 -4 0 -8" stroke="rgba(255,255,255,.7)" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
    '<path d="M18 38 h24" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/>',
    '#3f7a5c', '#163a2c') },
  candycane: { name: 'Candy Cane', unlock: { level: 5 }, svg: S(
    '<path d="M40 56 V22 a10 10 0 0 0 -20 0 v6" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>' +
    '<path d="M40 56 V22 a10 10 0 0 0 -20 0 v6" stroke="#d7263d" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="5 6"/>' +
    '<path d="M22 48 l8 -8" stroke="#2f9e4f" stroke-width="0" />',
    '#3d6aa8', '#1a2f5e') },
  star: { name: 'Golden Star', unlock: { level: 6 }, svg: S(
    '<path d="M32 8 L38.5 23.5 L55 25 L42.5 36 L46.5 52 L32 43.5 L17.5 52 L21.5 36 L9 25 L25.5 23.5 Z" fill="#ffd24a" stroke="#b8860b" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M32 14 L36 24 L32 30 L28 24 Z" fill="#fff1b0" opacity=".8"/>' +
    '<circle cx="14" cy="14" r="1.5" fill="#fff6c8"/><circle cx="52" cy="48" r="1.5" fill="#fff6c8"/><circle cx="50" cy="12" r="1.2" fill="#fff6c8"/>',
    '#caa23a', '#6e4f0e') },
  yeti: { name: 'Yeti', unlock: { coins: 250 }, svg: S(
    '<path d="M14 40 Q10 22 22 16 Q26 8 32 12 Q38 8 42 16 Q54 22 50 40 Q52 56 32 58 Q12 56 14 40Z" fill="#e8f1fb"/>' +
    '<path d="M20 30 Q32 22 44 30 Q44 44 32 46 Q20 44 20 30Z" fill="#9fc3e6"/>' +
    '<path d="M22 28 l8 3 M42 28 l-8 3" stroke="#2b4a6b" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="27" cy="33" r="2" fill="#16202e"/><circle cx="37" cy="33" r="2" fill="#16202e"/>' +
    '<ellipse cx="32" cy="38" rx="2.5" ry="1.8" fill="#5b7fa3"/>' +
    '<path d="M26 41 q6 4 12 0" stroke="#2b4a6b" stroke-width="1.4" fill="none"/>' +
    '<path d="M27 41.5 l1.5 3 l1.5 -3 M34 41.5 l1.5 3 l1.5 -3" fill="#fff"/>',
    '#5c86b8', '#243e66') },
};

export const ICON_IDS = Object.keys(ICONS);
export function iconSVG(id) { return (ICONS[id] || ICONS.elf).svg; }
export function iconDataURL(id) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSVG(id)); }
