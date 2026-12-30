import { Router } from 'express';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { demoBuyers, demoMarkets } from '../../frontend/js/data.js';

const router = Router();

router.get('/prices', (request, response) => {
  const category = String(request.query?.category || 'all').trim();
  const market = String(request.query?.market || 'all').trim();
  const q = String(request.query?.q || '').trim().toLowerCase();

  const items = demoMarkets.filter((row) => {
    const matchCategory = category === 'all' || row.category === category;
    const matchMarket = market === 'all' || row.market === market;
    const matchQuery = !q || row.crop.toLowerCase().includes(q) || row.market.toLowerCase().includes(q);
    return matchCategory && matchMarket && matchQuery;
  });

  return response.json({ prices: items, source: 'demo-reference' });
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
