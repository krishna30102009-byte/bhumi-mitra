import { Router } from 'express';
import { db } from '../db/database.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { callGeminiJson, isGeminiConfigured } from '../utils/gemini.js';

const router = Router();
const VALID_SOIL_TYPES = new Set([
  'black', 'medium_black', 'red', 'loamy', 'sandy', 'clay', 'alluvial', 'saline', 'unknown', 'other',
]);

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
  const soilType = String(request.body?.soilType || 'unknown').trim().slice(0, 60);
  if (!soilType) {
    return response.status(400).json({ error: 'Soil type is required.' });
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
    FROM soil_reports WHERE id = ?
  `).get(insert.lastInsertRowid);

  return response.status(201).json({ report });
});

router.post('/analyze', optionalAuth, async (request, response) => {
  const rawSoilType = String(request.body?.soilType || 'unknown').trim().slice(0, 60);
  const customSoil = String(request.body?.customSoil || '').trim().slice(0, 80);
  const soilType = rawSoilType === 'other' && customSoil ? customSoil : rawSoilType;
  const language = String(request.body?.language || 'en').trim();
  const district = String(request.body?.district || 'Maharashtra').trim();

  if (!rawSoilType || (!VALID_SOIL_TYPES.has(rawSoilType) && !customSoil)) {
    return response.status(400).json({ error: 'Please select or enter a soil type.' });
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

  if (!isGeminiConfigured()) {
    return response.status(503).json({
      error: 'Gemini AI is not configured on the server (missing GEMINI_API_KEY). No fake soil advice will be shown.',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  try {
    const ai = await callGeminiJson({
      language,
      prompt: `You are an agronomist advising a farmer in ${district}, Maharashtra.
Analyze ONLY these provided soil test inputs (if a value is null, state it was not provided and do not invent it):
- Soil type: ${soilType}
- Soil pH: ${ph ?? 'not provided'}
- Nitrogen (N, kg/ha): ${nitrogen ?? 'not provided'}
- Phosphorus (P, kg/ha): ${phosphorus ?? 'not provided'}
- Potassium (K, kg/ha): ${potassium ?? 'not provided'}

Return JSON with exactly these keys:
{
  "summary": "1-2 sentence accurate soil health summary based only on provided inputs",
  "phAssessment": "short pH interpretation or note that pH was not provided",
  "recommendations": [
    { "crop": "Crop 1", "reason": "why it fits this soil/region", "tone": "green" },
    { "crop": "Crop 2", "reason": "why it fits this soil/region", "tone": "gold" },
    { "crop": "Crop 3", "reason": "why it fits this soil/region", "tone": "purple" }
  ],
  "fertilizerTip": "1-2 practical nutrient management sentences (mentioning lab testing if N/P/K missing)",
  "disclaimer": "1 short sentence advising local Soil Health Card / KVK confirmation"
}`,
    });

    let report = null;
    if (request.farmer) {
      const insert = db.prepare(`
        INSERT INTO soil_reports (farmer_id, soil_type, ph, nitrogen, phosphorus, potassium)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(request.farmer.id, soilType, ph, nitrogen, phosphorus, potassium);
      report = db.prepare(`
        SELECT id, soil_type AS soilType, ph, nitrogen, phosphorus, potassium, created_at AS createdAt
        FROM soil_reports WHERE id = ?
      `).get(insert.lastInsertRowid);
    }

    return response.status(201).json({
      analysisSource: 'gemini-ai',
      analysis: {
        summary: String(ai.summary || ''),
        phAssessment: String(ai.phAssessment || ''),
        recommendations: Array.isArray(ai.recommendations) ? ai.recommendations.slice(0, 3) : [],
        fertilizerTip: String(ai.fertilizerTip || ''),
        disclaimer: String(ai.disclaimer || ''),
      },
      report,
    });
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Gemini AI soil analysis failed. Please try again.',
      code: err.code || 'GEMINI_ERROR',
    });
  }
});

export default router;
