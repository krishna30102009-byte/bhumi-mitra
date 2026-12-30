import { Router } from 'express';
import { db, sanitizeFarmer } from '../db/database.js';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from '../utils/crypto.js';
import { createRateLimiter, requireAuth } from '../middleware/auth.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function issueSession(farmerId) {
  const { token, tokenHash } = generateSessionToken();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO sessions (token_hash, farmer_id, expires_at) VALUES (?, ?, ?)').run(tokenHash, farmerId, expiresAt);
  return token;
}

router.post('/signup', authLimiter, (request, response) => {
  const fullName = String(request.body?.name || '').trim();
  const email = String(request.body?.email || '').trim().toLowerCase();
  const phone = String(request.body?.phone || '').trim();
  const password = String(request.body?.password || '');
  const district = String(request.body?.district || 'Nashik').trim() || 'Nashik';
  const state = String(request.body?.state || 'Maharashtra').trim() || 'Maharashtra';

  if (!fullName || fullName.length < 2) {
    return response.status(400).json({ error: 'Please enter your full name.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 6) {
    return response.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = db.prepare('SELECT id FROM farmers WHERE email = ?').get(email);
  if (existing) {
    return response.status(409).json({ error: 'An account with this email already exists. Please log in.' });
  }

  const passwordHash = hashPassword(password);
  const insert = db.prepare(`
    INSERT INTO farmers (full_name, email, phone, password_hash, district, state)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(fullName, email, phone, passwordHash, district, state);

  const farmerRow = db.prepare('SELECT * FROM farmers WHERE id = ?').get(insert.lastInsertRowid);
  const token = issueSession(farmerRow.id);

  return response.status(201).json({
    token,
    farmer: sanitizeFarmer(farmerRow),
  });
});

router.post('/login', authLimiter, (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase();
  const password = String(request.body?.password || '');

  if (!email || !password) {
    return response.status(400).json({ error: 'Email and password are required.' });
  }

  const farmerRow = db.prepare('SELECT * FROM farmers WHERE email = ?').get(email);
  if (!farmerRow || !verifyPassword(password, farmerRow.password_hash)) {
    return response.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = issueSession(farmerRow.id);
  return response.json({
    token,
    farmer: sanitizeFarmer(farmerRow),
  });
});

router.post('/logout', requireAuth, (request, response) => {
  const tokenHash = hashToken(request.authToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  return response.json({ ok: true });
});

router.get('/me', requireAuth, (request, response) => {
  return response.json({ farmer: request.farmer });
});

export default router;
