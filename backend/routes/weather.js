import { Router } from 'express';
import { districtWeather } from '../../frontend/js/data.js';

const router = Router();
const weatherCache = new Map();
const geoCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const GEO_TTL_MS = 60 * 60 * 1000;

export function mapWmoCode(code) {
  const num = Number(code);
  if (num === 0) return { icon: '☀', kind: 'sun', conditionKey: 'clearSunny', label: 'Clear sky' };
  if (num === 1) return { icon: '☀', kind: 'sun', conditionKey: 'mainlyClear', label: 'Mainly clear' };
  if (num === 2) return { icon: '⛅', kind: 'cloud', conditionKey: 'partlyCloudy', label: 'Partly cloudy' };
  if (num === 3) return { icon: '☁', kind: 'cloud', conditionKey: 'overcast', label: 'Overcast' };
  if (num === 45 || num === 48) return { icon: '☁', kind: 'cloud', conditionKey: 'foggy', label: 'Fog' };
  if ([51, 53, 55, 56, 57].includes(num)) return { icon: '☂', kind: 'rain', conditionKey: 'drizzle', label: 'Drizzle' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(num)) return { icon: '☂', kind: 'rain', conditionKey: 'lightShowers', label: 'Rain / Showers' };
  if ([95, 96, 99].includes(num)) return { icon: '⛈', kind: 'rain', conditionKey: 'thunderstorm', label: 'Thunderstorm' };
  return { icon: '☁', kind: 'cloud', conditionKey: 'partlyCloudy', label: 'Partly cloudy' };
}

