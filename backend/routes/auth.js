import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { Router } from 'express';
import { db, sanitizeFarmer } from '../db/database.js';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from '../utils/crypto.js';
import { sendVerificationEmail } from '../utils/mailer.js';
import { createRateLimiter, requireAuth } from '../middleware/auth.js';

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 15 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

const BLOCKED_EMAIL_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'test.com', 'fake.com', 'dummy.com',
  'mailinator.com', 'tempmail.com', 'yopmail.com', 'guerrillamail.com', '10minutemail.com',
  'trashmail.com', 'sharklasers.com',
]);
const BLOCKED_LOCAL_PARTS = /^(example\d*|test\d*|demo\d*|sample\d*|fake\d*|asdf+|qwerty+|abc\d*)$/i;
const WEAK_PASSWORDS = new Set([
  '123456', '1234567', '12345678', '123456789', '1234567890', '00000000', '11111111',
  'password', 'password1', 'password123', 'qwerty123', 'admin123', 'welcome1', 'abcdef12',
]);

async function validateRealEmail(email) {
  const match = email.match(/^([^\s@]+)@([^\s@]+\.[^\s@]{2,})$/);
  if (!match) return 'Please enter a valid email address.';
  const [, localPart, domain] = match;
  if (BLOCKED_EMAIL_DOMAINS.has(domain) || BLOCKED_LOCAL_PARTS.test(localPart)) {
    return 'Please use your real personal email address (not an example or temporary email).';
  }
  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) {
      return 'This email domain cannot receive emails. Please use a real email address.';
    }
  } catch (err) {
    if (err?.code === 'ENOTFOUND' || err?.code === 'ENODATA') {
      return 'This email domain does not exist. Please enter a real email address.';
    }
  }
  return '';
}

function validateStrongPassword(password) {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (WEAK_PASSWORDS.has(password.toLowerCase()) || /^(.)\1+$/.test(password)) {
    return 'This password is too weak. Choose a stronger password.';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include both letters and numbers (e.g., Farm@2026).';
  }
  return '';
}
function issueSession(farmerId) {
  const { token, tokenHash } = generateSessionToken();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO sessions (token_hash, farmer_id, expires_at) VALUES (?, ?, ?)').run(tokenHash, farmerId, expiresAt);
  return token;
}

function normalizeOtpDigits(raw) {
  const devanagari = '०१२३४५६७८९';
  return String(raw || '')
    .replace(/[०-९]/g, (ch) => String(devanagari.indexOf(ch)))
    .replace(/\D/g, '');
}

