import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, pingDb } from './db.js';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createDefaultTransitHub } from './services/transit/index.js';

dotenv.config();

const PORT = process.env.PORT || 3001;
const app = express();

// Fixed city scope: London only
const LONDON = { lat: 51.5074, lon: -0.1278, name: 'London' };

// Uploads: directories and static serving
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const AVATAR_DIR = path.join(UPLOAD_DIR, 'avatars');
const IMAGE_DIR = path.join(UPLOAD_DIR, 'images');
try { fs.mkdirSync(AVATAR_DIR, { recursive: true }); } catch {}
try { fs.mkdirSync(IMAGE_DIR, { recursive: true }); } catch {}
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', index: false }));

app.use(cors({
  origin: true,
  methods: ['GET','HEAD','PUT','PATCH','POST','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','Accept','Origin'],
}));
app.options('*', cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 60_000, max: 60 }));

const transitHub = createDefaultTransitHub();

const withTimeout = async (promise, ms = 10000) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort('timeout'), ms);
  try {
    return await promise(ctl);
  } finally { clearTimeout(t); }
};

const safeFetch = async (url, opts = {}, timeout = 10000) => {
  try {
    const res = await withTimeout((ctl) => fetch(url, { ...opts, signal: ctl.signal }), timeout);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('json')) {
      return await res.json();
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch (e) {
    return null;
  }
};

// ---------- OpenTripMap helper (optional) ----------
const OTM_KEY = process.env.OPENTRIPMAP_API_KEY || '';
async function otmRadius(lat, lon, kinds, radius = 4000, limit = 50) {
  if (!OTM_KEY) return [];
  const url = new URL('https://api.opentripmap.com/0.1/en/places/radius');
  url.searchParams.set('radius', String(radius));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('kinds', kinds);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('apikey', OTM_KEY);
  const json = await safeFetch(url.toString(), {}, 12000);
  const arr = json?.features || json?.results || [];
  return arr.map(f => {
    const coords = f.geometry?.coordinates || [];
    const props = f.properties || f;
    return {
      id: `otm-${props.xid || props.id || props.name}`,
      name: props.name || 'Unknown',
      lat: coords[1],
      lon: coords[0],
      tags: { kinds: props.kinds },
      url: props.xid ? `https://opentripmap.com/en/card/${props.xid}` : undefined,
      link: props.url || (props.xid ? `https://opentripmap.com/en/card/${props.xid}` : undefined),
      source: 'opentripmap',
    };
  }).filter(x => x.lat && x.lon && x.name);
}

// ---------- Nominatim helpers (no key, London-scoped) ----------
const NOM_HEADERS = { 'User-Agent': 'smartcity-demo/1.0 (contact: demo@example.com)' };
async function nominatimSearch(query, limit=50){
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.searchParams.set('q', query);
  u.searchParams.set('format', 'json');
  u.searchParams.set('limit', String(limit));
  u.searchParams.set('addressdetails', '0');
  const json = await safeFetch(u.toString(), { headers: NOM_HEADERS }, 12000);
  if(!Array.isArray(json)) return [];
  return json.map(p => ({ id:`nominatim-${p.place_id}`, name: p.display_name?.split(',')[0] || p.display_name, lat: parseFloat(p.lat), lon: parseFloat(p.lon), url: `https://www.openstreetmap.org/${p.osm_type || 'node'}/${p.osm_id}`, link: `https://www.openstreetmap.org/${p.osm_type || 'node'}/${p.osm_id}`, address: p.display_name, source:'nominatim' })).filter(x=>x.lat&&x.lon);
}

// ---------- Auth helpers ----------
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const signToken = (payload, expiresIn = '7d') => jwt.sign(payload, JWT_SECRET, { expiresIn });
const authMiddleware = (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); } catch { return res.status(401).json({ error: 'Invalid token' }); }
};

// Ensure DB reachable on boot (non-fatal in dev)
pingDb().catch(() => {});

