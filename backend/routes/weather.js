import { Router } from 'express';
import { districtWeather } from '../../frontend/js/data.js';

const router = Router();
const weatherCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

router.get('/', (request, response) => {
  const district = String(request.query?.district || 'Nashik, Maharashtra').trim();
  const cached = weatherCache.get(district);
  if (cached && cached.expiresAt > Date.now()) {
    return response.json({ ...cached.payload, cached: true });
  }

  const data = districtWeather[district] || districtWeather['Nashik, Maharashtra'];
  const resolvedDistrict = districtWeather[district] ? district : 'Nashik, Maharashtra';
  const payload = {
    district: resolvedDistrict,
    weather: data,
    source: 'demo-reference',
    cached: false,
  };

  weatherCache.set(resolvedDistrict, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
  return response.json(payload);
});

export default router;
