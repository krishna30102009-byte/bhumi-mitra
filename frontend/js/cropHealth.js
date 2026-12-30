import { cropDemoResults } from './data.js';
import { translate } from './language.js';
import { apiRequest, getAuthToken } from './api.js';

const HISTORY_KEY = 'bhumiMitra.cropHistory.v1';

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || file.size > 2.5 * 1024 * 1024) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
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
  const drop = document.querySelector('#crop-drop-zone');
  const preview = document.querySelector('#crop-preview');
  const analyse = document.querySelector('#crop-analyse');
  const statusEl = document.querySelector('#crop-status');
  const historyList = document.querySelector('#crop-history-list');
  let objectUrl = '';
  let selectedFile = null;
  let statusKey = 'statusWaiting';
  let lastResultKey = '';

  const updateStatus = (key) => {
    statusKey = key;
    statusEl.textContent = translate(key);
  };

  let serverScans = null;

  const renderHistory = () => {
    if (!historyList) return;
    const items = serverScans !== null ? serverScans : loadHistory();
    if (!items.length) {
      historyList.innerHTML = `<p class="history-empty">${translate('noScansYet')}</p>`;
      return;
    }
    historyList.innerHTML = items.map((entry) => {
      const cropKey = entry.crop || entry.cropType || 'tomato';
      const result = cropDemoResults[cropKey] || cropDemoResults.tomato;
      const cropLabel = translate(cropKey === 'grape' ? 'grapes' : cropKey);
      const dateLabel = entry.date || (entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '');
      return `<div class="history-item"><div><strong>${cropLabel} · ${translate(result.diseaseKey)}</strong><small>${entry.fileName || 'Photo'} · ${dateLabel}</small></div><span class="fit-pill">${translate('statusSimulated')}</span></div>`;
    }).join('');
  };

  const renderResult = (key) => {
    const result = cropDemoResults[key] || cropDemoResults.tomato;
    document.querySelector('#result-disease').textContent = translate(result.diseaseKey);
    document.querySelector('#result-symptoms').textContent = translate(result.symptomsKey);
    document.querySelector('#result-care').innerHTML = result.careKeys.map((careKey) => `<li>${translate(careKey)}</li>`).join('');
  };

  const clearImage = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    selectedFile = null;
    lastResultKey = '';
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
    lastResultKey = '';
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

  analyse.addEventListener('click', () => {
    if (!selectedFile) {
      showToast(translate('imageRequired'), 'error');
      return;
    }
    analyse.disabled = true;
    updateStatus('statusDemo');
    document.querySelector('#result-disease').textContent = translate('analysisLoading');
    document.querySelector('#crop-empty').hidden = true;
    document.querySelector('#crop-result').hidden = false;
    window.setTimeout(async () => {
      const key = document.querySelector('#crop-type').value;
      lastResultKey = key;
      renderResult(key);
      updateStatus('statusSimulated');
      const result = cropDemoResults[key] || cropDemoResults.tomato;
      if (getAuthToken()) {
        try {
          const imageData = await fileToDataUrl(selectedFile);
          const data = await apiRequest('/api/crop/scans', {
            method: 'POST',
            body: JSON.stringify({
              cropType: key,
              fileName: selectedFile.name,
              diagnosis: translate(result.diseaseKey),
              imageData,
            }),
          });
          if (data.scan) {
            serverScans = [data.scan, ...(serverScans || [])].slice(0, 15);
          }
        } catch { /* fallback below */ }
      }
      const items = loadHistory();
      items.unshift({ crop: key, fileName: selectedFile.name, date: new Date().toLocaleDateString() });
      saveHistory(items);
      renderHistory();
      analyse.disabled = false;
      showToast(translate('reportReady'));
    }, 560);
  });

  const syncFromServer = async () => {
    if (!getAuthToken()) {
      serverScans = null;
      renderHistory();
      return;
    }
    try {
      const data = await apiRequest('/api/crop/scans');
      serverScans = data.scans || [];
      renderHistory();
    } catch {
      serverScans = null;
      renderHistory();
    }
  };

  renderHistory();
  return {
    refresh: () => {
      updateStatus(statusKey);
      renderHistory();
      if (lastResultKey && !document.querySelector('#crop-result').hidden) {
        renderResult(lastResultKey);
      }
    },
    syncFromServer,
  };
}