// ---------- Auth routes (signup/login/me) ----------
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
    if (String(password).length < 6) return res.status(400).json({ error: 'Password too short' });
    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) return res.status(409).json({ error: 'Email already registered' });
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())',
      [name, email, hash]
    );
    const user = { id: result.insertId, name, email, role: 'user' };
    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    res.status(201).json({ user, token });
  } catch (e) {
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Missing fields' });
    let rows;
    try {
      [rows] = await pool.query('SELECT id, name, email, role, password_hash, avatar_url FROM users WHERE email = ? LIMIT 1', [email]);
    } catch (e) {
      // Fallback if avatar_url column not present
      [rows] = await pool.query('SELECT id, name, email, role, password_hash FROM users WHERE email = ? LIMIT 1', [email]);
    }
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const u = rows[0];
    const ok = await bcrypt.compare(password, u.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [u.id]);
    const user = { id: u.id, name: u.name, email: u.email, role: u.role, avatar_url: u.avatar_url || null };
    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    res.json({ user, token });
  } catch (e) {
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.sub;
    let rows;
    try {
      [rows] = await pool.query('SELECT id, name, email, role, avatar_url, created_at, last_login_at FROM users WHERE id = ? LIMIT 1', [userId]);
    } catch (e) {
      [rows] = await pool.query('SELECT id, name, email, role, created_at, last_login_at FROM users WHERE id = ? LIMIT 1', [userId]);
    }
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ user: rows[0] });
  } catch { res.status(500).json({ error: 'Failed' }); }
});

// ---------- Profile: set avatar URL ----------
app.put('/api/users/me/avatar-url', authMiddleware, async (req, res) => {
  try {
    const userId = req.user?.sub;
    const { avatarUrl } = req.body || {};
    if (!avatarUrl || typeof avatarUrl !== 'string' || avatarUrl.length > 500) return res.status(400).json({ error: 'Invalid URL' });
    const safe = avatarUrl.trim();
    if (!/^https?:\/\//i.test(safe)) return res.status(400).json({ error: 'Only http/https URLs allowed' });
    try {
      await pool.query('UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?', [safe, userId]);
    } catch (e) {
      if (e && e.code === 'ER_BAD_FIELD_ERROR') {
        return res.status(400).json({ error: 'Avatar not supported. Run migration to add avatar_url column.' });
      }
      throw e;
    }
    const [rows] = await pool.query('SELECT id, name, email, role, avatar_url FROM users WHERE id = ? LIMIT 1', [userId]);
    res.json({ user: rows[0] });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update avatar' });
  }
});

// File upload storage (multer) for avatars
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const userId = req.user?.sub || 'u';
    const ts = Date.now();
    const ext = (path.extname(file.originalname) || '').toLowerCase() || '.jpg';
    const safeBase = String(file.originalname || 'avatar').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') || 'avatar';
    cb(null, `${userId}-${ts}-${safeBase}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg','image/jpg','image/png','image/webp','image/gif'].includes(file.mimetype);
    cb(ok ? null : new Error('Only image files allowed'));
  }
});

// Upload avatar endpoint (multipart/form-data, field: avatar)
app.post('/api/users/me/avatar', authMiddleware, (req, res) => {
  const mw = upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'file', maxCount: 1 }]);
  mw(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
    try {
      const file = (req.files && (req.files.avatar?.[0] || req.files.file?.[0])) || req.file || (Array.isArray(req.files) && req.files[0]);
      if (!file) return res.status(400).json({ error: 'No file uploaded' });
      const filename = path.basename(file.filename);
      const publicPath = `/uploads/avatars/${filename}`;
      const publicUrl = `${req.protocol}://${req.get('host')}${publicPath}`;
      try {
        await pool.query('UPDATE users SET avatar_url = ?, updated_at = NOW() WHERE id = ?', [publicUrl, req.user.sub]);
      } catch (e) {
        if (e && e.code === 'ER_BAD_FIELD_ERROR') {
          return res.status(400).json({ error: 'Avatar not supported. Run migration to add avatar_url column.' });
        }
        throw e;
      }
      const [rows] = await pool.query('SELECT id, name, email, role, avatar_url FROM users WHERE id = ? LIMIT 1', [req.user.sub]);
      res.json({ user: rows[0] });
    } catch (e) {
      res.status(400).json({ error: e.message || 'Upload failed' });
    }
  });
});

