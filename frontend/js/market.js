import { demoMarkets, demoBuyers } from './data.js';
import { getLanguage, translate, translateIn } from './language.js';
import { apiRequest, apiUrl, getAuthToken } from './api.js';
import { pushLiveAlert } from './notifications.js';
import { explainAndSpeak } from './voice.js';

const icons = {
  onion: 'onion', grapes: 'grape', tomato: 'tomato', wheat: 'wheat', cotton: 'cotton', soybean: 'soy',
  pomegranate: 'grape', sugarcane: 'wheat', tur: 'soy', banana: 'grape', chilli: 'tomato', potato: 'onion',
};
const ENQUIRIES_KEY = 'bhumiMitra.enquiries.v1';
const currency = (value) => `₹${value.toLocaleString('en-IN')}`;
let marketRows = [...demoMarkets];
let marketSource = 'demo-reference';
let marketUpdatedAt = '';
let marketFetchedAt = '';
let activeCropKey = 'onion';
let serverEnquiries = null;

function loadEnquiries() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ENQUIRIES_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEnquiries(items) {
  try { localStorage.setItem(ENQUIRIES_KEY, JSON.stringify(items.slice(0, 10))); } catch { /* ignore */ }
}

function matchesQuery(row, query) {
  if (!query) return true;
  const haystacks = [
    row.crop,
    row.market,
    translateIn('en', row.key),
    translateIn('hi', row.key),
    translateIn('mr', row.key),
  ];
  return haystacks.some((text) => text.toLocaleLowerCase().includes(query));
}

