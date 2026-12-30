import { soilRecommendations } from './data.js';
import { translate } from './language.js';

const soilLabels = { black: 'blackSoil', loamy: 'loamySoil', sandy: 'sandySoil', clay: 'claySoil', unknown: 'notSure' };
const nutrientLabel = (id) => {
  const value = document.querySelector(`#soil-${id}`).value.trim();
  return value || '—';
};

export function initSoil(showToast) {
  const fileInput = document.querySelector('#soil-file');
  let objectUrl = '';
  let statusKey = 'statusSample';
  let lastSoilType = 'black';
  let lastPh = '';
  const preview = document.querySelector('#soil-preview');

  const renderSoilReport = (soilType, ph) => {
    const recommendations = soilRecommendations[soilType] || soilRecommendations.unknown;
    document.querySelector('#soil-result-type').textContent = `${translate(soilLabels[soilType])} · ${translate('typicalProfile')}`;
    document.querySelector('#soil-result-ph').textContent = ph
      ? `${translate('soilPh')}: ${ph} · ${translate('demoData').toLowerCase()}`
      : translate('phPromptMissing');
    document.querySelector('#show-n').textContent = nutrientLabel('n');
    document.querySelector('#show-p').textContent = nutrientLabel('p');
    document.querySelector('#show-k').textContent = nutrientLabel('k');
    document.querySelector('#recommendation-list').innerHTML = recommendations.map((item) => `
      <article class="recommendation"><span class="crop-bullet ${item.tone}-bullet">●</span><div><strong>${translate(item.key)}</strong><small>${translate(item.reason)}</small></div><span class="fit-pill">${translate('statusSample')}</span></article>`).join('');
    document.querySelector('#soil-status').textContent = translate(statusKey);
  };

  const clearPhoto = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    fileInput.value = '';
    preview.hidden = true;
    document.querySelector('#soil-photo-button').hidden = false;
  };
  document.querySelector('#soil-photo-button').addEventListener('click', () => fileInput.click());
  document.querySelector('#soil-remove').addEventListener('click', clearPhoto);
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(translate('imageRequired'), 'error');
      fileInput.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast(translate('imageTooLarge'), 'error');
      fileInput.value = '';
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    preview.querySelector('img').src = objectUrl;
    document.querySelector('#soil-file-name').textContent = file.name;
    preview.hidden = false;
    document.querySelector('#soil-photo-button').hidden = true;
  });

  document.querySelector('#soil-analyse').addEventListener('click', () => {
    const ph = document.querySelector('#soil-ph').value.trim();
    if (ph && (Number(ph) < 0 || Number(ph) > 14)) {
      showToast(translate('validPh'), 'error');
      document.querySelector('#soil-ph').focus();
      return;
    }
    lastSoilType = document.querySelector('#soil-type').value;
    lastPh = ph;
    statusKey = 'statusUpdated';
    renderSoilReport(lastSoilType, lastPh);
    showToast(translate('sampleReportUpdated'));
  });

  return {
    refresh: () => renderSoilReport(lastSoilType, lastPh),
  };
}
