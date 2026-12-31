import { Router } from 'express';
import { db } from '../db/database.js';

const router = Router();

function isAuthorizedAdmin(request) {
  const adminKey = process.env.ADMIN_KEY?.trim();
  const provided = String(request.headers['x-admin-key'] || request.query?.key || '').trim();
  if (adminKey) return provided === adminKey;

  const ip = request.ip || request.socket?.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

router.get('/stats', (request, response) => {
  if (!isAuthorizedAdmin(request)) {
    return response.status(403).json({ error: 'Admin access denied. Set ADMIN_KEY or access from localhost.' });
  }

  const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM farmers').get().count;
  const verifiedUsers = db.prepare('SELECT COUNT(*) AS count FROM farmers WHERE email_verified = 1').get().count;
  const activeSessions = db.prepare('SELECT COUNT(*) AS count FROM sessions WHERE expires_at > ?').get(Date.now()).count;
  const soilReports = db.prepare('SELECT COUNT(*) AS count FROM soil_reports').get().count;
  const cropScans = db.prepare('SELECT COUNT(*) AS count FROM crop_scans').get().count;
  const enquiries = db.prepare('SELECT COUNT(*) AS count FROM enquiries').get().count;
  const pushSubscribers = db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').get().count;

  const users = db.prepare(`
    SELECT id, full_name AS name, email, phone, district, state, email_verified AS emailVerified, created_at AS createdAt
    FROM farmers
    ORDER BY id DESC
  `).all().map((u) => ({ ...u, emailVerified: Boolean(u.emailVerified) }));

  return response.json({
    summary: {
      totalUsers,
      verifiedUsers,
      unverifiedUsers: totalUsers - verifiedUsers,
      activeSessions,
      soilReports,
      cropScans,
      enquiries,
      pushSubscribers,
    },
    users,
  });
});

export default router;
