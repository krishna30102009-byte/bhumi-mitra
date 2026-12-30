import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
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

  let sourceList = demoMarkets;
  let source = 'demo-reference';
  try {
    const live = await fetchLiveMandiPrices();
    if (live?.length) {
      sourceList = live;
      source = 'agmarknet-live';
    }
  } catch { /* fallback to demoMarkets */ }

  const items = sourceList.filter((row) => {
    const matchCategory = category === 'all' || row.category === category;
    const matchMarket = market === 'all' || row.market === market;
    const matchQuery = !q || row.crop.toLowerCase().includes(q) || row.market.toLowerCase().includes(q);
    return matchCategory && matchMarket && matchQuery;
  });

  return response.json({ prices: items, source });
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

export default router;