function updateTrendChart(cropKey = activeCropKey) {
  const row = marketRows.find((item) => item.key === cropKey) || marketRows[0];
  if (!row) return;
  activeCropKey = row.key;

  const titleEl = document.querySelector('#trend-crop-title');
  const priceEl = document.querySelector('#trend-crop-price');
  const changeEl = document.querySelector('#trend-crop-change');
  const summaryEl = document.querySelector('#trend-crop-summary');
  const yLabelsEl = document.querySelector('#trend-y-labels');
  const pathEl = document.querySelector('#trend-chart-path');
  const areaEl = document.querySelector('#trend-chart-area');
  const dotEl = document.querySelector('#trend-chart-dot');

  if (titleEl) titleEl.textContent = `${translate(row.key)} · ${row.market}`;
  if (priceEl) priceEl.textContent = currency(row.modal);
  if (changeEl) {
    changeEl.textContent = `${row.trend === 'up' ? '↑' : '↓'} ${row.change.replace(/[+-]/, '')}`;
    changeEl.className = row.trend === 'up' ? 'positive' : 'negative';
  }
  if (summaryEl) summaryEl.textContent = translate(row.trend === 'up' ? 'trendUpSummary' : 'trendDownSummary');

  const series = row.series || [row.min, row.modal, row.max];
  const minVal = Math.min(...series) * 0.96;
  const maxVal = Math.max(...series) * 1.04;
  const range = Math.max(1, maxVal - minVal);
  if (yLabelsEl) {
    const step = range / 3;
    const fmt = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`);
    yLabelsEl.innerHTML = [maxVal, maxVal - step, minVal + step, minVal].map((v) => `<span>${fmt(v)}</span>`).join('');
  }
  const points = series.map((val, i) => {
    const x = Math.round((i / (series.length - 1)) * 360);
    const y = Math.round(138 - ((val - minVal) / range) * 116);
    return [x, y];
  });
  const lineD = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ');
  const areaD = `${lineD} V155 H0 Z`;
  const [lastX, lastY] = points[points.length - 1];
  if (pathEl) pathEl.setAttribute('d', lineD);
  if (areaEl) areaEl.setAttribute('d', areaD);
  if (dotEl) {
    dotEl.setAttribute('cx', String(lastX));
    dotEl.setAttribute('cy', String(lastY));
  }
}

export function renderMarkets() {
  const body = document.querySelector('#market-table-body');
  const query = document.querySelector('#crop-search').value.trim().toLocaleLowerCase();
  const category = document.querySelector('#market-filter').value;
  const market = document.querySelector('#mandi-filter').value;
  const sortMode = document.querySelector('#market-sort')?.value || 'default';
  const matches = marketRows.filter((row) => matchesQuery(row, query)
    && (category === 'all' || row.category === category)
    && (market === 'all' || row.market === market));
  if (sortMode === 'high') matches.sort((a, b) => b.modal - a.modal);
  if (sortMode === 'low') matches.sort((a, b) => a.modal - b.modal);
  body.innerHTML = matches.map((row) => {
    const bars = row.bars.map((height) => `<i style="height:${height}px"></i>`).join('');
    const selectedClass = row.key === activeCropKey ? 'market-row-selected' : '';
    return `<tr class="clickable-row ${selectedClass}" data-crop-key="${row.key}"><td><span class="commodity-cell"><span class="table-commodity ${icons[row.key] || 'onion'}">${row.icon}</span>${translate(row.key)}</span></td><td>${row.market}</td><td>${currency(row.min)}</td><td>${currency(row.max)}</td><td class="modal-price">${currency(row.modal)}</td><td><span class="trend-bars ${row.trend === 'down' ? 'down' : ''}">${bars}</span></td></tr>`;
  }).join('');
  document.querySelector('#market-count').textContent = `${matches.length} ${translate('cropsCount')}`;
  document.querySelector('#market-empty').hidden = matches.length > 0;
  body.closest('table').hidden = matches.length === 0;
  const sourceTag = document.querySelector('#market-source-tag');
  const hintEl = document.querySelector('#market-price-hint');
  if (sourceTag) {
    sourceTag.textContent = marketSource === 'msamb-live' ? 'LIVE MSAMB' : marketSource === 'agmarknet-live' ? 'LIVE AGMARKNET' : 'SAMPLE PRICES';
  }
  if (hintEl && marketUpdatedAt) {
    const timeStr = marketFetchedAt ? ` · Checked ${new Date(marketFetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : '';
    hintEl.textContent = `₹ / quintal · MSAMB APMC (${marketUpdatedAt})${timeStr}`;
  }
  updateTrendChart(activeCropKey);
}

function updateMandiDropdown() {
  const select = document.querySelector('#mandi-filter');
  if (!select) return;
  const current = select.value;
  const uniqueMarkets = [...new Set(marketRows.map((r) => r.market))].sort();
  select.innerHTML = `<option value="all">${translate('allMarkets')}</option>`
    + uniqueMarkets.map((m) => `<option>${m}</option>`).join('');
  if ([...select.options].some((o) => o.value === current)) select.value = current;
}

async function loadLiveMarkets(forceRefresh = false) {
  try {
    const url = forceRefresh ? '/api/market/prices?refresh=1' : '/api/market/prices';
    const res = await fetch(apiUrl(url));
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.prices) && data.prices.length) {
      marketRows = data.prices;
      marketSource = data.source || 'demo-reference';
      marketUpdatedAt = data.updatedAt || '';
      marketFetchedAt = data.fetchedAt || '';
      updateMandiDropdown();
      renderMarkets();
      const topMover = [...marketRows].sort((a, b) => Math.abs(parseFloat(b.change)) - Math.abs(parseFloat(a.change)))[0];
      if (topMover) {
        const pct = Math.abs(parseFloat(topMover.change) || 0);
        pushLiveAlert({
          id: `market-${topMover.key}-${marketUpdatedAt || 'live'}`,
          kind: 'market',
          icon: '₹',
          title: `${translate(topMover.key)} (${topMover.market}): ₹${topMover.modal.toLocaleString('en-IN')}`,
          body: `${translate('trend')}: ${topMover.change}`,
          notifyMobile: pct >= 5,
        });
      }
    }
  } catch { /* keep fallback */ }
}

function renderBuyers() {
  document.querySelector('#buyer-grid').innerHTML = demoBuyers.map((buyer) => `
    <article class="buyer-card">
      <div class="buyer-card-top"><span class="buyer-logo ${buyer.tone}">${buyer.initials}</span><div><strong>${buyer.name}</strong><small>${translate(buyer.locationKey)}</small></div><span class="verified-mark" aria-label="Sample listing">✦</span></div>
      <div class="buyer-crops">${buyer.cropKeys.map((key) => `<span>${translate(key)}</span>`).join('')}</div>
      <p class="buyer-detail">${translate(buyer.detailKey)}</p>
      <div class="buyer-card-bottom"><span>${translate('demoListing')}</span><button type="button" data-enquiry="${buyer.name}">${translate('sendEnquiry')} →</button></div>
    </article>`).join('');
}

