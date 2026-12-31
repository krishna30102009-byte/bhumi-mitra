import { getLanguage, translate } from './language.js';
import { apiRequest, getAuthToken } from './api.js';
import { explainAndSpeak } from './voice.js';

const SOIL_KEY = 'bhumiMitra.soilReport.v1';
const soilLabels = {
  black: 'blackSoil', medium_black: 'mediumBlackSoil', red: 'redSoil',
  loamy: 'loamySoil', sandy: 'sandySoil', clay: 'claySoil',
  alluvial: 'alluvialSoil', saline: 'salineSoil', unknown: 'notSure', other: 'otherOption',
};

function classifyPh(ph) {
  const num = Number(ph);
  if (Number.isNaN(num)) return null;
  if (num < 6.0) return { labelKey: 'phAcidic', tone: 'low' };
  if (num > 7.5) return { labelKey: 'phAlkaline', tone: 'high' };
  return { labelKey: 'phOptimal', tone: 'opt' };
}

function classifyNutrient(val, lowMax, optMax) {
  if (!val) return null;
  const num = Number(val);
  if (Number.isNaN(num)) return null;
  if (num < lowMax) return { labelKey: 'nutrientLow', tone: 'low' };
  if (num > optMax) return { labelKey: 'nutrientHigh', tone: 'high' };
  return { labelKey: 'nutrientOptimal', tone: 'opt' };
}

function formatNutrient(id, val, lowMax, optMax) {
  const el = document.querySelector(`#show-${id}`);
  if (!el) return;
  if (!val) {
    el.textContent = '—';
    return;
  }
  const tag = classifyNutrient(val, lowMax, optMax);
  el.innerHTML = `${val} <em class="nutri-tag nutri-${tag.tone}">${translate(tag.labelKey)}</em>`;
}