function compassDir(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

function formatHourLabel(isoTime) {
  if (!isoTime) return '';
  const parts = String(isoTime).split('T');
  const hhmm = parts[1] || '';
  const hour = Number(hhmm.split(':')[0]);
  if (!Number.isFinite(hour)) return hhmm;
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function computeBestSprayingWindow(hourlyList) {
  const daytime = hourlyList.filter((h) => h.hour >= 6 && h.hour <= 18);
  const goodHours = daytime.filter((h) => h.rain <= 20 && h.windSpeed <= 15);
  if (!goodHours.length) {
    return 'Pause spraying today';
  }
  const start = goodHours[0];
  let end = start;
  for (let i = 1; i < goodHours.length; i += 1) {
    if (goodHours[i].hour === end.hour + 1) {
      end = goodHours[i];
      if (end.hour - start.hour >= 3) break;
    } else {
      break;
    }
  }
  return `${formatHourLabel(`${end.iso.split('T')[0]}T${String(start.hour).padStart(2, '0')}:00`)} – ${formatHourLabel(`${end.iso.split('T')[0]}T${String(Math.min(23, end.hour + 1)).padStart(2, '0')}:00`)}`;
}

export async function fetchOpenMeteoLive(lat, lon, labelName = 'Selected location') {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'uv_index_max',
      'wind_speed_10m_max',
      'sunrise',
      'sunset',
    ].join(','),
    timezone: 'auto',
    past_days: '1',
    forecast_days: '7',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);
  const raw = await response.json();

  const cur = raw.current || {};
  const daily = raw.daily || {};
  const hourly = raw.hourly || {};
  const curMeta = mapWmoCode(cur.weather_code);

  // With past_days=1, index 0 = yesterday, index 1 = today
  const yesterdayMax = Number(daily.temperature_2m_max?.[0] ?? cur.temperature_2m ?? 0);
  const todayMax = Number(daily.temperature_2m_max?.[1] ?? cur.temperature_2m ?? 0);
  const diffNum = Math.round(todayMax - yesterdayMax);
  const diff = diffNum === 0 ? '0°' : diffNum > 0 ? `↑ ${diffNum}°` : `↓ ${Math.abs(diffNum)}°`;

  const temp = Math.round(Number(cur.temperature_2m ?? todayMax));
  const feelsLike = Math.round(Number(cur.apparent_temperature ?? temp));
  const humidity = Math.round(Number(cur.relative_humidity_2m ?? 0));
  const cloudCover = Math.round(Number(cur.cloud_cover ?? 0));
  const pressure = Math.round(Number(cur.surface_pressure ?? 0));
  const windSpeed = Math.round(Number(cur.wind_speed_10m ?? 0));
  const windGusts = Math.round(Number(cur.wind_gusts_10m ?? windSpeed));
  const windDir = compassDir(Number(cur.wind_direction_10m ?? 0));
  const rainfallMm = Number(cur.precipitation ?? 0);
  const rainfall = `${rainfallMm.toFixed(1)} mm`;
  const rainSumToday = Number(daily.precipitation_sum?.[1] ?? rainfallMm);
  const rainChance = Number(daily.precipitation_probability_max?.[1] ?? 0);
  const uvMax = Math.round(Number(daily.uv_index_max?.[1] ?? 0));
  const uvLabel = uvMax >= 8 ? 'Very High' : uvMax >= 6 ? 'High' : uvMax >= 3 ? 'Moderate' : 'Low';
  const sunrise = formatHourLabel(daily.sunrise?.[1]);
  const sunset = formatHourLabel(daily.sunset?.[1]);

  const forecast = [];
  const totalDays = (daily.time || []).length;
  for (let i = 1; i < Math.min(totalDays, 8); i += 1) {
    const isoDate = daily.time[i];
    const d = new Date(`${isoDate}T12:00:00`);
    const short = d.toLocaleDateString('en-US', { weekday: 'short' });
    const meta = mapWmoCode(daily.weather_code?.[i]);
    forecast.push({
      date: isoDate,
      day: i === 1 ? 'Today' : short,
      short,
      icon: meta.icon,
      kind: meta.kind,
      condition: meta.label,
      high: Math.round(Number(daily.temperature_2m_max?.[i] ?? temp)),
      low: Math.round(Number(daily.temperature_2m_min?.[i] ?? temp - 8)),
      rain: Number(daily.precipitation_probability_max?.[i] ?? 0),
      rainMm: Number(daily.precipitation_sum?.[i] ?? 0),
      windMax: Math.round(Number(daily.wind_speed_10m_max?.[i] ?? windSpeed)),
    });
  }

  // Extract next 12 hours starting from current local time in API response
  const currentIso = String(cur.time || '').slice(0, 13);
  const hourlyTimes = hourly.time || [];
  let startIdx = hourlyTimes.findIndex((t) => String(t).slice(0, 13) === currentIso);
  if (startIdx < 0) startIdx = 24;

  const next12Hours = [];
  const todayHourlyForSpray = [];
  const todayDateStr = String(daily.time?.[1] || currentIso.slice(0, 10));

  for (let i = 0; i < hourlyTimes.length; i += 1) {
    const iso = hourlyTimes[i];
    const hour = Number(String(iso).split('T')[1]?.split(':')[0] ?? 0);
    const meta = mapWmoCode(hourly.weather_code?.[i]);
    const item = {
      iso,
      hour,
      label: formatHourLabel(iso),
      temp: Math.round(Number(hourly.temperature_2m?.[i] ?? temp)),
      humidity: Math.round(Number(hourly.relative_humidity_2m?.[i] ?? humidity)),
      rain: Number(hourly.precipitation_probability?.[i] ?? 0),
      rainMm: Number(hourly.precipitation?.[i] ?? 0),
      windSpeed: Math.round(Number(hourly.wind_speed_10m?.[i] ?? windSpeed)),
      icon: meta.icon,
      kind: meta.kind,
    };
    if (String(iso).startsWith(todayDateStr)) todayHourlyForSpray.push(item);
    if (i >= startIdx && next12Hours.length < 12) next12Hours.push(item);
  }

  const bestWindow = computeBestSprayingWindow(todayHourlyForSpray.filter((h) => h.hour >= (next12Hours[0]?.hour ?? 6)));
  const tomorrowRain = forecast[1]?.rain ?? 0;
  const highRain = rainChance >= 50 || tomorrowRain >= 50;
  const isHot = (forecast[0]?.high ?? temp) >= 34;
  const alertTitleKey = highRain ? 'kolhapurAlertTitle' : tomorrowRain >= 30 ? 'tomorrowRain' : isHot ? 'nagpurAlertTitle' : 'goodSprayingWindow';
  const alertSubKey = highRain ? 'kolhapurAlertSub' : tomorrowRain >= 30 ? 'tomorrowRainSub' : isHot ? 'nagpurAlertSub' : 'sprayingAdvice';

  return {
    locationName: labelName,
    timezone: raw.timezone || 'Asia/Kolkata',
    elevation: raw.elevation ?? null,
    observedAt: cur.time || new Date().toISOString(),
    temp,
    feelsLike,
    diff,
    humidity,
    cloudCover,
    pressure,
    rainChance,
    rainfall,
    rainSumToday: `${rainSumToday.toFixed(1)} mm`,
    windSpeed,
    windGusts,
    windDir,
    uv: `${uvMax} · ${uvLabel}`,
    uvMax,
    sunrise,
    sunset,
    icon: curMeta.icon,
    conditionKey: curMeta.conditionKey,
    conditionLabel: curMeta.label,
    weatherCode: Number(cur.weather_code ?? 0),
    rainRiskKey: rainChance >= 50 ? 'high' : rainChance >= 25 ? 'moderate' : 'low',
    bestWindow,
    alertTitleKey,
    alertSubKey,
    forecast,
    hourly: next12Hours,
  };
}