function renderEnquiries() {
  const container = document.querySelector('#enquiries-list');
  if (!container) return;
  const items = serverEnquiries !== null ? serverEnquiries : loadEnquiries();
  if (!items.length) {
    container.innerHTML = `<p class="history-empty">${translate('noEnquiriesYet')}</p>`;
    return;
  }
  container.innerHTML = items.map((item) => {
    const dateLabel = item.date || (item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '');
    return `<div class="history-item"><div><strong>${item.buyer}</strong><small>${item.message} · ${dateLabel}</small></div><span class="fit-pill">${translate('statusSent')}</span></div>`;
  }).join('');
}

function syncEnquiryModalText(modal, buyerName = '') {
  if (buyerName) modal.dataset.buyerName = buyerName;
  const activeBuyer = modal.dataset.buyerName || '';
  modal.querySelector('#enquiry-title').textContent = activeBuyer ? `${translate('enquiryTitle')} · ${activeBuyer}` : translate('enquiryTitle');
  modal.querySelector('.enquiry-copy').textContent = translate('enquiryIntro');
  modal.querySelector('[data-label="name"]').textContent = translate('fullName');
  modal.querySelector('[data-label="phone"]').textContent = translate('phoneNumber');
  modal.querySelector('[data-label="message"]').textContent = translate('yourMessage');
  modal.querySelector('[data-label="submit"]').textContent = `${translate('sendDemoEnquiry')} →`;
  modal.querySelector('.enquiry-note').textContent = translate('buyerDisclaimer');
}

function createEnquiryModal(showToast) {
  const backdrop = document.createElement('div');
  backdrop.className = 'enquiry-backdrop';
  backdrop.hidden = true;
  backdrop.innerHTML = `<section class="enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title"><button class="modal-close" data-close-enquiry aria-label="Close">×</button><span class="enquiry-symbol">⇄</span><h2 id="enquiry-title"></h2><p class="enquiry-copy"></p><form><label class="input-field"><span data-label="name"></span><input name="name" value="Ramesh Kumar" required /></label><label class="input-field"><span data-label="phone"></span><input name="phone" value="+91 98765 43210" required /></label><label class="input-field"><span data-label="message"></span><textarea name="message" required rows="3"></textarea></label><button class="primary-button wide-button" type="submit" data-label="submit"></button><small class="enquiry-note"></small></form></section>`;
  document.body.append(backdrop);
  syncEnquiryModalText(backdrop);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || event.target.closest('[data-close-enquiry]')) backdrop.hidden = true;
  });
  backdrop.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const buyer = backdrop.dataset.buyerName || 'Buyer';
    const message = form.message.value.trim();
    const name = form.name.value.trim();
    const phone = form.phone.value.trim();

    if (getAuthToken()) {
      try {
        const data = await apiRequest('/api/market/enquiries', {
          method: 'POST',
          body: JSON.stringify({ buyer, name, phone, message }),
        });
        if (data.enquiry) {
          serverEnquiries = [data.enquiry, ...(serverEnquiries || [])];
        }
      } catch { /* fallback to local */ }
    }

    const items = loadEnquiries();
    items.unshift({
      buyer,
      message,
      date: new Date().toLocaleDateString(),
    });
    saveEnquiries(items);
    renderEnquiries();
    form.message.value = '';
    backdrop.hidden = true;
    showToast(translate('enquirySaved'));
  });
  return backdrop;
}

