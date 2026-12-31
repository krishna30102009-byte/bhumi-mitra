import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { callGeminiJson, isGeminiConfigured } from '../utils/gemini.js';

const router = Router();

router.post('/ask', optionalAuth, async (request, response) => {
  const question = String(request.body?.question || '').trim().slice(0, 600);
  const context = String(request.body?.context || '').trim().slice(0, 1200);
  const district = String(request.body?.district || request.farmer?.district || 'Maharashtra').trim();
  const language = String(request.body?.language || 'en').trim();

  if (!question) {
    return response.status(400).json({ error: 'Please enter or speak your farming question.' });
  }
  if (!isGeminiConfigured()) {
    return response.status(503).json({
      error: 'Gemini AI is not configured on the server (missing GEMINI_API_KEY).',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  try {
    const contextBlock = context
      ? `\nPrevious Gemini AI result context that the farmer is asking about:\n${context}\n`
      : '';

    const ai = await callGeminiJson({
      language,
      prompt: `You are Bhumi Mitra's helpful Maharashtra agricultural assistant for a farmer in ${district}.
${contextBlock}
Farmer's question: "${question}"

Give a practical, accurate, easy-to-understand answer tailored to Maharashtra farming conditions. Do not invent fake local prices or lab values.
Return JSON with these exact keys:
{
  "answer": "2-4 clear, practical sentences directly answering the farmer's question",
  "actionTip": "1 short practical next step the farmer can take safely",
  "disclaimer": "1 short reminder to verify chemical dosages or major decisions with a local KVK/agricultural officer"
}`,
    });

    return response.json({
      analysisSource: 'gemini-ai',
      answer: String(ai.answer || ''),
      actionTip: String(ai.actionTip || ''),
      disclaimer: String(ai.disclaimer || ''),
    });
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Gemini AI assistant failed. Please try again.',
      code: err.code || 'GEMINI_ERROR',
    });
  }
});

export default router;
