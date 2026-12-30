import { cropDemoResults } from './data.js';
import { translate } from './language.js';

export function initCropHealth(showToast) {
  const input = document.querySelector('#crop-file');
  const drop = document.querySelector('#crop-drop-zone');
  const preview = document.querySelector('#crop-preview');
  const analyse = document.querySelector('#crop-analyse');
  const statusEl = document.querySelector('#crop-status');
  let objectUrl = '';
  let selectedFile = null;
  let statusKey = 'statusWaiting';
  let lastResultKey = '';

  const updateStatus = (key) => {
    statusKey = key;
    statusEl.textContent = translate(key);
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
    document.querySelector('#crop-file-name').textContent = file.name;
    preview.hidden = false;
    drop.hidden = true;
    analyse.disabled = false;
    document.querySelector('#crop-result').hidden = true;
    document.querySelector('#crop-empty').hidden = false;
    updateStatus('statusReady');
  };

  document.querySelector('#crop-browse').addEventListener('click', () => input.click());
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
    window.setTimeout(() => {
      const key = document.querySelector('#crop-type').value;
      lastResultKey = key;
      renderResult(key);
      updateStatus('statusSimulated');
      analyse.disabled = false;
      showToast(translate('reportReady'));
    }, 560);
  });

  return {
    refresh: () => {
      updateStatus(statusKey);
      if (lastResultKey && !document.querySelector('#crop-result').hidden) {
        renderResult(lastResultKey);
      }
    },
  };
}