// Generic image upload (multipart/form-data, field: file)
const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, IMAGE_DIR),
  filename: (req, file, cb) => {
    const userId = req.user?.sub || 'u';
    const ts = Date.now();
    const ext = (path.extname(file.originalname) || '').toLowerCase() || '.jpg';
    const safeBase = String(file.originalname || 'image').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'') || 'image';
    cb(null, `${userId}-${ts}-${safeBase}${ext}`);
  }
});
const imageUpload = multer({
  storage: imageStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg','image/jpg','image/png','image/webp','image/gif'].includes(file.mimetype);
    cb(ok ? null : new Error('Only image files (jpg/png/webp/gif) allowed'));
  }
});

app.post('/api/uploads', authMiddleware, (req, res) => {
  imageUpload.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
    try {
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
      const filename = path.basename(req.file.filename);
      const publicPath = `/uploads/images/${filename}`;
      const publicUrl = `${req.protocol}://${req.get('host')}${publicPath}`;
      const title = (req.body?.title || '').toString().slice(0,255) || null;
      const mime = req.file.mimetype;
      const size = req.file.size;
      try {
        const [result] = await pool.query(
          'INSERT INTO images (user_id, title, filename, url, mime, size, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())',
          [req.user.sub, title, filename, publicUrl, mime, size]
        );
        const id = result.insertId;
        const [rows] = await pool.query('SELECT id, user_id, title, url, mime, size, created_at FROM images WHERE id = ?', [id]);
        return res.status(201).json({ image: rows[0] });
      } catch (e) {
        if (e && e.code === 'ER_NO_SUCH_TABLE') {
          return res.status(400).json({ error: 'Images table missing. Run migration to create it.' });
        }
        throw e;
      }
    } catch (e) {
      res.status(400).json({ error: e.message || 'Upload failed' });
    }
  });
});

app.get('/api/uploads/mine', authMiddleware, async (req, res) => {
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit) || 20));
  const [rows] = await pool.query('SELECT id, user_id, title, url, mime, size, created_at FROM images WHERE user_id = ? ORDER BY id DESC LIMIT ?', [req.user.sub, limit]);
  res.json({ total: rows.length, items: rows });
});

// ---------- Jobs: Remotive + The Muse (scoped to London) ----------
async function jobsFromRemotive(q) {
  const u = new URL('https://remotive.com/api/remote-jobs');
  if (q) u.searchParams.set('search', `${q} London`);
  const json = await safeFetch(u.toString());
  if (!json?.jobs) return [];
  return json.jobs.map(j => ({
    id: `remotive-${j.id}`,
    title: j.title,
    company: j.company_name,
    location: j.candidate_required_location || j.job_type || '',
    url: j.url,
    source: 'remotive'
  }));
}

async function jobsFromMuse(q) {
  const u = new URL('https://www.themuse.com/api/public/jobs');
  if (q) u.searchParams.set('q', q);
  u.searchParams.set('page', '1');
  // Bias results to London
  u.searchParams.set('location', 'London, England');
  const json = await safeFetch(u.toString());
  if (!json?.results) return [];
  return json.results.map(j => ({
    id: `muse-${j.id}`,
    title: j.name,
    company: j.company?.name || '',
    location: (j.locations?.map(l => l.name).join(', ')) || '',
    url: j.refs?.landing_page || '',
    source: 'themuse'
  }));
}

app.get('/api/jobs/search', async (req, res) => {
  const q = (req.query.q || '').toString();
  const [a, b] = await Promise.all([jobsFromRemotive(q), jobsFromMuse(q)]);
  const isLondon = (s='') => /\blondon\b/i.test(String(s)) || /\buk\b|united\s*kingdom/i.test(String(s));
  let merged = [...a, ...b].filter(j => isLondon(j.location) || isLondon(j.title) || isLondon(j.company));
  if (!merged.length) {
    // Fallback: return top results (still likely UK-biased from Muse location param)
    merged = [...a, ...b];
  }
  merged = merged.slice(0, 40);
  res.json({ query: q, total: merged.length, items: merged });
});

