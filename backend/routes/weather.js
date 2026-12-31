import { Router } from 'express';
import { districtWeather } from '../../frontend/js/data.js';

const router = Router();
const weatherCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function mapWmoCode(code) {
  if (code === 0) return { icon: '☀', kind: 'sun', conditionKey: 'clearSunny' };
  if ([1, 2, 3, 45, 48].includes(code)) return { icon: '☁', kind: 'cloud', conditionKey: 'partlyCloudy' };
  return { icon: '☂', kind: 'rain', conditionKey: 'lightShowers' };
}

function compassDir(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

async function fetchOpenMeteo(lat, lon, baseTemplate) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FKolkata&forecast_days=7`;
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
  const raw = await response.json();

  const cur = raw.current || {};
  const daily = raw.daily || {};
  const curMeta = mapWmoCode(cur.weather_code);
  const rainChance = Number(daily.precipitation_probability_max?.[0] ?? baseTemplate.rainChance);
  const windSpeed = Math.round(Number(cur.wind_speed_10m ?? baseTemplate.windSpeed));
  const temp = Math.round(Number(cur.temperature_2m ?? baseTemplate.temp));
  const humidity = Math.round(Number(cur.relative_humidity_2m ?? baseTemplate.humidity));
  const rainfall = `${Number(cur.precipitation ?? 0).toFixed(1)} mm`;
  const uvMax = Math.round(Number(daily.uv_index_max?.[0] ?? 5));
  const uvLabel = uvMax >= 8 ? 'Very High' : uvMax >= 6 ? 'High' : uvMax >= 3 ? 'Moderate' : 'Low';

  const forecast = (daily.time || []).slice(0, 7).map((isoDate, i) => {
    const d = new Date(isoDate);
    const short = d.toLocaleDateString('en-US', { weekday: 'short' });
    const meta = mapWmoCode(daily.weather_code?.[i]);
    return {
      day: i === 0 ? 'Today' : short,
      short,
      icon: meta.icon,
      kind: meta.kind,
      high: Math.round(Number(daily.temperature_2m_max?.[i] ?? temp)),
      low: Math.round(Number(daily.temperature_2m_min?.[i] ?? temp - 8)),
      rain: Number(daily.precipitation_probability_max?.[i] ?? 0),
    };
  });

  const tomorrowRain = forecast[1]?.rain ?? 0;
  const highRain = rainChance >= 50 || tomorrowRain >= 50;
  const isHot = (forecast[0]?.high ?? temp) >= 34;
  const alertTitleKey = highRain ? 'kolhapurAlertTitle' : tomorrowRain >= 30 ? 'tomorrowRain' : isHot ? 'nagpurAlertTitle' : 'tomorrowRain';
  const alertSubKey = highRain ? 'kolhapurAlertSub' : tomorrowRain >= 30 ? 'tomorrowRainSub' : isHot ? 'nagpurAlertSub' : 'sprayingAdvice';

  return {
    ...baseTemplate,
    temp,
    diff: temp >= baseTemplate.temp ? `↑ ${Math.max(1, temp - baseTemplate.temp)}°` : `↓ ${Math.max(1, baseTemplate.temp - temp)}°`,
    humidity,
    rainChance,
    rainfall,
    windSpeed,
    windDir: compassDir(Number(cur.wind_direction_10m ?? 315)),
    uv: `${uvMax} · ${uvLabel}`,
    icon: curMeta.icon,
    conditionKey: curMeta.conditionKey,
    rainRiskKey: rainChance >= 50 ? 'high' : rainChance >= 25 ? 'moderate' : 'low',
    bestWindow: highRain ? 'Pause spraying today' : '8 AM – 11 AM',
    alertTitleKey,
    alertSubKey,
    forecast: forecast.length === 7 ? forecast : baseTemplate.forecast,
  };
}

router.get('/', async (request, response) => {
  const requestedDistrict = String(request.query?.district || 'Nashik, Maharashtra').trim();
  const resolvedDistrict = districtWeather[requestedDistrict] ? requestedDistrict : 'Nashik, Maharashtra';
  const baseTemplate = districtWeather[resolvedDistrict];
  const lat = request.query?.lat ? Number(request.query.lat) : baseTemplate.coords.lat;
  const lon = request.query?.lon ? Number(request.query.lon) : baseTemplate.coords.lon;
  const forceRefresh = request.query?.refresh === '1';
  const cacheKey = `${resolvedDistrict}:${lat.toFixed(2)},${lon.toFixed(2)}`;

  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return response.json({ ...cached.payload, cached: true });
  }

  try {
    const liveWeather = await fetchOpenMeteo(lat, lon, baseTemplate);
    const payload = {
      district: resolvedDistrict,
      coords: { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) },
      fetchedAt: new Date().toISOString(),
      weather: liveWeather,
      source: 'open-meteo-live',
      cached: false,
    };
    weatherCache.set(cacheKey, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
    return response.json(payload);
  } catch {
    const payload = {
      district: resolvedDistrict,
      fetchedAt: new Date().toISOString(),
      weather: baseTemplate,
      source: 'demo-fallback',
      cached: false,
    };
    return response.json(payload);
  }
});

export default router;
