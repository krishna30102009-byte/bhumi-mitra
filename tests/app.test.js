import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const testDbPath = path.join(os.tmpdir(), `bhumi-mitra-suite-${Date.now()}.db`);
process.env.DB_PATH = testDbPath;
process.env.NODE_ENV = 'test';
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.RESEND_API_KEY;
delete process.env.FAST2SMS_API_KEY;
delete process.env.GEMINI_API_KEY;

const { app } = await import('../backend/server.js');
const { db } = await import('../backend/db/database.js');

let server;
let baseUrl;
let authToken = '';
const testEmail = 'farmer.verify@gmail.com';
const testPassword = 'Bhumi@2026';

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  try { db.close(); } catch { /* ignore */ }
  for (const suffix of ['', '-wal', '-shm']) {
    const f = `${testDbPath}${suffix}`;
    try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch { /* ignore */ }
  }
});

describe('Bhumi Mitra Full-Stack Verification Suite', () => {
  it('1. Health endpoint reports live capabilities', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.status, 'ok');
    assert.equal(data.app, 'Bhumi Mitra');
    assert.equal(data.integrations.database, 'sqlite');
    assert.equal(data.integrations.auth, true);
    assert.equal(data.integrations.offlineServiceWorker, true);
  });

  it('2. Auth rejects fake/example emails and weak passwords', async () => {
    const fakeRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: 'example123@gmail.com', password: testPassword }),
    });
    assert.equal(fakeRes.status, 400);

    const weakRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: testEmail, password: '1234567' }),
    });
    assert.equal(weakRes.status, 400);
  });

  it('3. Signup, OTP verification, duplicate block, login, and profile sync work end-to-end', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ramesh Patil',
        email: testEmail,
        phone: '+91 98765 43210',
        password: testPassword,
        district: 'Nashik',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupData = await signupRes.json();
    assert.equal(signupData.verificationRequired, true);
    assert.match(signupData.devVerificationCode, /^\d{6}$/);

    // Unverified login must be blocked
    const unverifiedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword }),
    });
    assert.equal(unverifiedLogin.status, 403);

    // Wrong OTP must fail
    const badOtp = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, code: '000000' }),
    });
    assert.equal(badOtp.status, 400);

    // Correct OTP must succeed
    const goodOtp = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, code: signupData.devVerificationCode }),
    });
    assert.equal(goodOtp.status, 200);
    const verifiedData = await goodOtp.json();
    assert.ok(verifiedData.token);
    assert.equal(verifiedData.farmer.emailVerified, true);
    authToken = verifiedData.token;

    // Duplicate signup with verified email must be rejected (409)
    const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other', email: testEmail, password: testPassword }),
    });
    assert.equal(dupRes.status, 409);

    // Profile update persists
    const putProfile = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ name: 'Ramesh Patil', district: 'Pune', farmSize: '6.5', primaryCrops: 'Onion, Tomato' }),
    });
    assert.equal(putProfile.status, 200);
    const updated = await putProfile.json();
    assert.equal(updated.farmer.district, 'Pune');
    assert.equal(updated.farmer.farmSize, '6.5');
  });

  it('4. Soil reports validate pH/NPK and persist in SQLite', async () => {
    const badPh = await fetch(`${baseUrl}/api/soil/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ soilType: 'black', ph: 18 }),
    });
    assert.equal(badPh.status, 400);

    const postSoil = await fetch(`${baseUrl}/api/soil/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ soilType: 'black', ph: 6.8, nitrogen: 240, phosphorus: 22, potassium: 210 }),
    });
    assert.equal(postSoil.status, 201);

    const getSoil = await fetch(`${baseUrl}/api/soil/reports`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(getSoil.status, 200);
    const soilData = await getSoil.json();
    assert.equal(soilData.reports.length, 1);
    assert.equal(soilData.reports[0].ph, 6.8);
  });

  it('5. AI endpoints never return fake results when GEMINI_API_KEY is absent', async () => {
    const cropRes = await fetch(`${baseUrl}/api/crop/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cropType: 'onion',
        imageData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      }),
    });
    assert.equal(cropRes.status, 503);
    assert.equal((await cropRes.json()).code, 'GEMINI_NOT_CONFIGURED');

    const soilAiRes = await fetch(`${baseUrl}/api/soil/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ soilType: 'black', ph: 6.5 }),
    });
    assert.equal(soilAiRes.status, 503);

    const assistantRes = await fetch(`${baseUrl}/api/assistant/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Which organic spray for onion?', context: 'Purple blotch' }),
    });
    assert.equal(assistantRes.status, 503);
    assert.equal((await assistantRes.json()).code, 'GEMINI_NOT_CONFIGURED');
  });

  it('6. Market prices, buyers, and farmer enquiries work', async () => {
    const pricesRes = await fetch(`${baseUrl}/api/market/prices`);
    assert.equal(pricesRes.status, 200);
    const pricesData = await pricesRes.json();
    assert.ok(Array.isArray(pricesData.prices) && pricesData.prices.length >= 6);

    const buyersRes = await fetch(`${baseUrl}/api/market/buyers`);
    assert.equal(buyersRes.status, 200);
    assert.ok((await buyersRes.json()).buyers.length >= 3);

    const postEnq = await fetch(`${baseUrl}/api/market/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ buyer: 'GreenBasket Produce', name: 'Ramesh Patil', phone: '+91 98765 43210', message: '30 quintals onion ready' }),
    });
    assert.equal(postEnq.status, 201);

    const getEnq = await fetch(`${baseUrl}/api/market/enquiries`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    assert.equal(getEnq.status, 200);
    assert.equal((await getEnq.json()).enquiries.length, 1);
  });

  it('7. Weather (Open-Meteo live + geocoding + cache), push notifications, updates check, and admin stats respond cleanly', async () => {
    const weatherRes = await fetch(`${baseUrl}/api/weather?district=Nashik,%20Maharashtra&refresh=1`);
    assert.equal(weatherRes.status, 200);
    const weatherData = await weatherRes.json();
    assert.equal(weatherData.source, 'open-meteo-live');
    assert.equal(weatherData.cached, false);
    assert.equal(weatherData.weather.forecast.length, 7);
    assert.equal(weatherData.weather.hourly.length, 12);
    assert.ok(typeof weatherData.weather.temp === 'number');
    assert.ok(typeof weatherData.weather.feelsLike === 'number');
    assert.ok(typeof weatherData.weather.humidity === 'number');
    assert.ok(weatherData.weather.sunrise && weatherData.weather.sunset);
    assert.ok(weatherData.weather.bestWindow);

    // Second request should be served from cache
    const cachedRes = await fetch(`${baseUrl}/api/weather?district=Nashik,%20Maharashtra`);
    assert.equal(cachedRes.status, 200);
    assert.equal((await cachedRes.json()).cached, true);

    // Open-Meteo Geocoding API search
    const geoRes = await fetch(`${baseUrl}/api/weather/search?q=Satara`);
    assert.equal(geoRes.status, 200);
    const geoData = await geoRes.json();
    assert.equal(geoData.source, 'open-meteo-geocoding');
    assert.ok(geoData.results.length > 0);
    assert.ok(typeof geoData.results[0].lat === 'number');
    assert.ok(typeof geoData.results[0].lon === 'number');

    const vapidRes = await fetch(`${baseUrl}/api/notifications/vapid-public-key`);
    assert.equal(vapidRes.status, 200);
    assert.ok((await vapidRes.json()).publicKey.length > 20);

    const liveNotifRes = await fetch(`${baseUrl}/api/notifications/live?district=Nashik,%20Maharashtra`);
    assert.equal(liveNotifRes.status, 200);
    assert.ok((await liveNotifRes.json()).payload.title.includes('Bhumi Mitra'));

    const updateRes = await fetch(`${baseUrl}/api/updates/check`);
    assert.equal(updateRes.status, 200);
    assert.ok((await updateRes.json()).currentVersion);

    const statsRes = await fetch(`${baseUrl}/api/admin/stats`);
    assert.equal(statsRes.status, 200);
    const stats = await statsRes.json();
    assert.equal(stats.summary.totalUsers, 1);
    assert.equal(stats.summary.verifiedUsers, 1);
  });
});
