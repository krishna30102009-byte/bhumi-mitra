import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import { callGeminiJson, isGeminiConfigured } from '../utils/gemini.js';

const router = Router();

router.post('/ask', optionalAuth, async (request, response) => {
  const question = String(request.body?.question || '').trim().slice(0, 600);
  const context = String(request.body?.context || '').trim().slice(0, 1200);
  const history = Array.isArray(request.body?.history) ? request.body.history.slice(-6) : [];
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
    const historyBlock = history.length
      ? `\nRecent chat history:\n${history.map((m) => `${m.role === 'user' ? 'Farmer' : 'Advisor'}: ${String(m.text || '').slice(0, 300)}`).join('\n')}\n`
      : '';

    const ai = await callGeminiJson({
      language,
      prompt: `You are Bhumi Mitra's helpful Maharashtra agricultural assistant for a farmer in ${district}.
${contextBlock}${historyBlock}
Farmer's latest message: "${question}"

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

router.post('/explain', optionalAuth, async (request, response) => {
  const topic = String(request.body?.topic || 'Farm update').trim().slice(0, 120);
  const summary = String(request.body?.summary || '').trim().slice(0, 1500);
  const district = String(request.body?.district || request.farmer?.district || 'Maharashtra').trim();
  const language = String(request.body?.language || 'en').trim();

  if (!summary) {
    return response.status(400).json({ error: 'Nothing to explain yet.' });
  }
  if (!isGeminiConfigured()) {
    return response.status(503).json({
      error: 'Gemini AI is not configured on the server (missing GEMINI_API_KEY).',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  try {
    const ai = await callGeminiJson({
      language,
      prompt: `You are a senior, respectful Maharashtra Krishi Vigyan Kendra (KVK) agricultural advisor speaking directly to a farmer in ${district}.
Topic: ${topic}
Data / AI Result to explain:
${summary}

Write a warm, professional, easy-to-follow spoken explanation (3-5 natural sentences) as if you are speaking to the farmer in person:
- Greet briefly (e.g., Namaskar / नमस्कार), explain clearly what this result means for their crop/soil/market, why it matters, and the safest practical next step.
- Do NOT use bullet points, markdown, asterisks, emojis, or robotic labels — write smooth natural speech.
Return JSON with this exact key:
{
  "spokenScript": "natural spoken explanation in the requested language"
}`,
    });

    return response.json({
      analysisSource: 'gemini-ai',
      spokenScript: String(ai.spokenScript || ''),
    });
  } catch (err) {
    return response.status(502).json({
      error: err.message || 'Could not prepare explanation.',
      code: err.code || 'GEMINI_ERROR',
    });
  }
});

export default router;
