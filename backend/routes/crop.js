import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(currentDir, '../uploads/crops');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function saveBase64CropImage(imageData) {
  if (!imageData || typeof imageData !== 'string') return '';
  const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Unsupported image format. Use JPG, PNG, or WEBP.');
  }
  const ext = ALLOWED_MIME[match[1]];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 3 * 1024 * 1024) {
    throw new Error('Uploaded image exceeds 3 MB server limit.');
  }
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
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

async function analyzeWithGemini(cropType, imageData) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !imageData) return null;
  const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: `You are an agricultural assistant for Maharashtra farmers. Inspect this ${cropType} plant/leaf photo and respond briefly in plain text: probable issue (or healthy), visible signs, and 2-3 safe care tips. Remind the farmer to confirm with a local agricultural expert.` },
          { inline_data: { mime_type: match[1], data: match[2] } },
        ],
      }],
    }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

router.post('/scans', requireAuth, async (request, response) => {
  const cropType = String(request.body?.cropType || '').trim();
  const fileName = String(request.body?.fileName || 'crop-photo.jpg').trim().slice(0, 120);
  let diagnosis = String(request.body?.diagnosis || 'Simulated demo check').trim().slice(0, 320);

  if (!cropType) {
    return response.status(400).json({ error: 'Crop type is required.' });
  }

  let imagePath = '';
  try {
    if (request.body?.imageData) {
      imagePath = saveBase64CropImage(request.body.imageData);
    }
  } catch (err) {
    return response.status(400).json({ error: err.message });
  }

  let analysisSource = 'simulated';
  try {
    const aiText = await analyzeWithGemini(cropType, request.body?.imageData);
    if (aiText) {
      diagnosis = aiText.slice(0, 320);
      analysisSource = 'gemini-ai';
    }
  } catch { /* keep simulated diagnosis */ }

  const insert = db.prepare(`
    INSERT INTO crop_scans (farmer_id, crop_type, file_name, image_path, diagnosis)
    VALUES (?, ?, ?, ?, ?)
  `).run(request.farmer.id, cropType, fileName, imagePath, diagnosis);

  const scan = db.prepare(`
    SELECT id, crop_type AS cropType, file_name AS fileName, image_path AS imagePath, diagnosis, created_at AS createdAt
    FROM crop_scans
    WHERE id = ?
  `).get(insert.lastInsertRowid);

  return response.status(201).json({ scan, analysisSource });
});

export default router;
