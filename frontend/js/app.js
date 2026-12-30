import { getLanguage, languageLabel, setLanguage, translate } from './language.js';
import { initNavigation } from './navigation.js';
import { initWeather, renderForecast } from './weather.js';
import { initMarket } from './market.js';
import { initCropHealth } from './cropHealth.js';
import { initSoil } from './soil.js';

const PROFILE_KEY = 'bhumiMitra.demoProfile.v1';
let toastTimer;

function showToast(message, type = '') {
  const region = document.querySelector('#toast-region');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  region.append(toast);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.remove(), 3200);
}

function getProfile() {
  const defaults = {
    name: 'Ramesh Kumar',
    phone: '+91 98765 43210',
    district: 'Nashik',
    state: 'Maharashtra',
    farmSize: '4.5',
    primaryCrops: 'Onion, Grapes',
    notificationsOn: true,
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') };
  } catch {
    return defaults;
  }
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase() || '').join('') || 'RK';
}

function updateProfileDisplay(profile) {
  const name = profile.name || 'Ramesh Kumar';
  document.querySelector('#profile-name').value = name;
  document.querySelector('#profile-phone').value = profile.phone || '';
  document.querySelector('#profile-district').value = profile.district || '';
  document.querySelector('#profile-state').value = profile.state || 'Maharashtra';
  const sizeInput = document.querySelector('#profile-farm-size');
  const cropsInput = document.querySelector('#profile-primary-crops');
  if (sizeInput) sizeInput.value = profile.farmSize || '4.5';
  if (cropsInput) cropsInput.value = profile.primaryCrops || 'Onion, Grapes';
  const statSize = document.querySelector('#profile-stat-size');
  const statCrops = document.querySelector('#profile-stat-crops');
  if (statSize) statSize.textContent = profile.farmSize || '4.5';
  if (statCrops) statCrops.textContent = profile.primaryCrops || 'Onion, Grapes';
  const toggle = document.querySelector('#notification-toggle');
  if (toggle) {
    const isOn = profile.notificationsOn !== false;
    toggle.classList.toggle('on', isOn);
    toggle.setAttribute('aria-checked', String(isOn));
  }
  document.querySelector('#header-name').textContent = name.split(/\s+/).slice(0, 2).join(' ');
  document.querySelector('#welcome-name').textContent = name.split(/\s+/)[0];
  document.querySelector('#profile-display-name').textContent = name;
  document.querySelector('#header-avatar').textContent = initials(name);
  document.querySelector('#profile-avatar').textContent = initials(name);
}

function initAuthModal() {
  const backdrop = document.querySelector('#modal-backdrop');
  const close = () => {
    backdrop.hidden = true;
    document.querySelector('#auth-complete').hidden = true;
    document.querySelector('#auth-form').hidden = false;
  };
  const setMode = (mode) => {
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => tab.classList.toggle('active', tab.dataset.authTab === mode));
    document.querySelector('#auth-name-field').hidden = mode !== 'signup';
    document.querySelector('#auth-name').required = mode === 'signup';
    document.querySelector('#auth-title').textContent = translate(mode === 'signup' ? 'signUp' : 'welcomeBack');
    document.querySelector('#auth-submit').textContent = `${translate(mode === 'signup' ? 'signUp' : 'continueDemo')} →`;
    document.querySelector('#auth-form').dataset.mode = mode;
  };

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="open-auth"]')) {
      backdrop.hidden = false;
      setMode('login');
      document.querySelector('#auth-email').focus();
    }
  });
  document.querySelector('#modal-close').addEventListener('click', close);
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !backdrop.hidden) close(); });
  document.querySelectorAll('[data-auth-tab]').forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.authTab)));
  document.querySelector('#auth-form').addEventListener('submit', (event) => {
    event.preventDefault();
    document.querySelector('#auth-form').hidden = true;
    document.querySelector('#auth-complete').hidden = false;
  });
  document.querySelector('#auth-done').addEventListener('click', close);
}

function initProfile() {
  updateProfileDisplay(getProfile());
  document.querySelector('#profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const profile = {
      name: document.querySelector('#profile-name').value.trim(),
      phone: document.querySelector('#profile-phone').value.trim(),
      district: document.querySelector('#profile-district').value.trim(),
      state: document.querySelector('#profile-state').value,
      farmSize: document.querySelector('#profile-farm-size')?.value.trim() || '4.5',
      primaryCrops: document.querySelector('#profile-primary-crops')?.value.trim() || 'Onion, Grapes',
      notificationsOn: document.querySelector('#notification-toggle')?.classList.contains('on') !== false,
    };
    if (!profile.name) {
      showToast(translate('profileRequired'), 'error');
      return;
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    updateProfileDisplay(profile);
    const message = document.querySelector('#profile-save-message');
    message.hidden = false;
    showToast(translate('profileSaved'));
  });
  document.querySelector('[data-action="logout"]').addEventListener('click', () => showToast(translate('signedOut')));
  document.querySelector('#notification-toggle').addEventListener('click', (event) => {
    const button = event.currentTarget;
    const isOn = button.classList.toggle('on');
    button.setAttribute('aria-checked', String(isOn));
    try {
      const current = getProfile();
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...current, notificationsOn: isOn }));
    } catch { /* ignore */ }
    showToast(isOn ? translate('notificationsTitle') : translate('markReadDone'));
  });
  document.querySelector('#reset-demo-btn')?.addEventListener('click', () => {
    try {
      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith('bhumiMitra.')) localStorage.removeItem(key);
      });
    } catch { /* ignore */ }
    showToast(translate('demoDataReset'));
    window.setTimeout(() => window.location.reload(), 600);
  });
}

