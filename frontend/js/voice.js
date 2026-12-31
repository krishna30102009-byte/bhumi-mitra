import { getLanguage, translate } from './language.js';

const SPEECH_LANGS = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
let activeRecognition = null;

export function isVoiceSupported() {
  return Boolean(SpeechRecognitionCtor);
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}

export function speakText(text) {
  if (!('speechSynthesis' in window) || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = SPEECH_LANGS[getLanguage()] || 'en-IN';
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function startVoiceCapture({ button, onInterim, onResult, showToast }) {
  if (!SpeechRecognitionCtor) {
    showToast(translate('voiceNotSupported'), 'error');
    return;
  }

  if (activeRecognition) {
    try { activeRecognition.abort(); } catch { /* ignore */ }
    activeRecognition = null;
  }

  const recognition = new SpeechRecognitionCtor();
  activeRecognition = recognition;
  recognition.lang = SPEECH_LANGS[getLanguage()] || 'en-IN';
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
  }
}