export function initSoil(showToast) {
  const fileInput = document.querySelector('#soil-file');
  let objectUrl = '';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SOIL_KEY) || '{}'); } catch { saved = {}; }

  let statusKey = saved.analysis ? 'aiBadge' : 'statusWaiting';
  let lastSoilType = saved.soilType || 'black';
  let lastPh = saved.ph || '';
  let lastN = saved.n || '';
  let lastP = saved.p || '';
  let lastK = saved.k || '';
  let lastCustomSoil = saved.customSoil || '';
  let lastAnalysis = saved.analysis || null;

  if (saved.soilType) document.querySelector('#soil-type').value = saved.soilType;
  if (saved.customSoil && document.querySelector('#soil-type-custom')) {
    document.querySelector('#soil-type-custom').value = saved.customSoil;
    document.querySelector('#soil-custom-wrap').hidden = saved.soilType !== 'other';
  }
  if (saved.ph) document.querySelector('#soil-ph').value = saved.ph;
  if (saved.n) document.querySelector('#soil-n').value = saved.n;
  if (saved.p) document.querySelector('#soil-p').value = saved.p;
  if (saved.k) document.querySelector('#soil-k').value = saved.k;

  const preview = document.querySelector('#soil-preview');
  const noticeEl = document.querySelector('#soil-ai-notice');
  const soilSelect = document.querySelector('#soil-type');
  const soilCustomWrap = document.querySelector('#soil-custom-wrap');
  const soilCustomInput = document.querySelector('#soil-type-custom');

  soilSelect?.addEventListener('change', () => {
    if (soilCustomWrap) soilCustomWrap.hidden = soilSelect.value !== 'other';
    if (soilSelect.value === 'other') soilCustomInput?.focus();
  });

  const renderSoilReport = (soilType, ph, n = lastN, p = lastP, k = lastK, analysis = lastAnalysis, errorInfo = null, customSoil = lastCustomSoil) => {
    document.querySelector('#soil-result-type').textContent = soilType === 'other' && customSoil
      ? customSoil
      : translate(soilLabels[soilType] || 'blackSoil');
    const phInfo = ph ? classifyPh(ph) : null;
    document.querySelector('#soil-result-ph').innerHTML = ph && phInfo
      ? `${translate('soilPh')}: <strong>${ph}</strong> · <em class="nutri-tag nutri-${phInfo.tone}">${translate(phInfo.labelKey)}</em>`
      : translate('phPromptMissing');

    formatNutrient('n', n, 150, 300);
    formatNutrient('p', p, 15, 35);
    formatNutrient('k', k, 120, 280);

    if (noticeEl) {
      if (errorInfo) {
        noticeEl.hidden = false;
        noticeEl.className = 'ai-insight-box ai-insight-warn';
        noticeEl.innerHTML = `<strong>${errorInfo.title}</strong><p>${errorInfo.msg}</p>`;
      } else if (analysis) {
        noticeEl.hidden = false;
        noticeEl.className = 'ai-insight-box';
        const recNames = (analysis.recommendations || []).map((r) => r.crop).join(', ');
        noticeEl.innerHTML = `<strong>${analysis.summary}</strong><p>${analysis.fertilizerTip}</p><small>${analysis.disclaimer}</small><div class="ai-followup-bar"><button type="button" class="outline-button compact-button" data-soil-listen>🔊 ${translate('listenAnswer')}</button><button type="button" class="outline-button compact-button" data-soil-followup>🎙 ${translate('askGeminiFollowup')}</button></div>`;
        noticeEl.querySelector('[data-soil-listen]')?.addEventListener('click', (event) => {
          explainAndSpeak({
            topic: 'Soil Health & Crop Plan',
            summary: `Soil: ${soilType}, pH: ${ph || 'not provided'}, N: ${n || 'not provided'}, P: ${p || 'not provided'}, K: ${k || 'not provided'}. Summary: ${analysis.summary}. Fertilizer guidance: ${analysis.fertilizerTip}. Recommended crops: ${recNames}.`,
            fallbackText: `${analysis.summary} ${analysis.fertilizerTip}`,
            button: event.currentTarget,
            showToast,
          });
        });
        noticeEl.querySelector('[data-soil-followup]')?.addEventListener('click', () => {
          window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
            detail: {
              label: translate(soilLabels[soilType] || 'blackSoil'),
              context: `Soil: ${soilType}, pH: ${ph || 'N/A'}, N: ${n || 'N/A'}, P: ${p || 'N/A'}, K: ${k || 'N/A'}. AI Summary: ${analysis.summary}. Fertilizer Tip: ${analysis.fertilizerTip}. Recommended crops: ${recNames}.`,
            },
          }));
        });
      } else {
        noticeEl.hidden = true;
      }
    }

    const recs = analysis?.recommendations || [];
    document.querySelector('#recommendation-list').innerHTML = recs.map((item) => `
      <article class="recommendation"><span class="crop-bullet ${item.tone || 'green'}-bullet">●</span><div><strong>${item.crop}</strong><small>${item.reason}</small></div><span class="fit-pill">${translate('aiBadge')}</span></article>`).join('');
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

  document.querySelector('#soil-analyse').addEventListener('click', async () => {
    const ph = document.querySelector('#soil-ph').value.trim();
    if (ph && (Number(ph) < 0 || Number(ph) > 14)) {
      showToast(translate('validPh'), 'error');
      document.querySelector('#soil-ph').focus();
      return;
    }
    lastSoilType = soilSelect.value;
    lastCustomSoil = lastSoilType === 'other' ? (soilCustomInput?.value.trim() || '') : '';
    const customSoil = lastCustomSoil;
    lastPh = ph;
    lastN = document.querySelector('#soil-n').value.trim();
    lastP = document.querySelector('#soil-p').value.trim();
    lastK = document.querySelector('#soil-k').value.trim();
    statusKey = 'aiAnalyzing';
    document.querySelector('#soil-status').textContent = translate('aiAnalyzing');

    try {
      const district = document.querySelector('#profile-district')?.value.trim() || 'Maharashtra';
      const data = await apiRequest('/api/soil/analyze', {
        method: 'POST',
        body: JSON.stringify({
          soilType: lastSoilType,
          customSoil,
          ph: lastPh,
          nitrogen: lastN,
          phosphorus: lastP,
          potassium: lastK,
          district,
          language: getLanguage(),
        }),
      });
      lastAnalysis = data.analysis;
      statusKey = 'aiBadge';
      try {
        localStorage.setItem(SOIL_KEY, JSON.stringify({ soilType: lastSoilType, customSoil: lastCustomSoil, ph: lastPh, n: lastN, p: lastP, k: lastK, analysis: lastAnalysis }));
      } catch { /* ignore */ }
      renderSoilReport(lastSoilType, lastPh, lastN, lastP, lastK, lastAnalysis, null, lastCustomSoil);
      showToast(translate('sampleReportUpdated'));
    } catch (err) {
      lastAnalysis = null;
      statusKey = 'statusWaiting';
      const notConfigured = err.data?.code === 'GEMINI_NOT_CONFIGURED';
      renderSoilReport(lastSoilType, lastPh, lastN, lastP, lastK, null, {
        title: translate(notConfigured ? 'aiUnavailableTitle' : 'aiBusyTitle'),
        msg: notConfigured ? translate('aiUnavailableMsg') : err.message,
      });
      showToast(err.message, 'error');
    }
  });

  const syncFromServer = async () => {
    if (!getAuthToken()) return;
    try {
      const data = await apiRequest('/api/soil/reports');
      const latest = data.reports?.[0];
      if (!latest) return;
      lastSoilType = latest.soilType || 'black';
      lastPh = latest.ph != null ? String(latest.ph) : '';
      lastN = latest.nitrogen != null ? String(latest.nitrogen) : '';
      lastP = latest.phosphorus != null ? String(latest.phosphorus) : '';
      lastK = latest.potassium != null ? String(latest.potassium) : '';
      document.querySelector('#soil-type').value = lastSoilType;
      document.querySelector('#soil-ph').value = lastPh;
      document.querySelector('#soil-n').value = lastN;
      document.querySelector('#soil-p').value = lastP;
      document.querySelector('#soil-k').value = lastK;
      renderSoilReport(lastSoilType, lastPh, lastN, lastP, lastK, lastAnalysis);
    } catch { /* keep local */ }
  };

  renderSoilReport(lastSoilType, lastPh, lastN, lastP, lastK, lastAnalysis);
  return {
    refresh: () => renderSoilReport(lastSoilType, lastPh, lastN, lastP, lastK, lastAnalysis),
    syncFromServer,
  };
}
