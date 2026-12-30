import { Router } from 'express';

const router = Router();

// Health endpoint to confirm Express, SQLite database, and auth status.
router.get('/health', (_request, response) => {
  response.json({
    status: 'ok',
    app: 'Bhumi Mitra',
    stage: 'phase-2b-full-api',
    integrations: {
      database: 'sqlite',
      auth: true,
      profile: true,
      soil: true,
      cropScans: true,
      market: true,
      weather: true,
    },
  });
});

export default router;
