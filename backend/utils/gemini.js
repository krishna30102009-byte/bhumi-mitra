const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = [PRIMARY_MODEL, 'gemini-2.5-flash-lite', 'gemini-3-flash']
  .filter((model, index, arr) => model && arr.indexOf(model) === index);

const LANGUAGE_NAMES = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
};

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestGeminiModel(model, apiKey, bodyPayload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify(bodyPayload),
  });
}

function parseGeminiJson(rawText) {
  const cleaned = String(rawText || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const slice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice);
}

export async function callGeminiJson({ prompt, imageMimeType = '', imageBase64 = '', language = 'en' }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const langLabel = LANGUAGE_NAMES[language] || 'English';
  const parts = [
    {
      text: `${prompt}\n\nIMPORTANT: Keep all JSON property keys in English as specified, and write ALL human-readable string values (titles, names, descriptions, advice, tips, disclaimers) strictly in ${langLabel}. Do not invent measurements that were not provided.`,
    },
  ];

  if (imageMimeType && imageBase64) {
    parts.push({
      inline_data: {
        mime_type: imageMimeType,
        data: imageBase64,
      },
    });
  }

  const bodyPayload = {
    systemInstruction: {
      parts: [{
        text: `You are Bhumi Mitra's agricultural assistant. Always write every human-readable text value in ${langLabel}. Never mix in English sentences when ${langLabel} is requested.`,
      }],
    },
    contents: [{ parts }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  };

  let lastStatus = 502;
  let lastBody = '';

  for (const model of FALLBACK_MODELS) {
    try {
      const response = await requestGeminiModel(model, apiKey, bodyPayload);
      if (response.ok) {
        const json = await response.json();
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!rawText) throw new Error('Gemini returned an empty response.');
        return parseGeminiJson(rawText);
      }

      lastStatus = response.status;
      lastBody = await response.text().catch(() => '');
      if (response.status === 503 || response.status === 429) {
        await sleep(500);
      }
    } catch (err) {
      if (err?.name === 'TimeoutError') lastStatus = 504;
    }
  }

  const isBusy = lastStatus === 503 || lastStatus === 429;
  const err = new Error(
    isBusy
      ? 'Gemini AI is temporarily experiencing high demand. Please wait a few seconds and try again.'
      : `Gemini AI request failed (${lastStatus}).`,
  );
  err.code = isBusy ? 'GEMINI_BUSY' : 'GEMINI_API_ERROR';
  if (!isBusy && lastBody) {
    err.detail = lastBody.slice(0, 180);
  }
  throw err;
}
