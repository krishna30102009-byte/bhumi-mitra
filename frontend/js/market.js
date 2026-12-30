import { demoMarkets, demoBuyers } from './data.js';
import { translate, translateIn } from './language.js';

const icons = { onion: 'onion', grapes: 'grape', tomato: 'tomato', wheat: 'wheat', cotton: 'cotton', soybean: 'soy' };
const currency = (value) => `₹${value.toLocaleString('en-IN')}`;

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

export function renderMarkets() {
  const body = document.querySelector('#market-table-body');
  const query = document.querySelector('#crop-search').value.trim().toLocaleLowerCase();
  const category = document.querySelector('#market-filter').value;
  const market = document.querySelector('#mandi-filter').value;
  const matches = demoMarkets.filter((row) => matchesQuery(row, query)
    && (category === 'all' || row.category === category)
    && (market === 'all' || row.market === market));
  body.innerHTML = matches.map((row) => {
    const bars = row.bars.map((height) => `<i style="height:${height}px"></i>`).join('');
    return `<tr><td><span class="commodity-cell"><span class="table-commodity ${icons[row.key]}">${row.icon}</span>${translate(row.key)}</span></td><td>${row.market}</td><td>${currency(row.min)}</td><td>${currency(row.max)}</td><td class="modal-price">${currency(row.modal)}</td><td><span class="trend-bars ${row.trend === 'down' ? 'down' : ''}">${bars}</span></td></tr>`;
  }).join('');
  document.querySelector('#market-count').textContent = `${matches.length} ${translate('cropsCount')}`;
  document.querySelector('#market-empty').hidden = matches.length > 0;
  body.closest('table').hidden = matches.length === 0;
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
  backdrop.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    backdrop.hidden = true;
    showToast(translate('enquirySaved'));
  });
  return backdrop;
}

export function initMarket(showToast) {
  document.querySelector('#crop-search').addEventListener('input', renderMarkets);
  document.querySelector('#market-filter').addEventListener('change', renderMarkets);
  document.querySelector('#mandi-filter').addEventListener('change', renderMarkets);
  renderMarkets();
  renderBuyers();
  const modal = createEnquiryModal(showToast);
  document.querySelector('#buyer-grid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-enquiry]');
    if (!button) return;
    syncEnquiryModalText(modal, button.dataset.enquiry);
    modal.hidden = false;
    modal.querySelector('input').focus();
  });
  return { refresh: () => { renderMarkets(); renderBuyers(); syncEnquiryModalText(modal); } };
}