function initHeader(showToast) {
  const button = document.querySelector('#notification-button');
  const panel = document.querySelector('#notification-panel');
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    panel.hidden = !panel.hidden;
  });
  document.addEventListener('click', (event) => {
    if (!panel.contains(event.target) && !button.contains(event.target)) panel.hidden = true;
  });
  document.querySelector('#mark-read').addEventListener('click', () => {
    panel.hidden = true;
    button.querySelector('i').hidden = true;
    showToast(translate('markReadDone'));
  });
  document.querySelector('.dismiss-alert').addEventListener('click', () => {
    document.querySelector('.alert-strip').remove();
    showToast(translate('markReadDone'));
  });
  document.querySelector('[data-action="help"]').addEventListener('click', () => showToast(translate('supportToast')));
}

function initSearch(navigation, market) {
  const search = document.querySelector('#global-search');
  const routeWords = [
    ['weather', 'weather'], ['forecast', 'weather'], ['मौसम', 'weather'], ['हवामान', 'weather'],
    ['crop', 'crop'], ['फसल', 'crop'], ['पीक', 'crop'], ['disease', 'crop'],
    ['market', 'market'], ['price', 'market'], ['onion', 'market'], ['grape', 'market'], ['tomato', 'market'], ['wheat', 'market'], ['cotton', 'market'], ['soybean', 'market'], ['बाज़ार', 'market'], ['बाजार', 'market'], ['बाजारभाव', 'market'],
    ['soil', 'soil'], ['मिट्टी', 'soil'], ['माती', 'soil'], ['profile', 'profile'], ['प्रोफ़ाइल', 'profile'],
  ];
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !search.value.trim()) return;
    const value = search.value.trim().toLocaleLowerCase();
    const match = routeWords.find(([word]) => value.includes(word));
    if (!match) {
      showToast(translate('searchNothing'));
      return;
    }
    navigation.navigate(match[1]);
    if (match[1] === 'market' && !['market', 'price', 'बाज़ार', 'बाजार', 'बाजारभाव'].some((word) => value.includes(word))) {
      document.querySelector('#crop-search').value = search.value;
      market.refresh();
    }
    search.value = '';
  });
  search.closest('.search-box').addEventListener('click', () => {
    if (window.matchMedia('(max-width: 580px)').matches) {
      search.closest('.search-box').classList.add('search-open');
      search.focus();
    }
  });
  document.addEventListener('click', (event) => {
    const box = search.closest('.search-box');
    if (window.matchMedia('(max-width: 580px)').matches && !box.contains(event.target) && !search.value) box.classList.remove('search-open');
  });
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      search.focus();
    }
  });
}

function updateDashboardDate(language = getLanguage()) {
  const el = document.querySelector('#dashboard-date');
  if (!el) return;
  const localeMap = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };
  const locale = localeMap[language] || 'en-IN';
  try {
    const formatted = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    el.textContent = language === 'en' ? formatted.toUpperCase() : formatted;
  } catch {
    el.textContent = new Date().toDateString().toUpperCase();
  }
}

function initLanguage(navigation, weather, market, cropHealth, soil) {
  const picker = document.querySelector('#language-picker');
  let saved = 'en';
  try { saved = localStorage.getItem('bhumiMitra.language') || 'en'; } catch { /* local storage may be disabled */ }
  picker.value = ['en', 'hi', 'mr'].includes(saved) ? saved : 'en';
  setLanguage(picker.value);
  updateDashboardDate(picker.value);
  navigation.refresh();
  weather.updateLocation();
  renderForecast();
  market.refresh();
  cropHealth.refresh();
  soil.refresh();
  document.querySelector('#profile-language').textContent = languageLabel();
  picker.addEventListener('change', () => {
    const language = setLanguage(picker.value);
    try { localStorage.setItem('bhumiMitra.language', language); } catch { /* the interface still works without persistence */ }
    updateDashboardDate(language);
    navigation.refresh();
    weather.updateLocation();
    renderForecast();
    market.refresh();
    cropHealth.refresh();
    soil.refresh();
    document.querySelector('#profile-language').textContent = languageLabel(language);
  });
}

const navigation = initNavigation();
const weather = initWeather(showToast);
const market = initMarket(showToast);
const cropHealth = initCropHealth(showToast);
const soil = initSoil(showToast);
initAuthModal();
initProfile();
initHeader(showToast);
initSearch(navigation, market);
initLanguage(navigation, weather, market, cropHealth, soil);

export { showToast };