// ---------- Geocoding via Nominatim ----------
async function geocode(place) {
  if (!place) return null;
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.searchParams.set('q', place);
  u.searchParams.set('format', 'json');
  u.searchParams.set('limit', '1');
  u.searchParams.set('addressdetails', '0');
  const json = await safeFetch(u.toString(), { headers: { 'User-Agent': 'smartcity-demo/1.0' } });
  const first = json?.[0];
  if (!first) return null;
  return { lat: parseFloat(first.lat), lon: parseFloat(first.lon), display: first.display_name };
}

// ---------- Overpass helpers (with mirror fallback) ----------
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter'
];

async function overpassRequest(ql) {
  const form = new URLSearchParams();
  form.set('data', ql);
  for (const ep of OVERPASS_ENDPOINTS) {
    const resp = await safeFetch(ep, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'smartcity-demo/1.0 (contact: demo@example.com)'
      },
      body: form
    }, 20000);
    if (resp?.elements) return resp.elements;
  }
  return [];
}

async function overpassAround(lat, lon, body) {
  const ql = `[out:json][timeout:25];(${body});out center;`;
  const elements = await overpassRequest(ql);
  return elements
    .map(el => {
      const tags = el.tags || {};
      const url = `https://www.openstreetmap.org/${el.type}/${el.id}`;
      const website = tags.website || tags['contact:website'] || tags.url || undefined;
      const addrParts = [];
      if (tags['addr:housenumber'] && tags['addr:street']) addrParts.push(`${tags['addr:housenumber']} ${tags['addr:street']}`);
      else if (tags['addr:street']) addrParts.push(tags['addr:street']);
      if (tags['addr:city']) addrParts.push(tags['addr:city']);
      if (tags['addr:postcode']) addrParts.push(tags['addr:postcode']);
      const address = addrParts.join(', ');
      return {
        id: `osm-${el.type}-${el.id}`,
        name: tags.name || tags.brand || tags.operator || 'Unknown',
        lat: el.lat || el.center?.lat,
        lon: el.lon || el.center?.lon,
        tags,
        url,
        link: website || url,
        address,
        source: 'overpass'
      };
    })
    .filter(x => x.lat && x.lon);
}

const aroundQL = (lat, lon, radius, filters) => filters.map(f => `${f}(around:${radius},${lat},${lon})`).join(';');

// ---------- Tourism: hotels/restaurants/attractions via OSM ----------
app.get('/api/tourism/search', async (req, res) => {
  const q = (req.query.q || '').toString();
  const type = (req.query.type || 'all').toString();
  const near = LONDON.name;
  const radius = Math.min(parseInt(req.query.radius) || 8000, 20000);
  const { lat, lon } = LONDON;
  // Source A: Nominatim keyword search scoped to London and type
  const typeKeyword = type === 'restaurant' ? 'restaurant' : type === 'hotel' ? 'hotel' : (type === 'attraction' ? 'attraction' : '');
  const baseQ = [q, typeKeyword, 'London'].filter(Boolean).join(' ');
  let a = await nominatimSearch(baseQ, 50);
  // Source B: OpenTripMap (optional, richer POIs)
  let b = [];
  if (OTM_KEY) {
    const kindsMap = {
      hotel: 'accomodations',
      restaurant: 'restaurants,cafes,fast_food',
      attraction: 'cultural,historic,architecture,natural,other,sport',
      all: 'accomodations,restaurants,cafes,fast_food,cultural,historic,architecture,natural,other,sport'
    };
    const kinds = kindsMap[type] || kindsMap.all;
    b = await otmRadius(lat, lon, kinds, radius, 60);
  }
  // Merge + unique by name
  const byName = new Map();
  [...a, ...b].forEach(it => { const key = (it.name||'').toLowerCase(); if (key && !byName.has(key)) byName.set(key, it); });
  const merged = Array.from(byName.values());
  const items = merged.slice(0, 60);
  res.json({ query: q, near, total: items.length, items });
});

// ---------- Student: universities/libraries/schools ----------
async function universitiesFromHipolabs(q) {
  if (!q) return [];
  const u = new URL('http://universities.hipolabs.com/search');
  u.searchParams.set('name', q);
  const json = await safeFetch(u.toString());
  if (!json) return [];
  return json.slice(0, 50).map(u => ({
    id: `uni-${u.name}`,
    name: u.name,
    country: u.country,
    state: u['state-province'] || '',
    url: (u.web_pages && u.web_pages[0]) || '',
    source: 'hipolabs'
  }));
}

