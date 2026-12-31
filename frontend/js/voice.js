import { getLanguage, translate } from './language.js';

const SPEECH_LANGS = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

export function isVoiceSupported() {
  return Boolean(SpeechRecognitionCtor);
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

export function startVoiceCapture({ button, onResult, showToast }) {
  if (!SpeechRecognitionCtor) {
    showToast(translate('voiceNotSupported'), 'error');
    return;
  }

  const recognition = new SpeechRecognitionCtor();
  recognition.lang = SPEECH_LANGS[getLanguage()] || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  if (button) button.classList.add('listening');
  showToast(translate('voiceListening'));

  let handled = false;
  recognition.onresult = (event) => {
    handled = true;
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
    if (transcript && onResult) {
      onResult(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      showToast(translate('voicePermissionDenied'), 'error');
    } else if (event.error !== 'aborted') {
      showToast(translate('voiceNoMatch'), 'error');
    }
  };

  recognition.onend = () => {
    if (button) button.classList.remove('listening');
    if (!handled) {
      // Nothing recognized; onerror or silent end already handled
    }
  };

  try {
    recognition.start();
  } catch {
    if (button) button.classList.remove('listening');
    showToast(translate('voiceNotSupported'), 'error');
  }
}
