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
import {
  buildExplorerProfile,
  createRecommendationEngine,
  getSampleExperiences,
} from './services/tourism/index.js';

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
const TOUR_VISIT_DIR = path.join(UPLOAD_DIR, 'tour-visits');
try { fs.mkdirSync(AVATAR_DIR, { recursive: true }); } catch {}
try { fs.mkdirSync(IMAGE_DIR, { recursive: true }); } catch {}
try { fs.mkdirSync(TOUR_VISIT_DIR, { recursive: true }); } catch {}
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
const TOUR_POINTS_PER_APPROVAL = 120;

const UNRANKED_RANK = {
  title: 'Unranked',
  minPoints: 0,
  accent: '#94a3b8',
};

const TOUR_RANKS = [
  { minPoints: 120, title: 'Iron', accent: '#a8a29e' },
  { minPoints: 360, title: 'Bronze', accent: '#b36b3d' },
  { minPoints: 720, title: 'Silver', accent: '#cbd5f5' },
  { minPoints: 1080, title: 'Gold', accent: '#fbbf24' },
  { minPoints: 1560, title: 'Platinium', accent: '#a5f3fc' },
  { minPoints: 2040, title: 'Diamond', accent: '#67e8f9' },
  { minPoints: 2640, title: 'Emerald', accent: '#34d399' },
  { minPoints: 3360, title: 'Immortal', accent: '#f87171' },
];

const deriveRankState = (totalPoints = 0) => {
  const ordered = [...TOUR_RANKS].sort((a, b) => a.minPoints - b.minPoints);
  let currentRank = UNRANKED_RANK;
  let nextRank = null;
  for (const rank of ordered) {
    if (totalPoints >= rank.minPoints) {
      currentRank = rank;
    } else {
      nextRank = rank;
      break;
    }
  }
  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      nextRankProgress: 100,
      pointsToNextRank: 0,
    };
  }
  const currentMin = currentRank === UNRANKED_RANK ? 0 : currentRank.minPoints;
  const span = nextRank.minPoints - currentMin || TOUR_POINTS_PER_APPROVAL;
  const progress = Math.min(100, Math.round(((totalPoints - currentMin) / span) * 100));
  const remaining = Math.max(0, nextRank.minPoints - totalPoints);
  return {
    currentRank,
    nextRank,
    nextRankProgress: progress,
    pointsToNextRank: remaining,
  };
};

const mapVisitRow = (row) => {
  const photos = [row.photo_url_1, row.photo_url_2].filter(Boolean);
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || null,
    place: row.place,
    notes: row.notes || '',
    photos,
    status: row.status,
    points: row.points_awarded || 0,
    adminNote: row.admin_note || '',
    adminId: row.admin_id || null,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    approvedAt: row.status === 'approved' ? row.reviewed_at : null,
  };
};

const fetchTourProgress = async ({ requester, scope = 'mine', limit = 100, userId }) => {
  const requesterId = requester?.id;
  const requesterRole = requester?.role;
  const isAdmin = requesterRole === 'admin';
  const lowerScope = String(scope || 'mine').toLowerCase();
  const sanitizedLimit = Math.max(1, Math.min(200, Number(limit) || 100));
  let whereClause = '';
  const params = [];
  let rankUserId = null;

  if (!isAdmin || lowerScope === 'mine') {
    whereClause = 'tv.user_id = ?';
    params.push(requesterId);
    rankUserId = requesterId;
  } else if (lowerScope === 'pending') {
    whereClause = "tv.status = 'pending'";
  } else if (lowerScope === 'user' && userId) {
    whereClause = 'tv.user_id = ?';
    params.push(userId);
    rankUserId = userId;
  } else {
    whereClause = '1=1';
  }

  let rows;
  try {
    [rows] = await pool.query(
      `
        SELECT tv.*, u.name AS user_name, u.email AS user_email
        FROM tour_visits tv
        LEFT JOIN users u ON u.id = tv.user_id
        ${whereClause ? `WHERE ${whereClause}` : ''}
        ORDER BY tv.submitted_at DESC
        LIMIT ?
      `,
      [...params, sanitizedLimit],
    );
  } catch (e) {
    if (e && e.code === 'ER_NO_SUCH_TABLE') {
      return {
        scope: lowerScope,
        visits: [],
        totals: { totalPoints: 0, approved: 0, pending: 0, rejected: 0, submissions: 0 },
        rank: rankUserId ? deriveRankState(0) : null,
      };
    }
    throw e;
  }

  const visits = rows.map(mapVisitRow);
  const totals = visits.reduce(
    (acc, visit) => {
      acc.submissions += 1;
      if (visit.status === 'approved') {
        acc.approved += 1;
        acc.totalPoints += visit.points || 0;
      } else if (visit.status === 'pending') {
        acc.pending += 1;
      } else if (visit.status === 'rejected') {
        acc.rejected += 1;
      }
      return acc;
    },
    { totalPoints: 0, approved: 0, pending: 0, rejected: 0, submissions: 0 },
  );
  const rank = rankUserId ? deriveRankState(totals.totalPoints) : null;

  return {
    scope: lowerScope,
    visits,
    totals,
    rank,
  };
};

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

const tourVisitStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, TOUR_VISIT_DIR),
  filename: (req, file, cb) => {
    const userId = req.user?.sub || 'u';
    const ts = Date.now();
    const ext = (path.extname(file.originalname) || '').toLowerCase() || '.jpg';
    const safeBase = String(file.originalname || 'photo')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'photo';
    cb(null, `${userId}-${ts}-${safeBase}${ext}`);
  },
});
const tourVisitUpload = multer({
  storage: tourVisitStorage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB per photo
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
    cb(ok ? null : new Error('Only image files (jpg/png/webp/gif) allowed'));
  },
});
const VISIT_FILE_FIELDNAMES = new Set(['photos', 'photo', 'photo1', 'photo2', 'evidence', 'proof']);
const VISIT_ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
const DATA_URL_REGEX = /^data:([\w/+.-]+);base64,([\s\S]+)$/i;

const normaliseDataUrlArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') return [value];
  return [];
};

const createFileFromDataUrl = async (dataUrl, userId, position = 0) => {
  if (typeof dataUrl !== 'string') return null;
  const trimmed = dataUrl.trim();
  const match = DATA_URL_REGEX.exec(trimmed);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  if (!VISIT_ALLOWED_MIME.has(mime)) return null;
  let buffer;
  try {
    buffer = Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
  if (!buffer || !buffer.length || buffer.length > 8 * 1024 * 1024) return null;
  const extPart = mime.split('/')[1] || 'png';
  const ext = extPart.split('+')[0].replace(/[^a-z0-9]/gi, '') || 'png';
  const filename = `${userId || 'visitor'}-${Date.now()}-${position + 1}.${ext}`;
  const filepath = path.join(TOUR_VISIT_DIR, filename);
  await fs.promises.writeFile(filepath, buffer);
  return {
    fieldname: 'photo_data_url',
    originalname: filename,
    encoding: '7bit',
    mimetype: mime,
    destination: TOUR_VISIT_DIR,
    filename,
    path: filepath,
    size: buffer.length,
  };
};

const collectVisitFiles = (files) => {
  if (!files) return [];
  if (Array.isArray(files)) return files.filter((file) => VISIT_FILE_FIELDNAMES.has(file.fieldname));
  return Object.values(files).flat().filter((file) => VISIT_FILE_FIELDNAMES.has(file.fieldname));
};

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

// ---------- Tourism gamification: visits & ranks ----------
app.get('/api/tourism/progress', authMiddleware, async (req, res) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const scopeQuery = String(req.query.scope || 'mine').toLowerCase();
    const scope = isAdmin ? scopeQuery : 'mine';
    const limit = req.query.limit;
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const progress = await fetchTourProgress({
      requester: { id: req.user.sub, role: req.user.role },
      scope,
      limit,
      userId: userId && Number.isFinite(userId) ? userId : undefined,
    });
    res.json(progress);
  } catch (e) {
    res.status(500).json({ error: 'Failed to load tourism progress' });
  }
});

app.get('/api/tourism/recommendations', authMiddleware, async (req, res) => {
  try {
    const requester = { id: req.user.sub, role: req.user.role };
    const progress = await fetchTourProgress({
      requester,
      scope: 'mine',
      limit: Math.min(Number(req.query.limit) || 80, 200),
    });
    const visits = progress.visits || [];
    const { profile, segmentKey, affinity } = buildExplorerProfile({
      user: req.user,
      visits,
    });
    const engine = createRecommendationEngine({
      profile,
      experiences: getSampleExperiences(),
    });
    const response = engine.buildResponse(Number(req.query.count) || 6);
    response.stats = {
      visitsAnalysed: visits.length,
      segmentKey,
      affinity,
    };
    res.json(response);
  } catch (e) {
    res.status(500).json({ error: 'Failed to build recommendations' });
  }
});