app.get('/api/student/search', async (req, res) => {
  const q = (req.query.q || '').toString();
  const type = (req.query.type || 'all').toString();
  const near = LONDON.name;
  const radius = Math.min(parseInt(req.query.radius) || 8000, 25000);
  const results = [];

  if (type === 'all' || type === 'university') {
    // Pull London universities and optionally filter by q
    const uni = await universitiesFromHipolabs('London');
    const ufiltered = q ? uni.filter(u => (u.name||'').toLowerCase().includes(q.toLowerCase())) : uni;
    results.push(...ufiltered.map(x => ({ id: x.id, title: x.name, subtitle: `${x.state ? x.state + ', ' : ''}${x.country}`, url: x.url, source: x.source })));
  }

  // Libraries & schools via Overpass
  const { lat: slat, lon: slon } = LONDON;
  const filters = [];
  if (type === 'all' || type === 'library') filters.push('nwr["amenity"="library"]');
  if (type === 'all' || type === 'school') filters.push('nwr["amenity"="school"]');
  if (type === 'university') filters.push('nwr["amenity"="university"]');
  if (filters.length) {
    const body = aroundQL(slat, slon, radius, filters);
    const osm = await overpassAround(slat, slon, body);
    results.push(...osm.map(o => ({ id: o.id, title: o.name, subtitle: Object.values(o.tags||{}).join(' • ').slice(0, 120), url: o.url, source: 'overpass' })));
  }

  const uniq = [];
  const seen = new Set();
  for (const r of results) { if (!seen.has(r.id)) { seen.add(r.id); uniq.push(r); } }
  res.json({ query: q, near, total: uniq.length, items: uniq.slice(0, 60) });
});

// ---------- Business: centres/industries/news ----------
app.get('/api/business/search', async (req, res) => {
  const q = (req.query.q || '').toString();
  const near = LONDON.name;
  // Source A: The Muse Companies (no key)
  async function businessesFromMuse(term){
    const u = new URL('https://www.themuse.com/api/public/companies');
    u.searchParams.set('page', '1');
    u.searchParams.set('descending', 'true');
    u.searchParams.set('location', 'London, England');
    if (term) u.searchParams.set('q', term);
    const json = await safeFetch(u.toString(), {}, 12000);
    const arr = json?.results || [];
    return arr.map(c => ({ id:`museco-${c.id || c.name}`, name:c.name, url:c.refs?.landing_page || c.refs?.website || '', source:'themuse' }));
  }
  // Source B: Nominatim keyword search in London
  const terms = q ? [q + ' London', 'office London'] : ['office London','coworking London','business centre London'];
  let nomis = [];
  for (const term of terms) { const part = await nominatimSearch(term, 25); nomis = nomis.concat(part); if(nomis.length>50) break; }
  const muse = await businessesFromMuse(q);
  const byName = new Map();
  [...muse, ...nomis].forEach(it => { const key=(it.name||'').toLowerCase(); if(key && !byName.has(key)) byName.set(key,it); });
  const items = Array.from(byName.values()).slice(0,60);
  res.json({ query: q, near, total: items.length, items });
});

// ---------- Transit: Tube, bus, bike share ----------
app.get('/api/transit', (req, res) => {
  res.json({
    modes: transitHub.listModes(),
    statuses: transitHub.listStatuses(),
  });
});

app.get('/api/transit/search', (req, res) => {
  const q = (req.query.q || '').toString();
  const items = transitHub.searchStops(q);
  res.json({ query: q, total: items.length, items });
});

app.get('/api/transit/:mode/status', (req, res) => {
  try {
    const status = transitHub.getStatus(req.params.mode);
    res.json({ mode: req.params.mode, status });
  } catch (err) {
    if (err.code === 'MODE_NOT_FOUND') {
      return res.status(404).json({ error: 'Unknown transit mode' });
    }
    res.status(500).json({ error: 'Failed to load status' });
  }
});