export function initMarket(showToast) {
  document.querySelector('#crop-search').addEventListener('input', renderMarkets);
  document.querySelector('#market-filter').addEventListener('change', renderMarkets);
  document.querySelector('#mandi-filter').addEventListener('change', renderMarkets);
  document.querySelector('#market-sort')?.addEventListener('change', renderMarkets);
  document.querySelector('#market-table-body').addEventListener('click', (event) => {
    const tr = event.target.closest('tr[data-crop-key]');
    if (!tr) return;
    activeCropKey = tr.dataset.cropKey;
    const aiBox = document.querySelector('#market-ai-box');
    if (aiBox) aiBox.hidden = true;
    renderMarkets();
  });
  document.querySelector('#market-ai-btn')?.addEventListener('click', async () => {
    const row = marketRows.find((item) => item.key === activeCropKey) || marketRows[0];
    const aiBox = document.querySelector('#market-ai-box');
    const btn = document.querySelector('#market-ai-btn');
    if (!row || !aiBox || !btn) return;
    btn.disabled = true;
    try {
      const data = await apiRequest('/api/market/analyze', {
        method: 'POST',
        body: JSON.stringify({
          crop: translate(row.key),
          market: row.market,
          min: row.min,
          max: row.max,
          modal: row.modal,
          series: row.series,
          language: getLanguage(),
        }),
      });
      aiBox.className = 'ai-insight-box';
      const dirKey = data.direction === 'increasing' ? 'trendIncreasing' : data.direction === 'decreasing' ? 'trendDecreasing' : 'trendStable';
      aiBox.innerHTML = `<strong>${translate('aiBadge')} · ${translate(dirKey)} (${data.percentChange >= 0 ? '+' : ''}${data.percentChange}%)</strong><p>${data.analysis} ${data.sellingTip}</p><small>${data.disclaimer}</small><div class="ai-followup-bar"><button type="button" class="outline-button compact-button" data-market-listen>🔊 ${translate('listenAnswer')}</button><button type="button" class="outline-button compact-button" data-market-followup>🎙 ${translate('askGeminiFollowup')}</button></div>`;
      aiBox.querySelector('[data-market-listen]')?.addEventListener('click', (event) => {
        explainAndSpeak({
          topic: `${row.crop} Mandi Price Trend`,
          summary: `Crop: ${row.crop}, Market: ${row.market}, Modal price: ₹${row.modal}/qtl, 7-day change: ${data.percentChange}% (${data.direction}). Analysis: ${data.analysis}. Selling advice: ${data.sellingTip}`,
          fallbackText: `${data.analysis} ${data.sellingTip}`,
          button: event.currentTarget,
          showToast,
        });
      });
      aiBox.querySelector('[data-market-followup]')?.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
          detail: {
            label: `${translate(row.key)} · ${row.market}`,
            context: `Crop: ${row.crop}, Market: ${row.market}, Modal: ₹${row.modal}/qtl, 7-day change: ${data.percentChange}% (${data.direction}). AI Analysis: ${data.analysis} ${data.sellingTip}`,
          },
        }));
      });
      aiBox.hidden = false;
    } catch (err) {
      aiBox.className = 'ai-insight-box ai-insight-warn';
      const notConfigured = err.data?.code === 'GEMINI_NOT_CONFIGURED';
      const title = translate(notConfigured ? 'aiUnavailableTitle' : 'aiBusyTitle');
      const msg = notConfigured ? translate('aiUnavailableMsg') : err.message;
      aiBox.innerHTML = `<strong>${title}</strong><p>${msg}</p>`;
      aiBox.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });
  renderMarkets();
  renderBuyers();
  renderEnquiries();
  loadLiveMarkets();
  document.querySelector('#market-refresh-btn')?.addEventListener('click', async () => {
    const btn = document.querySelector('#market-refresh-btn');
    if (btn) btn.disabled = true;
    await loadLiveMarkets(true);
    if (btn) btn.disabled = false;
    showToast(translate('liveRefreshed'));
  });
  const modal = createEnquiryModal(showToast);
  document.querySelector('#buyer-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-enquiry]');
    if (!button) return;
    syncEnquiryModalText(modal, button.dataset.enquiry);
    modal.hidden = false;
    modal.querySelector('input').focus();
  });
  const syncFromServer = async () => {
    if (!getAuthToken()) {
      serverEnquiries = null;
      renderEnquiries();
      return;
    }
    try {
      const data = await apiRequest('/api/market/enquiries');
      serverEnquiries = data.enquiries || [];
      renderEnquiries();
    } catch {
      serverEnquiries = null;
      renderEnquiries();
    }
  };

  return {
    refresh: () => { renderMarkets(); renderBuyers(); renderEnquiries(); syncEnquiryModalText(modal); },
    syncFromServer,
  };
}
