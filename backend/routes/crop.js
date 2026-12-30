import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { db } from '../db/database.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { callGeminiJson, isGeminiConfigured } from '../utils/gemini.js';

const router = Router();
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(currentDir, '../uploads/crops');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function parseCropImage(imageData) {
  if (!imageData || typeof imageData !== 'string') return null;
  const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Unsupported image format. Use JPG, PNG, or WEBP.');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 3 * 1024 * 1024) {
    throw new Error('Uploaded image exceeds 3 MB server limit.');
  }
  return { mimeType: match[1], base64: match[2], buffer };
}

function saveCropFile(parsed) {
  const ext = ALLOWED_MIME[parsed.mimeType];
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, fileName), parsed.buffer);
  return `/uploads/crops/${fileName}`;
}

router.get('/scans', requireAuth, (request, response) => {
  const rows = db.prepare(`
    SELECT id, crop_type AS cropType, file_name AS fileName, image_path AS imagePath, diagnosis, created_at AS createdAt
    FROM crop_scans
    WHERE farmer_id = ?
    ORDER BY id DESC
    LIMIT 15
  `).all(request.farmer.id);

  return response.json({ scans: rows });
});

router.post('/analyze', optionalAuth, async (request, response) => {
  const cropType = String(request.body?.cropType || '').trim();
  const fileName = String(request.body?.fileName || 'crop-photo.jpg').trim().slice(0, 120);
  const language = String(request.body?.language || 'en').trim();

  if (!cropType) {
    return response.status(400).json({ error: 'Crop type is required.' });
  }
  if (!isGeminiConfigured()) {
    return response.status(503).json({
      error: 'Gemini AI is not configured on the server (missing GEMINI_API_KEY). No fake diagnosis will be shown.',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  let parsedImage;
  try {
    parsedImage = parseCropImage(request.body?.imageData);
  } catch (err) {
    return response.status(400).json({ error: err.message });
  }
  if (!parsedImage) {
    return response.status(400).json({ error: 'A valid crop photo is required for AI analysis.' });
  }

  try {
    const ai = await callGeminiJson({
      language,
      imageMimeType: parsedImage.mimeType,
      imageBase64: parsedImage.base64,
      prompt: `You are an experienced Maharashtra plant pathologist. Carefully inspect this photo of a ${cropType} plant/leaf.
If the photo is NOT a plant or leaf, or is too blurry to tell, say so honestly in "disease" and set "confidence" to "Low".
Otherwise, identify the most likely condition (or "Healthy" if no disease is visible).
Return JSON with these exact English keys (write all string values in the requested language):
{
  "disease": "short condition name",
  "confidence": "High / Medium / Low (translated to requested language)",
  "severity": "None / Mild / Moderate / Severe (translated to requested language)",
  "symptoms": "1-2 clear sentences describing only what is visible in the photo",
  "care": ["actionable safe step 1", "actionable safe step 2", "actionable safe step 3"],
  "disclaimer": "1 short sentence reminding the farmer to confirm with a local agricultural officer before spraying"
}`,
    });

    const imagePath = saveCropFile(parsedImage);
    let scan = null;
    if (request.farmer) {
      const insert = db.prepare(`
        INSERT INTO crop_scans (farmer_id, crop_type, file_name, image_path, diagnosis)
        VALUES (?, ?, ?, ?, ?)
      `).run(request.farmer.id, cropType, fileName, imagePath, String(ai.disease || 'AI Check').slice(0, 160));
      scan = db.prepare(`
        SELECT id, crop_type AS cropType, file_name AS fileName, image_path AS imagePath, diagnosis, created_at AS createdAt
        FROM crop_scans WHERE id = ?
      `).get(insert.lastInsertRowid);
    }

    return response.status(201).json({
      analysisSource: 'gemini-ai',
      result: {
        disease: String(ai.disease || 'Unknown'),
        confidence: String(ai.confidence || 'Medium'),
        severity: String(ai.severity || 'Moderate'),
        symptoms: String(ai.symptoms || ''),
        care: Array.isArray(ai.care) ? ai.care.map(String).slice(0, 4) : [],
        disclaimer: String(ai.disclaimer || ''),
      },
      scan,
    });
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Gemini AI analysis failed. Please try again.',
      code: err.code || 'GEMINI_ERROR',
    });
  }
});

export default router;
