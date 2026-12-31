import { getLanguage, translate } from './language.js';
import { apiRequest } from './api.js';

const GUIDANCE_LANG_KEY = 'bhumiMitra.guidanceLang.v1';
const SPEECH_LANGS = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
let activeRecognition = null;
let cachedVoices = [];

if ('speechSynthesis' in window) {
  const refreshVoices = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  };
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
}

export function getGuidanceLanguage() {
  try {
    const saved = localStorage.getItem(GUIDANCE_LANG_KEY);
    if (saved && ['en', 'hi', 'mr'].includes(saved)) return saved;
  } catch { /* ignore */ }
  return getLanguage();
}

export function setGuidanceLanguage(lang) {
  const valid = ['en', 'hi', 'mr'].includes(lang) ? lang : 'en';
  try { localStorage.setItem(GUIDANCE_LANG_KEY, valid); } catch { /* ignore */ }
  const picker = document.querySelector('#guidance-lang-picker');
  if (picker) picker.value = valid;
  return valid;
}

export function isVoiceSupported() {
  return Boolean(SpeechRecognitionCtor);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}

function getVoicesReady() {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now && now.length) {
    cachedVoices = now;
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cachedVoices = window.speechSynthesis.getVoices() || [];
      resolve(cachedVoices);
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', finish, { once: true });
    window.setTimeout(finish, 350);
  });
}

function pickBestVoice(voices, targetLang) {
  const lower = targetLang.toLowerCase();
  const prefix = lower.split('-')[0];
  const matching = voices.filter((v) => v.lang?.toLowerCase() === lower)
    .concat(voices.filter((v) => v.lang?.toLowerCase().startsWith(prefix)));
  if (!matching.length) return null;
  const preferred = matching.find((v) => /google|microsoft|natural|swara|aarohi|heera|ravi/i.test(v.name));
  return preferred || matching[0];
}

export async function speakText(text, langOverride = '') {
  if (!('speechSynthesis' in window) || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const langCode = langOverride || getGuidanceLanguage();
    const targetLang = SPEECH_LANGS[langCode] || 'en-IN';
    const voices = await getVoicesReady();
    const chosenVoice = pickBestVoice(voices, targetLang);

    // Split into sentences so mobile TTS never truncates mid-paragraph.
    const sentences = String(text)
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const chunks = sentences.length ? sentences : [String(text)];
    for (const chunk of chunks) {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = chosenVoice?.lang || targetLang;
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.rate = 0.92;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
    return true;
  } catch {
    return false;
  }
}

export async function explainAndSpeak({ topic, summary, fallbackText, button, showToast, onScript }) {
  if (!summary && !fallbackText) return;
  if (button) button.disabled = true;
  const lang = getGuidanceLanguage();
  try {
    const district = document.querySelector('#profile-district')?.value.trim() || 'Maharashtra';
    const data = await apiRequest('/api/assistant/explain', {
      method: 'POST',
      body: JSON.stringify({
        topic,
        summary: summary || fallbackText,
        district,
        language: lang,
      }),
    });
    const script = data?.spokenScript || fallbackText;
    if (script) {
      onScript?.(script);
      await speakText(script, lang);
      if (showToast) showToast(translate('explainingAloud'));
    }
  } catch {
    if (fallbackText) {
      onScript?.(fallbackText);
      await speakText(fallbackText, lang);
    }
  } finally {
    if (button) button.disabled = false;
  }
}

export function startVoiceCapture({ button, onInterim, onResult, onUnavailable, showToast }) {
  if (!SpeechRecognitionCtor) {
    showToast(translate('voiceNotSupported'), 'error');
    onUnavailable?.();
    return;
  }

  if (activeRecognition) {
    try { activeRecognition.abort(); } catch { /* ignore */ }
    activeRecognition = null;
  }

  const recognition = new SpeechRecognitionCtor();
  activeRecognition = recognition;
  recognition.lang = SPEECH_LANGS[getGuidanceLanguage()] || 'en-IN';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  if (button) button.classList.add('listening');
  showToast(translate('voiceListening'));

  let finalTranscript = '';
  let interimTranscript = '';
  let delivered = false;
  let hadError = false;

  const deliver = (text) => {
    const clean = String(text || '').trim();
    if (!clean || delivered) return;
    delivered = true;
    onResult?.(clean);
  };

  recognition.onresult = (event) => {
    interimTranscript = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i]?.[0]?.transcript || '';
      if (event.results[i].isFinal) {
        finalTranscript += ` ${piece}`;
      } else {
        interimTranscript += ` ${piece}`;
      }
    }
    const preview = (finalTranscript || interimTranscript).trim();
    if (preview && onInterim) onInterim(preview);
    if (finalTranscript.trim()) {
      deliver(finalTranscript);
    }
  };

  recognition.onerror = (event) => {
    hadError = true;
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      showToast(translate('voicePermissionDenied'), 'error');
      onUnavailable?.();
    } else if (event.error === 'network') {
      showToast(translate('voiceNetworkError'), 'error');
      onUnavailable?.();
    } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
      showToast(translate('voiceNoMatch'), 'error');
    }
  };

  recognition.onend = () => {
    if (button) button.classList.remove('listening');
    if (activeRecognition === recognition) activeRecognition = null;
    if (!delivered) {
      const fallback = (finalTranscript || interimTranscript).trim();
      if (fallback) {
        deliver(fallback);
      } else if (!hadError) {
        showToast(translate('voiceNoMatch'), 'error');
      }
    }
  };

  try {
    recognition.start();
  } catch {
    if (button) button.classList.remove('listening');
    activeRecognition = null;
    showToast(translate('voiceNotSupported'), 'error');
    onUnavailable?.();
  }
}