async function createAndSendVerification(email, name, phone = '', forceNew = false) {
  const existingRecord = db.prepare('SELECT expires_at, created_at FROM email_verifications WHERE email = ?').get(email);
  if (!forceNew && existingRecord && existingRecord.expires_at > Date.now()) {
    const createdMs = Date.parse(`${existingRecord.created_at}Z`);
    if (Number.isFinite(createdMs) && Date.now() - createdMs < 60_000) {
      return {
        verificationRequired: true,
        email,
        delivered: true,
        reusedRecent: true,
        expiresInMinutes: 15,
      };
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashToken(`${email}:${code}`);
  const expiresAt = Date.now() + VERIFY_TTL_MS;

  db.prepare(`
    INSERT INTO email_verifications (email, code_hash, attempts, expires_at)
    VALUES (?, ?, 0, ?)
    ON CONFLICT(email) DO UPDATE SET
      code_hash = excluded.code_hash,
      attempts = 0,
      expires_at = excluded.expires_at,
      created_at = CURRENT_TIMESTAMP
  `).run(email, codeHash, expiresAt);

  const delivery = await sendVerificationEmail({ to: email, phone, name, code });
  const includeDevCode = !delivery.delivered && process.env.NODE_ENV !== 'production';
  return {
    verificationRequired: true,
    email,
    delivered: delivery.delivered,
    channels: delivery.channels,
    expiresInMinutes: 15,
    ...(includeDevCode ? { devVerificationCode: code } : {}),
  };
}

router.post('/signup', authLimiter, async (request, response) => {
  const fullName = String(request.body?.name || '').trim();
  const email = String(request.body?.email || '').trim().toLowerCase();
  const phone = String(request.body?.phone || '').trim();
  const password = String(request.body?.password || '');
  const district = String(request.body?.district || 'Nashik').trim() || 'Nashik';
  const state = String(request.body?.state || 'Maharashtra').trim() || 'Maharashtra';

  if (!fullName || fullName.length < 2) {
    return response.status(400).json({ error: 'Please enter your full name.' });
  }
  const emailError = await validateRealEmail(email);
  if (emailError) {
    return response.status(400).json({ error: emailError });
  }
  const passwordError = validateStrongPassword(password);
  if (passwordError) {
    return response.status(400).json({ error: passwordError });
  }

  const existing = db.prepare('SELECT id, email_verified FROM farmers WHERE email = ?').get(email);
  if (existing && existing.email_verified) {
    return response.status(409).json({ error: 'An account with this email is already registered and verified. Please log in.' });
  }

  const passwordHash = hashPassword(password);
  if (existing) {
    db.prepare(`
      UPDATE farmers
      SET full_name = ?, phone = ?, password_hash = ?, district = ?, state = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(fullName, phone, passwordHash, district, state, existing.id);
  } else {
    db.prepare(`
      INSERT INTO farmers (full_name, email, phone, password_hash, district, state, email_verified)
      VALUES (?, ?, ?, ?, ?, ?, 0)
    `).run(fullName, email, phone, passwordHash, district, state);
  }

  try {
    const result = await createAndSendVerification(email, fullName, phone);
    return response.status(201).json(result);
  } catch (err) {
    return response.status(500).json({ error: err.message || 'Could not send verification email.' });
  }
});

router.post('/verify-email', authLimiter, (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase();
  const code = normalizeOtpDigits(request.body?.code);

  if (!email || !/^\d{6}$/.test(code)) {
    return response.status(400).json({ error: 'Please enter the 6-digit verification code.' });
  }

  const farmerRow = db.prepare('SELECT * FROM farmers WHERE email = ?').get(email);
  if (!farmerRow) {
    return response.status(404).json({ error: 'No account found for this email.' });
  }

  const record = db.prepare('SELECT * FROM email_verifications WHERE email = ?').get(email);
  if (!record) {
    return response.status(400).json({ error: 'No active verification code. Please request a new code.' });
  }
  if (record.expires_at < Date.now()) {
    db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);
    return response.status(400).json({ error: 'Verification code expired. Please request a new code.' });
  }
  if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
    return response.status(429).json({ error: 'Too many invalid attempts. Please request a new verification code.' });
  }

  const expectedHash = hashToken(`${email}:${code}`);
  if (record.code_hash !== expectedHash) {
    db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE email = ?').run(email);
    return response.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
  }

  db.prepare('UPDATE farmers SET email_verified = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(farmerRow.id);
  db.prepare('DELETE FROM email_verifications WHERE email = ?').run(email);

  const updatedFarmer = db.prepare('SELECT * FROM farmers WHERE id = ?').get(farmerRow.id);
  const token = issueSession(updatedFarmer.id);
  return response.json({
    token,
    farmer: sanitizeFarmer(updatedFarmer),
  });
});

router.post('/resend-verification', authLimiter, async (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase();
  if (!email) {
    return response.status(400).json({ error: 'Email address is required.' });
  }

  const farmerRow = db.prepare('SELECT id, full_name, phone, email_verified FROM farmers WHERE email = ?').get(email);
  if (!farmerRow) {
    return response.status(404).json({ error: 'No account found for this email.' });
  }
  if (farmerRow.email_verified) {
    return response.status(409).json({ error: 'This email is already verified. Please log in.' });
  }

  try {
    const result = await createAndSendVerification(email, farmerRow.full_name, farmerRow.phone || '', true);
    return response.json(result);
  } catch (err) {
    return response.status(500).json({ error: err.message || 'Could not resend verification code.' });
  }
});

router.post('/login', authLimiter, async (request, response) => {
  const email = String(request.body?.email || '').trim().toLowerCase();
  const password = String(request.body?.password || '');

  if (!email || !password) {
    return response.status(400).json({ error: 'Email and password are required.' });
  }

  const farmerRow = db.prepare('SELECT * FROM farmers WHERE email = ?').get(email);
  if (!farmerRow || !verifyPassword(password, farmerRow.password_hash)) {
    return response.status(401).json({ error: 'Invalid email or password.' });
  }

  if (!farmerRow.email_verified) {
    const result = await createAndSendVerification(email, farmerRow.full_name, farmerRow.phone || '').catch(() => ({
      verificationRequired: true,
      email,
    }));
    return response.status(403).json({
      error: 'Please verify your email before logging in. A verification code has been sent.',
      ...result,
    });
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