app.post('/api/tourism/visits', authMiddleware, (req, res) => {
  const middleware = tourVisitUpload.any();
  middleware(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
    try {
      const place = (req.body?.place || '').toString().trim();
      const notes = (req.body?.notes || '').toString().trim();
      if (!place || place.length < 3) {
        return res.status(400).json({ error: 'Please provide a location you visited.' });
      }
      let files = collectVisitFiles(req.files);
      if (files.length < 2) {
        const body = req.body || {};
        const dataUrls = [
          ...normaliseDataUrlArray(body.photo_data_urls),
          ...normaliseDataUrlArray(body['photo_data_urls[]']),
          ...normaliseDataUrlArray(body.photoDataUrls),
        ];
        for (let i = 0; i < dataUrls.length && files.length < 2; i += 1) {
          const created = await createFileFromDataUrl(dataUrls[i], req.user.sub, files.length);
          if (created) files.push(created);
        }
      }
      if (files.length < 2) {
        return res.status(400).json({ error: 'Upload two photos as proof of your visit.' });
      }
      const [photo1, photo2] = files;
      const toPublicUrl = (file) => {
        const filename = path.basename(file.filename);
        return `${req.protocol}://${req.get('host')}/uploads/tour-visits/${filename}`;
      };
      const photoUrl1 = toPublicUrl(photo1);
      const photoUrl2 = toPublicUrl(photo2);
      let insertResult;
      try {
        [insertResult] = await pool.query(
          `
            INSERT INTO tour_visits
              (user_id, place, notes, photo_url_1, photo_url_2, status, points_awarded, submitted_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'pending', 0, NOW(), NOW())
          `,
          [req.user.sub, place.slice(0, 255), notes ? notes.slice(0, 1000) : null, photoUrl1, photoUrl2],
        );
      } catch (e) {
        if (e && e.code === 'ER_NO_SUCH_TABLE') {
          return res.status(400).json({ error: 'Tour visits table missing. Run the SQL migration to create it.' });
        }
        throw e;
      }
      const insertedId = insertResult.insertId;
      const [rows] = await pool.query(
        `
          SELECT tv.*, u.name AS user_name, u.email AS user_email
          FROM tour_visits tv
          LEFT JOIN users u ON u.id = tv.user_id
          WHERE tv.id = ?
          LIMIT 1
        `,
        [insertedId],
      );
      const visit = rows.length ? mapVisitRow(rows[0]) : null;
      const progress = await fetchTourProgress({
        requester: { id: req.user.sub, role: req.user.role },
        scope: 'mine',
        limit: req.query.limit,
      });
      res.status(201).json({ visit, progress });
    } catch (e) {
      res.status(500).json({ error: e.message || 'Failed to log visit' });
    }
  });
});

app.patch('/api/tourism/visits/:id', authMiddleware, async (req, res) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  const visitId = Number(req.params.id);
  if (!visitId) return res.status(400).json({ error: 'Invalid visit id' });
  const { status, points, adminNote } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be approved or rejected' });
  }
  const note = adminNote ? String(adminNote).slice(0, 1000) : null;
  const awardedPoints =
    status === 'approved'
      ? Math.max(0, Number.isFinite(Number(points)) && Number(points) > 0 ? Number(points) : TOUR_POINTS_PER_APPROVAL)
      : 0;
  let existingRows;
  try {
    [existingRows] = await pool.query(
      `
        SELECT tv.*, u.name AS user_name, u.email AS user_email
        FROM tour_visits tv
        LEFT JOIN users u ON u.id = tv.user_id
        WHERE tv.id = ?
        LIMIT 1
      `,
      [visitId],
    );
  } catch (e) {
    if (e && e.code === 'ER_NO_SUCH_TABLE') {
      return res.status(400).json({ error: 'Tour visits table missing. Run the SQL migration to create it.' });
    }
    return res.status(500).json({ error: 'Failed to load visit' });
  }
  if (!existingRows.length) {
    return res.status(404).json({ error: 'Visit not found' });
  }
  const existing = existingRows[0];
  try {
    await pool.query(
      `
        UPDATE tour_visits
        SET status = ?, points_awarded = ?, admin_note = ?, admin_id = ?, reviewed_at = NOW(), updated_at = NOW()
        WHERE id = ?
      `,
      [status, awardedPoints, note, req.user.sub, visitId],
    );
  } catch (e) {
    return res.status(500).json({ error: 'Failed to update visit' });
  }
  const [updatedRows] = await pool.query(
    `
      SELECT tv.*, u.name AS user_name, u.email AS user_email
      FROM tour_visits tv
      LEFT JOIN users u ON u.id = tv.user_id
      WHERE tv.id = ?
      LIMIT 1
    `,
    [visitId],
  );
  const visit = updatedRows.length ? mapVisitRow(updatedRows[0]) : null;
  const pending = await fetchTourProgress({
    requester: { id: req.user.sub, role: req.user.role },
    scope: 'pending',
    limit: req.query.limit,
  });
  let userProgress = null;
  try {
    userProgress = await fetchTourProgress({
      requester: { id: req.user.sub, role: req.user.role },
      scope: 'user',
      userId: existing.user_id,
      limit: req.query.limit,
    });
  } catch {
    userProgress = null;
  }
  res.json({ visit, pending, userProgress });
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
