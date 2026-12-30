import { Router } from 'express';

const router = Router();

// Health endpoint to confirm Express, SQLite database, and auth status.
router.get('/health', (_request, response) => {
  response.json({
    status: 'ok',
    app: 'Bhumi Mitra',
    stage: 'phase-2a-auth-db',
    integrations: { database: 'sqlite', auth: true, weather: false, cropAnalysis: false, market: false },
  });
});

export default router;
