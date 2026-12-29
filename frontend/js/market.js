import { demoMarkets, demoBuyers } from './data.js';
import { translate } from './language.js';

const icons = { onion: 'onion', grapes: 'grape', tomato: 'tomato', wheat: 'wheat', cotton: 'cotton', soybean: 'soy' };
const currency = (value) => `₹${value.toLocaleString('en-IN')}`;

export function renderMarkets() {
  const body = document.querySelector('#market-table-body');
  const query = document.querySelector('#crop-search').value.trim().toLocaleLowerCase();
  const category = document.querySelector('#market-filter').value;
  const market = document.querySelector('#mandi-filter').value;
  const matches = demoMarkets.filter((row) => row.crop.toLowerCase().includes(query)
    && (category === 'all' || row.category === category)
    && (market === 'all' || row.market === market));
  body.innerHTML = matches.map((row) => {
    const bars = row.bars.map((height) => `<i style="height:${height}px"></i>`).join('');
    return `<tr><td><span class="commodity-cell"><span class="table-commodity ${icons[row.key]}">${row.icon}</span>${translate(row.key)}</span></td><td>${row.market}</td><td>${currency(row.min)}</td><td>${currency(row.max)}</td><td class="modal-price">${currency(row.modal)}</td><td><span class="trend-bars ${row.trend === 'down' ? 'down' : ''}">${bars}</span></td></tr>`;
  }).join('');
  document.querySelector('#market-count').textContent = `${matches.length} ${translate('cropsCount') || 'crops'}`;
  document.querySelector('#market-empty').hidden = matches.length > 0;
  body.closest('table').hidden = matches.length === 0;
}

function renderBuyers() {
  document.querySelector('#buyer-grid').innerHTML = demoBuyers.map((buyer) => `
    <article class="buyer-card">
      <div class="buyer-card-top"><span class="buyer-logo ${buyer.tone}">${buyer.initials}</span><div><strong>${buyer.name}</strong><small>${buyer.location}</small></div><span class="verified-mark" aria-label="Sample listing">✦</span></div>
      <div class="buyer-crops">${buyer.crops.map((crop) => `<span>${crop}</span>`).join('')}</div>
      <p class="buyer-detail">${buyer.detail}</p>
      <div class="buyer-card-bottom"><span>DEMO LISTING</span><button type="button" data-enquiry="${buyer.name}">${translate('sendEnquiry')} →</button></div>
    </article>`).join('');
}

function createEnquiryModal(showToast) {
  const backdrop = document.createElement('div');
  backdrop.className = 'enquiry-backdrop';
  backdrop.hidden = true;
  backdrop.innerHTML = `<section class="enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title"><button class="modal-close" data-close-enquiry aria-label="Close">×</button><span class="enquiry-symbol">⇄</span><h2 id="enquiry-title"></h2><p class="enquiry-copy"></p><form><label class="input-field"><span>${translate('fullName')}</span><input name="name" value="Ramesh Kumar" required /></label><label class="input-field"><span>${translate('phoneNumber')}</span><input name="phone" value="+91 98765 43210" required /></label><label class="input-field"><span>${translate('yourMessage')}</span><textarea name="message" required rows="3"></textarea></label><button class="primary-button wide-button" type="submit">${translate('sendDemoEnquiry')} →</button><small class="enquiry-note">${translate('buyerDisclaimer')}</small></form></section>`;
  document.body.append(backdrop);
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
    modal.querySelector('#enquiry-title').textContent = `${translate('enquiryTitle')} · ${button.dataset.enquiry}`;
    modal.querySelector('.enquiry-copy').textContent = translate('enquiryIntro');
    modal.hidden = false;
    modal.querySelector('input').focus();
  });
  return { refresh: () => { renderMarkets(); renderBuyers(); } };
}
