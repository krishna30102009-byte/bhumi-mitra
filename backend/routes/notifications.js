import { createRequire } from 'node:module';
import { Router } from 'express';
import { db } from '../db/database.js';
import { optionalAuth } from '../middleware/auth.js';
import { districtWeather } from '../../frontend/js/data.js';
import { fetchLiveMsambPrices } from '../utils/msamb.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

const router = Router();

function getOrCreateVapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY.trim(),
      privateKey: process.env.VAPID_PRIVATE_KEY.trim(),
    };
  }
  const pubRow = db.prepare("SELECT value FROM app_config WHERE key = 'vapid_public'").get();
  const privRow = db.prepare("SELECT value FROM app_config WHERE key = 'vapid_private'").get();
  if (pubRow?.value && privRow?.value) {
    return { publicKey: pubRow.value, privateKey: privRow.value };
  }
  const keys = webpush.generateVAPIDKeys();
  db.prepare("INSERT OR REPLACE INTO app_config (key, value) VALUES ('vapid_public', ?)").run(keys.publicKey);
  db.prepare("INSERT OR REPLACE INTO app_config (key, value) VALUES ('vapid_private', ?)").run(keys.privateKey);
  return keys;
}

const vapidKeys = getOrCreateVapidKeys();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:support@bhumimitra.app',
  vapidKeys.publicKey,
  vapidKeys.privateKey,
);

async function buildLiveAlertPayload(district = 'Nashik, Maharashtra') {
  const base = districtWeather[district] || districtWeather['Nashik, Maharashtra'];
  let temp = base.temp;
  let humidity = base.humidity;
  let rainChance = base.rainChance;
  let windSpeed = base.windSpeed;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${base.coords.lat}&longitude=${base.coords.lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=1`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const json = await r.json();
      temp = Math.round(Number(json.current?.temperature_2m ?? temp));
      humidity = Math.round(Number(json.current?.relative_humidity_2m ?? humidity));
      windSpeed = Math.round(Number(json.current?.wind_speed_10m ?? windSpeed));
      rainChance = Number(json.daily?.precipitation_probability_max?.[0] ?? rainChance);
    }
  } catch { /* use base fallback */ }

  let marketLine = 'Check MSAMB APMC rates in Market tab';
  try {
    const msamb = await fetchLiveMsambPrices();
    const top = msamb?.prices?.length
      ? [...msamb.prices].sort((a, b) => Math.abs(parseFloat(b.change)) - Math.abs(parseFloat(a.change)))[0]
      : null;
    if (top) {
      marketLine = `${top.crop} ₹${top.modal.toLocaleString('en-IN')}/qtl (${top.change} at ${top.market})`;
    }
  } catch { /* keep fallback */ }

  const city = district.split(',')[0];
  const sprayNote = rainChance >= 45 ? 'Pause spraying (rain risk)' : 'Good spray window 8-11 AM';
  return {
    title: `🌱 Bhumi Mitra · ${city} (${temp}°C, ${rainChance}% rain)`,
    body: `Humidity ${humidity}%, Wind ${windSpeed} km/h · ${sprayNote}. Top Mandi: ${marketLine}.`,
    url: '/#dashboard',
    meta: { city, temp, humidity, windSpeed, rainChance, marketLine },
  };
}

router.get('/live', async (request, response) => {
  const district = String(request.query?.district || 'Nashik, Maharashtra').trim();
  const payload = await buildLiveAlertPayload(district);
  return response.json({ payload });
});

router.get('/vapid-public-key', (_request, response) => {
  return response.json({ publicKey: vapidKeys.publicKey });
});

router.post('/subscribe', optionalAuth, (request, response) => {
  const sub = request.body?.subscription;
  const district = String(request.body?.district || 'Nashik, Maharashtra').trim();
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    return response.status(400).json({ error: 'Invalid push subscription object.' });
  }

  db.prepare(`
    INSERT INTO push_subscriptions (endpoint, farmer_id, district, keys_json)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      farmer_id = COALESCE(excluded.farmer_id, push_subscriptions.farmer_id),
      district = excluded.district,
      keys_json = excluded.keys_json
  `).run(sub.endpoint, request.farmer?.id || null, district, JSON.stringify(sub.keys));

  return response.status(201).json({ ok: true });
});

router.post('/send-live', optionalAuth, async (request, response) => {
  const district = String(request.body?.district || 'Nashik, Maharashtra').trim();
  const payload = await buildLiveAlertPayload(district);
  const subs = db.prepare('SELECT endpoint, keys_json FROM push_subscriptions').all();

  let pushed = 0;
  for (const row of subs) {
    try {
      const subscription = { endpoint: row.endpoint, keys: JSON.parse(row.keys_json) };
      await webpush.sendNotification(subscription, JSON.stringify(payload));
      pushed += 1;
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(row.endpoint);
      }
    }
  }

  return response.json({ ok: true, pushed, payload });
});

export function startNotificationScheduler(intervalMs = 30 * 60 * 1000) {
  const timer = setInterval(async () => {
    const subs = db.prepare('SELECT endpoint, district, keys_json FROM push_subscriptions').all();
    if (!subs.length) return;

    const byDistrict = new Map();
    for (const row of subs) {
      const district = row.district || 'Nashik, Maharashtra';
      if (!byDistrict.has(district)) {
        byDistrict.set(district, await buildLiveAlertPayload(district));
      }
      const payload = byDistrict.get(district);
      try {
        await webpush.sendNotification({ endpoint: row.endpoint, keys: JSON.parse(row.keys_json) }, JSON.stringify(payload));
      } catch (err) {
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(row.endpoint);
        }
      }
    }
  }, intervalMs);

  timer.unref();
  return timer;
}

export default router;