app.get('/api/transit/:mode/stops', (req, res) => {
  try {
    const stops = transitHub.listStops(req.params.mode);
    res.json({ mode: req.params.mode, stops });
  } catch (err) {
    if (err.code === 'MODE_NOT_FOUND') {
      return res.status(404).json({ error: 'Unknown transit mode' });
    }
    res.status(500).json({ error: 'Failed to load stops' });
  }
});

app.get('/api/transit/:mode/stops/:stopId/arrivals', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 3, 10);
  try {
    const arrivals = transitHub.getArrivals(req.params.mode, req.params.stopId, limit);
    res.json({ mode: req.params.mode, stopId: req.params.stopId, arrivals });
  } catch (err) {
    if (err.code === 'MODE_NOT_FOUND') {
      return res.status(404).json({ error: 'Unknown transit mode' });
    }
    if (err.code === 'STOP_NOT_FOUND') {
      return res.status(404).json({ error: 'Unknown stop' });
    }
    res.status(500).json({ error: 'Failed to load arrivals' });
  }
});

// ---------- Business News (Guardian API or RSS fallback) ----------
const GUARDIAN_KEY = process.env.GUARDIAN_API_KEY || process.env.GUARDIAN_KEY || '';

function stripHtml(html=''){
  return String(html).replace(/<[^>]+>/g,'').trim();
}

async function businessNewsGuardian(q='London', pageSize=20){
  if(!GUARDIAN_KEY) return [];
  const u = new URL('https://content.guardianapis.com/search');
  u.searchParams.set('section', 'business');
  u.searchParams.set('q', q);
  u.searchParams.set('order-by', 'newest');
  u.searchParams.set('page-size', String(pageSize));
  u.searchParams.set('show-fields','trailText,shortUrl,thumbnail');
  u.searchParams.set('api-key', GUARDIAN_KEY);
  const json = await safeFetch(u.toString(), {}, 12000);
  const results = json?.response?.results || [];
  return results.map(r => ({
    id: r.id,
    title: r.webTitle,
    subtitle: stripHtml(r.fields?.trailText || ''),
    url: r.webUrl || r.fields?.shortUrl,
    image: r.fields?.thumbnail,
    source: 'guardian',
    publishedAt: r.webPublicationDate
  }));
}

async function parseRssItems(xml){
  if(!xml) return [];
  const items = [];
  const itemRegex = /<item[\s\S]*?<\/item>/gi;
  const titleRegex = /<title>([\s\S]*?)<\/title>/i;
  const linkRegex = /<link>([\s\S]*?)<\/link>/i;
  const descRegex = /<description>([\s\S]*?)<\/description>/i;
  const dateRegex = /<pubDate>([\s\S]*?)<\/pubDate>/i;
  const clean = (s='')=> stripHtml(s).replace(/&amp;/g,'&');
  let m;
  while((m = itemRegex.exec(xml))){
    const block = m[0];
    const title = clean((titleRegex.exec(block)||[])[1]||'');
    const link = clean((linkRegex.exec(block)||[])[1]||'');
    const subtitle = clean((descRegex.exec(block)||[])[1]||'');
    const publishedAt = clean((dateRegex.exec(block)||[])[1]||'');
    if(title && link) items.push({ id: link, title, subtitle, url: link, publishedAt, source:'rss' });
  }
  return items.slice(0,20);
}

async function businessNewsFallback(){
  const feeds = [
    'https://feeds.bbci.co.uk/news/business/rss.xml',
    'https://www.cityam.com/feed/'
  ];
  for(const f of feeds){
    try{
      const res = await fetch(f, { headers: { 'User-Agent': 'smartcity-demo/1.0' } });
      if(!res.ok) continue;
      const xml = await res.text();
      const items = await parseRssItems(xml);
      if(items.length) return items;
    }catch{ /* next */ }
  }
  return [];
}

app.get('/api/news/business', async (req, res) => {
  const q = (req.query.q || 'London').toString();
  let items = await businessNewsGuardian(q).catch(()=>[]);
  if(!items.length) items = await businessNewsFallback();
  res.json({ query:q, total: items.length, items });
});

// ---------- Healthcheck ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`SmartCity backend running at http://localhost:${PORT}`);
});
