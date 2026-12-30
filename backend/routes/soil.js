import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const VALID_SOIL_TYPES = new Set(['black', 'loamy', 'sandy', 'clay', 'unknown']);

function toOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
}

router.get('/reports', requireAuth, (request, response) => {
  const rows = db.prepare(`
    SELECT id, soil_type AS soilType, ph, nitrogen, phosphorus, potassium, created_at AS createdAt
    FROM soil_reports
    WHERE farmer_id = ?
    ORDER BY id DESC
    LIMIT 20
  `).all(request.farmer.id);

  return response.json({ reports: rows });
});

router.post('/reports', requireAuth, (request, response) => {
  const soilType = String(request.body?.soilType || 'unknown').trim();
  if (!VALID_SOIL_TYPES.has(soilType)) {
    return response.status(400).json({ error: 'Invalid soil type.' });
  }

  const ph = toOptionalNumber(request.body?.ph);
  const nitrogen = toOptionalNumber(request.body?.nitrogen);
  const phosphorus = toOptionalNumber(request.body?.phosphorus);
  const potassium = toOptionalNumber(request.body?.potassium);

  if (Number.isNaN(ph) || (ph !== null && (ph < 0 || ph > 14))) {
    return response.status(400).json({ error: 'Soil pH must be between 0 and 14.' });
  }
  if ([nitrogen, phosphorus, potassium].some((val) => Number.isNaN(val) || (val !== null && val < 0))) {
    return response.status(400).json({ error: 'Nutrient values must be non-negative numbers.' });
  }

  const insert = db.prepare(`
    INSERT INTO soil_reports (farmer_id, soil_type, ph, nitrogen, phosphorus, potassium)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(request.farmer.id, soilType, ph, nitrogen, phosphorus, potassium);

  const report = db.prepare(`
    SELECT id, soil_type AS soilType, ph, nitrogen, phosphorus, potassium, created_at AS createdAt
    FROM soil_reports
    WHERE id = ?
  `).get(insert.lastInsertRowid);

  return response.status(201).json({ report });
});

export default router;
