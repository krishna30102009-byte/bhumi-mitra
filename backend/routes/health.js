import { Router } from 'express';
import { isRealOtpConfigured } from '../utils/mailer.js';

const router = Router();

// Health endpoint to confirm Express, SQLite database, and auth status.
router.get('/health', (_request, response) => {
  response.json({
    status: 'ok',
    app: 'Bhumi Mitra',
    stage: 'phase-3-live-ready',
    integrations: {
      database: 'sqlite',
      auth: true,
      realOtpConfigured: isRealOtpConfigured(),
      profile: true,
      soil: true,
      cropScans: true,
      cropAiConfigured: Boolean(process.env.GEMINI_API_KEY),
      market: true,
      marketLiveConfigured: Boolean(process.env.DATA_GOV_API_KEY),
      weather: 'open-meteo-live',
      offlineServiceWorker: true,
    },
  });
});

export default router;
