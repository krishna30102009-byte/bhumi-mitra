import { Router } from 'express';

const router = Router();

// Small scaffold endpoint to confirm the local Express process is running.
router.get('/health', (_request, response) => {
  response.json({
    status: 'ok',
    app: 'Smart Krishi',
    stage: 'frontend-prototype',
    integrations: { supabase: false, weather: false, cropAnalysis: false, market: false },
  });
});

export default router;
