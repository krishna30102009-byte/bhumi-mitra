import { db, sanitizeFarmer } from '../db/database.js';
import { hashToken } from '../utils/crypto.js';

function extractBearerToken(request) {
  const header = request.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

export function findFarmerByToken(token) {
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db.prepare(`
    SELECT f.*
    FROM sessions s
    JOIN farmers f ON f.id = s.farmer_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(tokenHash, Date.now());
  return row ? sanitizeFarmer(row) : null;
}

export function requireAuth(request, response, next) {
  const token = extractBearerToken(request);
  const farmer = findFarmerByToken(token);
  if (!farmer) {
    return response.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  request.farmer = farmer;
  request.authToken = token;
  return next();
}

export function optionalAuth(request, _response, next) {
  const token = extractBearerToken(request);
  const farmer = findFarmerByToken(token);
  if (farmer) {
    request.farmer = farmer;
    request.authToken = token;
  }
  return next();
}

export function createRateLimiter({ windowMs = 60_000, max = 30 } = {}) {
  const hits = new Map();
  return (request, response, next) => {
    const key = request.ip || 'local';
    const now = Date.now();
    const record = hits.get(key);
    if (!record || record.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    record.count += 1;
    if (record.count > max) {
      return response.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    return next();
  };
}
