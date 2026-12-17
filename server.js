'use strict';
// Snowball Showdown — all-in-one static server + leaderboard API (no native deps).
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = (() => {
  const d = process.env.DATA_DIR;
  if (!d) return path.join(__dirname, 'data', 'scores.json');
  return d.endsWith('.json') ? d : path.join(d, 'scores.json');
})();

const ICONS = ['elf', 'reindeer', 'santa', 'snowman', 'gingerbread', 'penguin',
  'polarbear', 'nutcracker', 'star', 'yeti', 'cocoa', 'candycane'];

// ---------- persistence (atomic JSON file + memory cache) ----------
let store = { scores: [] };
function load() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.scores)) store = parsed;
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('Could not read scores file, starting fresh:', e.message);
  }
}
let writing = false, pending = false;
function save() {
  if (writing) { pending = true; return; }
  writing = true;
  const dir = path.dirname(DATA_FILE);
  const tmp = DATA_FILE + '.' + process.pid + '.tmp';
  const data = JSON.stringify(store);
  fs.mkdir(dir, { recursive: true }, () => {
    fs.writeFile(tmp, data, (err) => {
      if (err) { writing = false; console.error('save failed', err.message); return; }
      fs.rename(tmp, DATA_FILE, (err2) => {
        writing = false;
        if (err2) console.error('rename failed', err2.message);
        if (pending) { pending = false; save(); }
      });
    });
  });
}
load();

// ---------- helpers ----------
function cleanName(s) {
  if (typeof s !== 'string') return '';
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/[<>&"'`\\/\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
}
const clampInt = (v, min, max) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return null;
  return Math.max(min, Math.min(max, n));
};

// simple per-IP rate limit: max 6 submissions / minute
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= 6) { hits.set(ip, arr); return true; }
  arr.push(now);
  hits.set(ip, arr);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, arr] of hits) if (!arr.some((t) => now - t < 60000)) hits.delete(ip);
}, 300000).unref();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '8kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ---------- API ----------
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/scores', (req, res) => {
  // best score per player name (case-insensitive)
  const best = new Map();
  for (const s of store.scores) {
    const k = s.name.toLowerCase();
    const cur = best.get(k);
    if (!cur || s.score > cur.score || (s.score === cur.score && s.treeLevel > cur.treeLevel)) best.set(k, s);
  }
  // highest tree level reached per player, shown on the board
  const topLevel = new Map();
  for (const s of store.scores) {
    const k = s.name.toLowerCase();
    topLevel.set(k, Math.max(topLevel.get(k) || 1, s.treeLevel || 1));
  }
  const top = [...best.values()]
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, 20)
    .map((s, i) => ({ rank: i + 1, ...s, treeLevel: topLevel.get(s.name.toLowerCase()) || s.treeLevel }));
  const recent = [...store.scores].sort((a, b) => b.at - a.at).slice(0, 10);
  res.setHeader('Cache-Control', 'no-store');
  res.json({ top, recent, total: store.scores.length });
});

app.post('/api/scores', (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (rateLimited(ip)) return res.status(429).json({ error: 'Too many scores submitted. Please wait a minute.' });
  const b = req.body || {};
  const name = cleanName(b.name);
  if (!name) return res.status(400).json({ error: 'Please enter a name (letters or numbers).' });
  if (typeof b.score !== 'number' || !Number.isFinite(b.score) || b.score < 0) {
    return res.status(400).json({ error: 'Invalid score.' });
  }
  const score = clampInt(b.score, 0, 1000000);
  const curveballs = b.curveballs === undefined ? 0 : clampInt(b.curveballs, 0, 10000);
  const maxStreak = b.maxStreak === undefined ? 0 : clampInt(b.maxStreak, 0, 10000);
  let accuracy = b.accuracy === undefined ? 0 : Number(b.accuracy);
  if (curveballs === null || maxStreak === null || !Number.isFinite(accuracy)) {
    return res.status(400).json({ error: 'Invalid stats.' });
  }
  accuracy = Math.max(0, Math.min(100, Math.round(accuracy)));
  const icon = ICONS.includes(b.icon) ? b.icon : 'elf';
  const treeLevel = b.treeLevel === undefined ? 1 : clampInt(b.treeLevel, 1, 6);
  if (treeLevel === null) return res.status(400).json({ error: 'Invalid tree level.' });
  const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name, score, curveballs, accuracy, maxStreak, icon, treeLevel, at: Date.now() };
  store.scores.push(entry);
  if (store.scores.length > 5000) store.scores = store.scores.slice(-5000);
  save();
  const better = store.scores.filter((s) => s.score > score).length;
  res.status(201).json({ ok: true, entry, rank: better + 1 });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// ---------- static ----------
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  setHeaders(res, file) {
    if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Snowball Showdown listening on 0.0.0.0:${PORT} (data: ${DATA_FILE})`);
});
