import { Router } from 'express';
import { db, sanitizeFarmer } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, (request, response) => {
  return response.json({ farmer: request.farmer });
});

router.put('/', requireAuth, (request, response) => {
  const name = String(request.body?.name || '').trim();
  if (!name) {
    return response.status(400).json({ error: 'Full name is required.' });
  }

  const phone = String(request.body?.phone ?? request.farmer.phone).trim();
  const district = String(request.body?.district ?? request.farmer.district).trim() || 'Nashik';
  const state = String(request.body?.state ?? request.farmer.state).trim() || 'Maharashtra';
  const farmSize = String(request.body?.farmSize ?? request.farmer.farmSize).trim() || '4.5';
  const primaryCrops = String(request.body?.primaryCrops ?? request.farmer.primaryCrops).trim() || 'Onion, Grapes';
  const notificationsOn = request.body?.notificationsOn === undefined
    ? (request.farmer.notificationsOn ? 1 : 0)
    : (request.body.notificationsOn ? 1 : 0);
  const preferredLanguage = ['en', 'hi', 'mr'].includes(request.body?.preferredLanguage)
    ? request.body.preferredLanguage
    : request.farmer.preferredLanguage;

  db.prepare(`
    UPDATE farmers
    SET full_name = ?, phone = ?, district = ?, state = ?, farm_size = ?, primary_crops = ?,
        notifications_on = ?, preferred_language = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(name, phone, district, state, farmSize, primaryCrops, notificationsOn, preferredLanguage, request.farmer.id);

  const updated = db.prepare('SELECT * FROM farmers WHERE id = ?').get(request.farmer.id);
  return response.json({ farmer: sanitizeFarmer(updated) });
});

export default router;
