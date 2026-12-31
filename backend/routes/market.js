import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { callGeminiJson, isGeminiConfigured } from '../utils/gemini.js';
import { fetchLiveMsambPrices } from '../utils/msamb.js';
import { demoBuyers, demoMarkets } from '../../frontend/js/data.js';

const router = Router();
let livePricesCache = { data: null, expiresAt: 0 };
const CACHE_TTL_MS = 15 * 60 * 1000;

async function fetchLiveMandiPrices() {
  const apiKey = process.env.DATA_GOV_API_KEY;
  if (!apiKey) return null;
  if (livePricesCache.data && livePricesCache.expiresAt > Date.now()) {
    return livePricesCache.data;
  }
  const resourceId = '9ef84268-d588-465a-a308-a864a43d0070';
  const url = `https://api.data.gov.in/resource/${resourceId}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=20&filters[state]=Maharashtra`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const json = await res.json();
  const records = Array.isArray(json.records) ? json.records : [];
  if (!records.length) return null;
  const mapped = records.map((rec) => {
    const crop = String(rec.commodity || 'Crop');
    const min = Number(rec.min_price || 0);
    const max = Number(rec.max_price || 0);
    const modal = Number(rec.modal_price || 0);
    return {
      crop,
      key: crop.toLowerCase().replace(/\s+/g, ''),
      category: 'vegetable',
      icon: '✿',
      market: `${rec.market || rec.district || 'Maharashtra'} APMC`,
      min,
      max,
      modal,
      change: '+0.0%',
      trend: 'up',
      bars: [8, 9, 10, 10, 11, 12, 12],
      series: [min || modal, modal, max || modal],
    };
  });
  livePricesCache = { data: mapped, expiresAt: Date.now() + CACHE_TTL_MS };
  return mapped;
}

router.get('/prices', async (request, response) => {
  const category = String(request.query?.category || 'all').trim();
  const market = String(request.query?.market || 'all').trim();
  const q = String(request.query?.q || '').trim().toLowerCase();
  const forceRefresh = request.query?.refresh === '1';

  let sourceList = demoMarkets;
  let source = 'demo-reference';
  let updatedAt = '';
  let fetchedAt = new Date().toISOString();

  try {
    const msamb = await fetchLiveMsambPrices(forceRefresh);
    if (msamb?.prices?.length) {
      sourceList = msamb.prices;
      source = 'msamb-live';
      updatedAt = msamb.updatedAt;
      fetchedAt = msamb.fetchedAt || fetchedAt;
    } else {
      const live = await fetchLiveMandiPrices();
      if (live?.length) {
        sourceList = live;
        source = 'agmarknet-live';
      }
    }
  } catch { /* fallback to demoMarkets */ }

  const items = sourceList.filter((row) => {
    const matchCategory = category === 'all' || row.category === category;
    const matchMarket = market === 'all' || row.market === market;
    const matchQuery = !q || row.crop.toLowerCase().includes(q) || row.market.toLowerCase().includes(q);
    return matchCategory && matchMarket && matchQuery;
  });

  return response.json({ prices: items, source, updatedAt, fetchedAt });
});

router.get('/buyers', (_request, response) => {
  return response.json({ buyers: demoBuyers, source: 'demo-directory' });
});

router.get('/enquiries', requireAuth, (request, response) => {
  const rows = db.prepare(`
    SELECT id, buyer_name AS buyer, contact_name AS contactName, contact_phone AS contactPhone,
           message, status, created_at AS createdAt
    FROM enquiries
    WHERE farmer_id = ?
    ORDER BY id DESC
    LIMIT 20
  `).all(request.farmer.id);

  return response.json({ enquiries: rows });
});

router.post('/enquiries', requireAuth, (request, response) => {
  const buyerName = String(request.body?.buyer || '').trim();
  const contactName = String(request.body?.name || request.farmer.name || '').trim();
  const contactPhone = String(request.body?.phone || request.farmer.phone || '').trim();
  const message = String(request.body?.message || '').trim();

  if (!buyerName || !contactName || !contactPhone || !message) {
    return response.status(400).json({ error: 'Buyer, contact name, phone, and message are required.' });
  }

  const insert = db.prepare(`
    INSERT INTO enquiries (farmer_id, buyer_name, contact_name, contact_phone, message, status)
    VALUES (?, ?, ?, ?, ?, 'submitted')
  `).run(request.farmer.id, buyerName, contactName, contactPhone, message);

  const enquiry = db.prepare(`
    SELECT id, buyer_name AS buyer, contact_name AS contactName, contact_phone AS contactPhone,
           message, status, created_at AS createdAt
    FROM enquiries
    WHERE id = ?
  `).get(insert.lastInsertRowid);

  return response.status(201).json({ enquiry });
});

router.post('/analyze', async (request, response) => {
  const crop = String(request.body?.crop || '').trim();
  const market = String(request.body?.market || '').trim();
  const min = Number(request.body?.min || 0);
  const max = Number(request.body?.max || 0);
  const modal = Number(request.body?.modal || 0);
  const series = Array.isArray(request.body?.series) ? request.body.series.map(Number).filter(Number.isFinite) : [];
  const language = String(request.body?.language || 'en').trim();

  if (!crop || !market || !modal) {
    return response.status(400).json({ error: 'Crop, market, and modal price are required.' });
  }
  if (!isGeminiConfigured()) {
    return response.status(503).json({
      error: 'Gemini AI is not configured on the server (missing GEMINI_API_KEY).',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  const first = series[0] || modal;
  const last = series[series.length - 1] || modal;
  const pct = first > 0 ? Number((((last - first) / first) * 100).toFixed(2)) : 0;
  const direction = pct > 0.5 ? 'increasing' : pct < -0.5 ? 'decreasing' : 'stable';

  try {
    const ai = await callGeminiJson({
      language,
      prompt: `You are an agricultural market analyst for Maharashtra APMCs.
Analyze this exact mandi price data (do NOT invent different numbers):
- Crop: ${crop}
- Market: ${market}
- Min price: ₹${min}/quintal, Max price: ₹${max}/quintal, Modal price: ₹${modal}/quintal
- Recent 7-day series: [${series.join(', ')}]
- Computed 7-day change: ${pct}% (${direction})

Return JSON with exactly these keys:
{
  "direction": "${direction}",
  "percentChange": ${pct},
  "analysis": "1-2 clear sentences explaining the price movement and spread between min/max/modal",
  "sellingTip": "1-2 practical sentences on holding vs selling or grading for better price",
  "disclaimer": "1 short sentence reminding the farmer to verify today's live auction rate at the APMC"
}`,
    });

    return response.json({
      analysisSource: 'gemini-ai',
      direction,
      percentChange: pct,
      analysis: String(ai.analysis || ''),
      sellingTip: String(ai.sellingTip || ''),
      disclaimer: String(ai.disclaimer || ''),
    });
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Gemini AI market analysis failed.',
      code: err.code || 'GEMINI_ERROR',
    });
  }
});

export default router;
