import { cropDemoResults } from './data.js';
import { getLanguage, translate } from './language.js';
import { apiRequest, getAuthToken } from './api.js';
import { explainAndSpeak } from './voice.js';

const HISTORY_KEY = 'bhumiMitra.cropHistory.v1';

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve('');
      return;
    }
    const img = new Image();
    const tempUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(tempUrl);
      const maxDim = 1024;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    };
    img.src = tempUrl;
  });
}

function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 5))); } catch { /* ignore */ }
}

export function initCropHealth(showToast) {
  const input = document.querySelector('#crop-file');
  const cameraInput = document.querySelector('#crop-camera-file');
  const cropSelect = document.querySelector('#crop-type');
  const customWrap = document.querySelector('#crop-custom-wrap');
  const customInput = document.querySelector('#crop-type-custom');
  const drop = document.querySelector('#crop-drop-zone');
  const preview = document.querySelector('#crop-preview');
  const analyse = document.querySelector('#crop-analyse');
  const statusEl = document.querySelector('#crop-status');
  const historyList = document.querySelector('#crop-history-list');
  let objectUrl = '';
  let selectedFile = null;
  let statusKey = 'statusWaiting';
  let serverScans = null;
  let lastAiResult = null;
  let lastCropName = '';

  const updateStatus = (key) => {
    statusKey = key;
    statusEl.textContent = translate(key);
  };

  const renderHistory = () => {
    if (!historyList) return;
    const items = serverScans !== null ? serverScans : loadHistory();
    if (!items.length) {
      historyList.innerHTML = `<p class="history-empty">${translate('noScansYet')}</p>`;
      return;
    }
    historyList.innerHTML = items.map((entry) => {
      const cropKey = entry.crop || entry.cropType || 'tomato';
      const cropLabel = translate(cropKey === 'grape' ? 'grapes' : cropKey);
      const diagnosis = entry.diagnosis || translate((cropDemoResults[cropKey] || cropDemoResults.tomato).diseaseKey);
      const dateLabel = entry.date || (entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '');
      return `<div class="history-item"><div><strong>${cropLabel} · ${diagnosis}</strong><small>${entry.fileName || 'Photo'} · ${dateLabel}</small></div><span class="fit-pill">${translate('aiBadge')}</span></div>`;
    }).join('');
  };

  const renderAiResult = (res) => {
    lastAiResult = res;
    document.querySelector('#crop-result-kicker').textContent = `${translate('aiBadge')} · ${res.severity || ''}`.trim();
    document.querySelector('#crop-confidence-badge').textContent = res.confidence || 'AI';
    document.querySelector('#result-disease').textContent = res.disease;
    document.querySelector('#result-symptoms').textContent = res.symptoms;
    document.querySelector('#result-care').innerHTML = (res.care || []).map((step) => `<li>${step}</li>`).join('');
    document.querySelector('#crop-result-disclaimer').textContent = res.disclaimer || translate('cropCaution');
  };

  const renderUnavailable = (title, msg) => {
    document.querySelector('#crop-result-kicker').textContent = title;
    document.querySelector('#crop-confidence-badge').textContent = '!';
    document.querySelector('#result-disease').textContent = title;
    document.querySelector('#result-symptoms').textContent = msg || translate('aiUnavailableMsg');
    document.querySelector('#result-care').innerHTML = '';
    document.querySelector('#crop-result-disclaimer').textContent = translate('cropCaution');
  };

  const clearImage = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    selectedFile = null;
    input.value = '';
    if (cameraInput) cameraInput.value = '';
    preview.hidden = true;
    drop.hidden = false;
    analyse.disabled = true;
    document.querySelector('#crop-result').hidden = true;
    document.querySelector('#crop-empty').hidden = false;
    updateStatus('statusWaiting');
  };

  const setImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(translate('imageRequired'), 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast(translate('imageTooLarge'), 'error');
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    selectedFile = file;
    preview.querySelector('img').src = objectUrl;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    document.querySelector('#crop-file-name').textContent = `${file.name} (${sizeKb} KB)`;
    preview.hidden = false;
    drop.hidden = true;
    analyse.disabled = false;
    document.querySelector('#crop-result').hidden = true;
    document.querySelector('#crop-empty').hidden = false;
    updateStatus('statusReady');
  };

  document.querySelector('#crop-browse').addEventListener('click', () => input.click());
  document.querySelector('#crop-camera-btn')?.addEventListener('click', (event) => {
    event.stopPropagation();
    cameraInput?.click();
  });
  drop.addEventListener('click', (event) => {
    if (!event.target.closest('button')) input.click();
  });
  drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', () => setImage(input.files?.[0]));
  cameraInput?.addEventListener('change', () => setImage(cameraInput.files?.[0]));
  document.querySelector('#crop-remove').addEventListener('click', clearImage);
  ['dragenter', 'dragover'].forEach((name) => drop.addEventListener(name, (event) => {
    event.preventDefault();
    drop.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((name) => drop.addEventListener(name, (event) => {
    event.preventDefault();
    drop.classList.remove('dragging');
  }));
  drop.addEventListener('drop', (event) => setImage(event.dataTransfer?.files?.[0]));

  cropSelect?.addEventListener('change', () => {
    if (customWrap) customWrap.hidden = cropSelect.value !== 'other';
    if (cropSelect.value === 'other') customInput?.focus();
  });

  analyse.addEventListener('click', async () => {
    if (!selectedFile) {
      showToast(translate('imageRequired'), 'error');
      return;
    }
    const selectedKey = cropSelect.value;
    const cropType = selectedKey === 'other' ? (customInput?.value.trim() || '') : selectedKey;
    if (!cropType) {
      showToast(translate('customCropRequired'), 'error');
      customInput?.focus();
      return;
    }
    const imageData = await fileToDataUrl(selectedFile);
    if (!imageData) {
      showToast(translate('imageTooLarge'), 'error');
      return;
    }

    analyse.disabled = true;
    updateStatus('aiAnalyzing');
    document.querySelector('#result-disease').textContent = translate('analysisLoading');
    document.querySelector('#crop-empty').hidden = true;
    document.querySelector('#crop-result').hidden = false;

    try {
      const data = await apiRequest('/api/crop/analyze', {
        method: 'POST',
        body: JSON.stringify({
          cropType,
          fileName: selectedFile.name,
          imageData,
          language: getLanguage(),
        }),
      });

      lastCropName = cropType;
      renderAiResult(data.result);
      updateStatus('aiBadge');
      if (data.scan) {
        serverScans = [data.scan, ...(serverScans || [])].slice(0, 15);
      } else {
        const items = loadHistory();
        items.unshift({ crop: cropType, fileName: selectedFile.name, diagnosis: data.result.disease, date: new Date().toLocaleDateString() });
        saveHistory(items);
      }
      document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
      showToast(translate('reportReady'));
    } catch (err) {
      const notConfigured = err.data?.code === 'GEMINI_NOT_CONFIGURED';
      renderUnavailable(
        translate(notConfigured ? 'aiUnavailableTitle' : 'aiBusyTitle'),
        notConfigured ? translate('aiUnavailableMsg') : err.message,
      );
      updateStatus('statusWaiting');
      showToast(err.message, 'error');
    } finally {
      analyse.disabled = false;
    }
  });

  const syncFromServer = async () => {
    if (!getAuthToken()) {
      serverScans = null;
      document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
      return;
    }
    try {
      const data = await apiRequest('/api/crop/scans');
      serverScans = data.scans || [];
      document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
    } catch {
      serverScans = null;
      document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
    }
  };

  document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
  return {
    refresh: () => {
      updateStatus(statusKey);
      document.querySelector('#crop-listen-btn')?.addEventListener('click', (event) => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Condition: ${lastAiResult.disease}. Severity: ${lastAiResult.severity}. Symptoms: ${lastAiResult.symptoms}. Recommended care: ${(lastAiResult.care || []).join('. ')}`;
    explainAndSpeak({
      topic: `${lastCropName} Crop Health`,
      summary,
      fallbackText: `${lastAiResult.disease}. ${lastAiResult.symptoms} ${(lastAiResult.care || []).join('. ')}`,
      button: event.currentTarget,
      showToast,
    });
  });
  document.querySelector('#crop-ask-followup-btn')?.addEventListener('click', () => {
    if (!lastAiResult) return;
    const summary = `Crop: ${lastCropName}. Diagnosis: ${lastAiResult.disease}. Symptoms: ${lastAiResult.symptoms}. Care: ${(lastAiResult.care || []).join('; ')}`;
    window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
      detail: { label: `${lastCropName} · ${lastAiResult.disease}`, context: summary },
    }));
  });

  renderHistory();
    },
    syncFromServer,
  };
}