router.get('/search', async (request, response) => {
  const q = String(request.query?.q || '').trim();
  if (q.length < 2) {
    return response.status(400).json({ error: 'Enter at least 2 characters to search a location.' });
  }
  const cacheKey = q.toLowerCase();
  const cached = geoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return response.json({ results: cached.results, cached: true });
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json&countryCode=IN`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
    const data = await res.json();
    const results = (data.results || []).map((item) => ({
      name: item.name,
      admin1: item.admin1 || '',
      admin2: item.admin2 || '',
      country: item.country || 'India',
      label: [item.name, item.admin1].filter(Boolean).join(', '),
      lat: Number(item.latitude.toFixed(4)),
      lon: Number(item.longitude.toFixed(4)),
    }));
    geoCache.set(cacheKey, { results, expiresAt: Date.now() + GEO_TTL_MS });
    return response.json({ results, source: 'open-meteo-geocoding', cached: false });
  } catch (err) {
    return response.status(502).json({ error: err.message || 'Location search failed.' });
  }
});

router.get('/', async (request, response) => {
  const requestedDistrict = String(request.query?.district || 'Nashik, Maharashtra').trim();
  const matchedPreset = districtWeather[requestedDistrict];
  const rawLat = request.query?.lat !== undefined ? Number(request.query.lat) : NaN;
  const rawLon = request.query?.lon !== undefined ? Number(request.query.lon) : NaN;
  const hasCoords = Number.isFinite(rawLat) && Number.isFinite(rawLon) && Math.abs(rawLat) <= 90 && Math.abs(rawLon) <= 180;

  const lat = hasCoords ? rawLat : (matchedPreset?.coords.lat ?? districtWeather['Nashik, Maharashtra'].coords.lat);
  const lon = hasCoords ? rawLon : (matchedPreset?.coords.lon ?? districtWeather['Nashik, Maharashtra'].coords.lon);
  const labelName = requestedDistrict || (hasCoords ? `${lat.toFixed(2)}, ${lon.toFixed(2)}` : 'Nashik, Maharashtra');
  const forceRefresh = request.query?.refresh === '1';
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;

  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return response.json({ ...cached.payload, district: labelName, cached: true });
  }

  try {
    const liveWeather = await fetchOpenMeteoLive(lat, lon, labelName);
    if (matchedPreset?.locationKey) {
      liveWeather.locationKey = matchedPreset.locationKey;
    }
    const payload = {
      district: labelName,
      coords: { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) },
      fetchedAt: new Date().toISOString(),
      weather: liveWeather,
      source: 'open-meteo-live',
      cached: false,
    };
    weatherCache.set(cacheKey, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
    return response.json(payload);
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Could not reach Open-Meteo live weather service.',
      source: 'open-meteo-error',
      district: labelName,
      coords: { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) },
    });
  }
});

export default router;
