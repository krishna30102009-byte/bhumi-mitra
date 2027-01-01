import { getLanguage, languageLabel, setLanguage, translate } from './language.js';
import { initNavigation } from './navigation.js';
import { initWeather, renderForecast } from './weather.js';
import { initMarket } from './market.js';
import { initCropHealth } from './cropHealth.js';
import { initSoil } from './soil.js';
import { apiRequest, apiUrl, getAuthToken, setAuthToken } from './api.js';
import { renderNotificationPanel, loadInitialLiveAlert, requestMobileAlertPermission, triggerServerLiveNotification } from './notifications.js';
import { explainAndSpeak, getGuidanceLanguage, setGuidanceLanguage, startVoiceCapture, stopSpeaking } from './voice.js';

const PROFILE_KEY = 'bhumiMitra.demoProfile.v1';
let toastTimer;
let currentAuthUser = null;
let onAuthChange = () => {};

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
  const safe = profile && typeof profile === 'object' ? profile : getProfile();
  const name = safe.name || 'Ramesh Kumar';
  document.querySelector('#profile-name').value = name;
  document.querySelector('#profile-phone').value = safe.phone || '';
  document.querySelector('#profile-district').value = safe.district || '';
  document.querySelector('#profile-state').value = safe.state || 'Maharashtra';
  const sizeInput = document.querySelector('#profile-farm-size');
  const cropsInput = document.querySelector('#profile-primary-crops');
  if (sizeInput) sizeInput.value = safe.farmSize || '4.5';
  if (cropsInput) cropsInput.value = safe.primaryCrops || 'Onion, Grapes';
  const statSize = document.querySelector('#profile-stat-size');
  const statCrops = document.querySelector('#profile-stat-crops');
  if (statSize) statSize.textContent = safe.farmSize || '4.5';
  if (statCrops) statCrops.textContent = safe.primaryCrops || 'Onion, Grapes';
  const toggle = document.querySelector('#notification-toggle');
  if (toggle) {
    const isOn = safe.notificationsOn !== false;
    toggle.classList.toggle('on', isOn);
    toggle.setAttribute('aria-checked', String(isOn));
  }
  document.querySelector('#header-name').textContent = name.split(/\s+/).slice(0, 2).join(' ');
  document.querySelector('#welcome-name').textContent = name.split(/\s+/)[0];
  document.querySelector('#profile-display-name').textContent = name;
  document.querySelector('#header-avatar').textContent = initials(name);
  document.querySelector('#profile-avatar').textContent = initials(name);

  const badge = document.querySelector('#profile-account-badge');
  const subtitle = document.querySelector('#profile-account-subtitle');
  const statusTitle = document.querySelector('#auth-status-title');
  const statusDesc = document.querySelector('#auth-status-desc');
  const statusBtn = document.querySelector('#auth-status-btn');
  const memberSince = document.querySelector('#profile-member-since');

  if (currentAuthUser) {
    badge?.classList.add('active-account');
    if (badge) badge.querySelector('span').textContent = translate('activeAccountBadge');
    if (subtitle) subtitle.textContent = currentAuthUser.email || translate('activeAccountSub');
    if (statusTitle) statusTitle.textContent = translate('demoSignedIn');
    if (statusDesc) statusDesc.textContent = `${currentAuthUser.email} · ${translate('activeAccountSub')}`;
    if (statusBtn) statusBtn.hidden = true;
    if (memberSince && currentAuthUser.createdAt) {
      const date = new Date(currentAuthUser.createdAt);
      if (!Number.isNaN(date.getTime())) {
        memberSince.textContent = date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      }
    }
  } else {
    badge?.classList.remove('active-account');
    if (badge) badge.querySelector('span').textContent = translate('demoAccount');
    if (subtitle) subtitle.textContent = translate('sampleFarmer');
    if (statusTitle) statusTitle.textContent = translate('authPlaceholderTitle');
    if (statusDesc) statusDesc.textContent = translate('authPlaceholderText');
    if (statusBtn) statusBtn.hidden = false;
    if (memberSince) memberSince.textContent = 'Aug 2024';
  }
}

function initAuthModal() {
  const backdrop = document.querySelector('#modal-backdrop');
  const tabsBar = document.querySelector('#auth-tabs');
  const errorBox = document.querySelector('#auth-error');
  const verifyErrorBox = document.querySelector('#auth-verify-error');
  const devCodeBox = document.querySelector('#auth-dev-code');
  const form = document.querySelector('#auth-form');
  const verifyForm = document.querySelector('#auth-verify-form');
  const submitBtn = document.querySelector('#auth-submit');
  const verifySubmitBtn = document.querySelector('#auth-verify-submit');
  let pendingEmail = '';

  const showError = (msg) => {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  };

  const showVerifyError = (msg) => {
    if (!verifyErrorBox) return;
    verifyErrorBox.textContent = msg;
    verifyErrorBox.hidden = !msg;
  };

  const showDevCode = (code) => {
    if (!devCodeBox) return;
    if (code) {
      devCodeBox.textContent = `${translate('devCodeHint')} ${code}`;
      devCodeBox.hidden = false;
    } else {
      devCodeBox.hidden = true;
    }
  };

  const closeBtn = document.querySelector('#modal-close');
  const isGateActive = () => !getAuthToken();

  const close = () => {
    if (isGateActive()) return;
    backdrop.hidden = true;
    document.querySelector('#auth-complete').hidden = true;
    if (verifyForm) verifyForm.hidden = true;
    form.hidden = false;
    if (tabsBar) tabsBar.hidden = false;
    showError('');
    showVerifyError('');
    showDevCode('');
  };

  const openModal = (mode = 'signup') => {
    backdrop.hidden = false;
    if (closeBtn) closeBtn.hidden = isGateActive();
    setMode(mode);
    if (mode === 'signup') document.querySelector('#auth-name')?.focus();
    else document.querySelector('#auth-email')?.focus();
  };

  const setMode = (mode) => {
    if (tabsBar) tabsBar.hidden = false;
    if (verifyForm) verifyForm.hidden = true;
    form.hidden = false;
    document.querySelectorAll('[data-auth-tab]').forEach((tab) => tab.classList.toggle('active', tab.dataset.authTab === mode));
    document.querySelector('#auth-name-field').hidden = mode !== 'signup';
    document.querySelector('#auth-name').required = mode === 'signup';
    document.querySelector('#auth-title').textContent = translate(mode === 'signup' ? 'signUp' : 'welcomeBack');
    const introEl = document.querySelector('#auth-intro');
    if (introEl) introEl.textContent = translate(mode === 'signup' ? 'signupIntro' : 'demoAuthIntro');
    submitBtn.textContent = `${translate(mode === 'signup' ? 'signUp' : 'login')} →`;
    form.dataset.mode = mode;
    showError('');
  };

  const openVerifyStep = (email, devCode = '') => {
    pendingEmail = email;
    if (tabsBar) tabsBar.hidden = true;
    form.hidden = true;
    if (verifyForm) verifyForm.hidden = false;
    document.querySelector('#auth-title').textContent = translate('verifyTitle');
    const introEl = document.querySelector('#auth-intro');
    if (introEl) introEl.textContent = `${translate('verifyIntro')} ${email}`;
    const codeInput = document.querySelector('#auth-verify-code');
    if (codeInput) {
      codeInput.value = '';
      codeInput.focus();
    }
    showVerifyError('');
    showDevCode(devCode);
  };

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="open-auth"]')) {
      openModal(isGateActive() ? 'signup' : 'login');
    }
  });
  closeBtn?.addEventListener('click', close);
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !backdrop.hidden) close(); });
  document.querySelectorAll('[data-auth-tab]').forEach((tab) => tab.addEventListener('click', () => setMode(tab.dataset.authTab)));
  document.querySelector('#auth-back-btn')?.addEventListener('click', () => setMode('login'));

  const resendBtn = document.querySelector('#auth-resend-btn');
  resendBtn?.addEventListener('click', async () => {
    if (!pendingEmail || resendBtn.disabled) return;
    resendBtn.disabled = true;
    showVerifyError('');
    try {
      const data = await apiRequest('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail }),
      });
      showDevCode(data.devVerificationCode || '');
      showToast(translate('codeResentToast'));
    } catch (err) {
      showVerifyError(err.message || translate('authServerError'));
    } finally {
      window.setTimeout(() => { resendBtn.disabled = false; }, 15000);
    }
  });

  verifyForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (verifySubmitBtn.disabled) return;
    const rawCode = document.querySelector('#auth-verify-code').value;
    const devanagari = '०१२३४५६७८९';
    const code = rawCode.replace(/[०-९]/g, (c) => String(devanagari.indexOf(c))).replace(/\D/g, '');
    showVerifyError('');
    verifySubmitBtn.disabled = true;
    verifySubmitBtn.textContent = translate('authSyncing');

    try {
      const data = await apiRequest('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail, code }),
      });
      if (!data?.farmer || !data?.token) {
        throw new Error(translate('authServerError'));
      }
      setAuthToken(data.token);
      currentAuthUser = data.farmer;
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data.farmer));
      updateProfileDisplay(data.farmer);
      onAuthChange();
      if (closeBtn) closeBtn.hidden = false;
      verifyForm.hidden = true;
      document.querySelector('#auth-complete').hidden = false;
      showToast(translate('authSignedUpToast'));
    } catch (err) {
      showVerifyError(err.message || translate('authServerError'));
    } finally {
      verifySubmitBtn.disabled = false;
      verifySubmitBtn.textContent = translate('verifyEmailBtn');
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitBtn.disabled) return;
    const mode = form.dataset.mode === 'signup' ? 'signup' : 'login';
    const email = document.querySelector('#auth-email').value.trim();
    const password = document.querySelector('#auth-password').value;
    const payload = { email, password };
    if (mode === 'signup') {
      const blockedDomains = ['example.com', 'example.org', 'example.net', 'test.com', 'fake.com', 'mailinator.com', 'tempmail.com', 'yopmail.com'];
      const [localPart = '', domain = ''] = email.toLowerCase().split('@');
      if (blockedDomains.includes(domain) || /^(example\d*|test\d*|demo\d*|fake\d*|asdf+|qwerty+|abc\d*)$/i.test(localPart)) {
        showError(translate('invalidRealEmail'));
        return;
      }
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password) || /^(.)\1+$/.test(password) || ['12345678', '123456789', '1234567890', 'password', 'password123'].includes(password.toLowerCase())) {
        showError(translate('weakPasswordMsg'));
        return;
      }
      payload.name = document.querySelector('#auth-name').value.trim();
      payload.phone = document.querySelector('#auth-phone')?.value.trim() || '';
      payload.district = document.querySelector('#auth-district')?.value.trim() || 'Nashik';
    }

    showError('');
    submitBtn.disabled = true;
    submitBtn.textContent = translate('authSyncing');

    try {
      const data = await apiRequest(`/api/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.verificationRequired) {
        openVerifyStep(data.email || email, data.devVerificationCode || '');
        return;
      }
      if (!data?.farmer || !data?.token) {
        throw new Error(translate('authServerError'));
      }
      setAuthToken(data.token);
      currentAuthUser = data.farmer;
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data.farmer));
      updateProfileDisplay(data.farmer);
      onAuthChange();
      if (closeBtn) closeBtn.hidden = false;
      form.hidden = true;
      document.querySelector('#auth-complete').hidden = false;
      showToast(translate('authSignedInToast'));
    } catch (err) {
      if (err.data?.verificationRequired) {
        openVerifyStep(err.data.email || email, err.data.devVerificationCode || '');
        return;
      }
      showError(err.message || translate('authServerError'));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = `${translate(mode === 'signup' ? 'signUp' : 'login')} →`;
    }
  });
  document.querySelector('#auth-done').addEventListener('click', close);
  if (isGateActive()) {
    openModal('signup');
  }
  const syncText = () => {
    if (!verifyForm.hidden) {
      document.querySelector('#auth-title').textContent = translate('verifyTitle');
      const introEl = document.querySelector('#auth-intro');
      if (introEl && pendingEmail) introEl.textContent = `${translate('verifyIntro')} ${pendingEmail}`;
      return;
    }
    const mode = form.dataset.mode === 'signup' ? 'signup' : 'login';
    document.querySelector('#auth-title').textContent = translate(mode === 'signup' ? 'signUp' : 'welcomeBack');
    const introEl = document.querySelector('#auth-intro');
    if (introEl) introEl.textContent = translate(mode === 'signup' ? 'signupIntro' : 'demoAuthIntro');
    submitBtn.textContent = `${translate(mode === 'signup' ? 'signUp' : 'login')} →`;
  };
  return { openModal, syncText };
}

async function restoreAuthSession() {
  const token = getAuthToken();
  if (!token) return;
  try {
    const data = await apiRequest('/api/auth/me');
    if (data?.farmer) {
      currentAuthUser = data.farmer;
      localStorage.setItem(PROFILE_KEY, JSON.stringify(data.farmer));
      updateProfileDisplay(data.farmer);
      onAuthChange();
    }
  } catch (err) {
    if (err.status === 401) {
      setAuthToken('');
      currentAuthUser = null;
      updateProfileDisplay(getProfile());
    }
  }
}

function initProfile(authModal) {
  updateProfileDisplay(getProfile());
  restoreAuthSession();
  document.querySelector('#profile-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const profile = {
      name: document.querySelector('#profile-name').value.trim(),
      phone: document.querySelector('#profile-phone').value.trim(),
      district: document.querySelector('#profile-district').value.trim(),
      state: document.querySelector('#profile-state').value,
      farmSize: document.querySelector('#profile-farm-size')?.value.trim() || '4.5',
      primaryCrops: document.querySelector('#profile-primary-crops')?.value.trim() || 'Onion, Grapes',
      notificationsOn: document.querySelector('#notification-toggle')?.classList.contains('on') !== false,
      preferredLanguage: getLanguage(),
    };
    if (!profile.name) {
      showToast(translate('profileRequired'), 'error');
      return;
    }
    if (getAuthToken()) {
      try {
        const data = await apiRequest('/api/profile', {
          method: 'PUT',
          body: JSON.stringify(profile),
        });
        currentAuthUser = data.farmer;
        localStorage.setItem(PROFILE_KEY, JSON.stringify(data.farmer));
        updateProfileDisplay(data.farmer);
      } catch (err) {
        showToast(err.message || translate('authServerError'), 'error');
        return;
      }
    } else {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      updateProfileDisplay(profile);
    }
    const message = document.querySelector('#profile-save-message');
    message.hidden = false;
    showToast(translate('profileSaved'));
  });
  document.querySelector('[data-action="logout"]').addEventListener('click', async () => {
    if (getAuthToken()) {
      try { await apiRequest('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    }
    setAuthToken('');
    currentAuthUser = null;
    localStorage.removeItem(PROFILE_KEY);
    updateProfileDisplay(getProfile());
    onAuthChange();
    showToast(translate('signedOut'));
    authModal.openModal('login');
  });
  document.querySelector('#notification-toggle').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const isOn = button.classList.toggle('on');
    button.setAttribute('aria-checked', String(isOn));
    try {
      const current = getProfile();
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...current, notificationsOn: isOn }));
    } catch { /* ignore */ }
    if (isOn) {
      const granted = await requestMobileAlertPermission();
      showToast(granted ? translate('mobileAlertsEnabled') : translate('mobileAlertsBlocked'), granted ? '' : 'error');
    } else {
      showToast(translate('markReadDone'));
    }
  });
  document.querySelector('#test-mobile-alert')?.addEventListener('click', async () => {
    const granted = await requestMobileAlertPermission();
    if (!granted) {
      showToast(translate('mobileAlertsBlocked'), 'error');
      return;
    }
    const result = await triggerServerLiveNotification();
    showToast(result?.ok ? translate('testAlertSent') : translate('mobileAlertsBlocked'), result?.ok ? '' : 'error');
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

function initAppUpdates(showToast) {
  const statusEl = document.querySelector('#app-version-status');
  const checkBtn = document.querySelector('#check-update-btn');
  const applyBtn = document.querySelector('#apply-update-btn');
  const popup = document.querySelector('#update-popup-backdrop');
  const popupClose = document.querySelector('#update-popup-close');
  const popupLater = document.querySelector('#update-popup-later');
  const popupApply = document.querySelector('#update-popup-apply');
  const popupCurrent = document.querySelector('#update-popup-current');
  const popupLatest = document.querySelector('#update-popup-latest');
  const popupNotes = document.querySelector('#update-popup-notes');
  const popupError = document.querySelector('#update-popup-error');
  if (!checkBtn || !applyBtn) return;

  const DISMISSED_KEY = 'bhumiMitra.dismissedUpdateCommit.v1';
  let swUpdateWaiting = false;
  let latestUpdateKey = '';
  let isApplying = false;

  const hidePopup = (dismiss = false) => {
    if (dismiss && latestUpdateKey) {
      try { sessionStorage.setItem(DISMISSED_KEY, latestUpdateKey); } catch { /* ignore */ }
    }
    if (popup) popup.hidden = true;
    if (popupError) popupError.hidden = true;
  };

  const showPopup = (data) => {
    if (!popup) return;
    if (popupCurrent) popupCurrent.textContent = `v${data.currentVersion} · ${data.currentCommit}`;
    if (popupLatest) popupLatest.textContent = data.latestCommit || 'new';
    if (popupNotes) {
      if (data.latestMessage) {
        popupNotes.textContent = data.latestMessage;
        popupNotes.hidden = false;
      } else {
        popupNotes.hidden = true;
      }
    }
    if (popupError) popupError.hidden = true;
    popup.hidden = false;
  };

  const applyAppUpdate = async () => {
    if (isApplying) return;
    isApplying = true;
    applyBtn.disabled = true;
    applyBtn.textContent = translate('updatingApp');
    if (popupApply) {
      popupApply.disabled = true;
      popupApply.textContent = translate('updatingApp');
    }
    if (popupError) popupError.hidden = true;

    try {
      await apiRequest('/api/updates/apply', { method: 'POST' });
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update().catch(() => {});
        if (reg?.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      try { sessionStorage.removeItem(DISMISSED_KEY); } catch { /* ignore */ }
      showToast(translate('updateAppliedReload'));
      // Wait briefly for backend --watch restart if backend files changed, then reload.
      for (let i = 0; i < 10; i += 1) {
        await new Promise((r) => setTimeout(r, 400));
        const ok = await fetch(apiUrl('/api/health')).then((r) => r.ok).catch(() => false);
        if (ok) break;
      }
      window.location.reload();
    } catch (err) {
      isApplying = false;
      applyBtn.disabled = false;
      applyBtn.textContent = translate('updateNow');
      if (popupApply) {
        popupApply.disabled = false;
        popupApply.textContent = translate('updateNow');
      }
      const msg = err.message || translate('authServerError');
      if (popup && !popup.hidden && popupError) {
        popupError.textContent = msg;
        popupError.hidden = false;
      }
      showToast(msg, 'error');
    }
  };

  const checkUpdates = async (quiet = false) => {
    checkBtn.disabled = true;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update().catch(() => {});
          if (reg.waiting) swUpdateWaiting = true;
        }
      }

      const data = await apiRequest('/api/updates/check');
      const hasUpdate = Boolean(data.updateAvailable || swUpdateWaiting);
      latestUpdateKey = hasUpdate ? (data.latestCommit || 'sw-update') : '';

      if (statusEl) {
        statusEl.textContent = hasUpdate
          ? `${translate('updateAvailableMsg')} (${data.latestCommit}: ${data.latestMessage || ''})`
          : `${translate('upToDateMsg')} (v${data.currentVersion} · ${data.currentCommit})`;
      }
      applyBtn.hidden = !hasUpdate;

      if (hasUpdate) {
        let dismissed = '';
        try { dismissed = sessionStorage.getItem(DISMISSED_KEY) || ''; } catch { /* ignore */ }
        if (!quiet || dismissed !== latestUpdateKey) {
          showPopup(data);
        }
      } else if (!quiet) {
        showToast(translate('upToDateMsg'));
      }
    } catch (err) {
      if (!quiet) showToast(err.message || translate('authServerError'), 'error');
    } finally {
      checkBtn.disabled = false;
    }
  };

  checkBtn.addEventListener('click', () => checkUpdates(false));
  applyBtn.addEventListener('click', applyAppUpdate);
  popupApply?.addEventListener('click', applyAppUpdate);
  popupLater?.addEventListener('click', () => hidePopup(true));
  popupClose?.addEventListener('click', () => hidePopup(true));

  // Auto-check on startup, every 2 minutes, and whenever the user returns to the app.
  checkUpdates(true);
  window.setInterval(() => checkUpdates(true), 2 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkUpdates(true);
  });
}

function initHeader(showToast) {
  const button = document.querySelector('#notification-button');
  const panel = document.querySelector('#notification-panel');
  renderNotificationPanel();
  loadInitialLiveAlert();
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
  const voiceBtn = document.querySelector('#global-voice-btn');
  const routeWords = [
    ['dashboard', 'dashboard'], ['overview', 'dashboard'], ['home', 'dashboard'], ['डैशबोर्ड', 'dashboard'], ['आढावा', 'dashboard'],
    ['weather', 'weather'], ['forecast', 'weather'], ['rain', 'weather'], ['मौसम', 'weather'], ['हवामान', 'weather'], ['पाऊस', 'weather'],
    ['crop', 'crop'], ['फसल', 'crop'], ['पीक', 'crop'], ['disease', 'crop'], ['leaf', 'crop'], ['रोग', 'crop'],
    ['market', 'market'], ['price', 'market'], ['mandi', 'market'], ['onion', 'market'], ['grape', 'market'], ['tomato', 'market'],
    ['wheat', 'market'], ['cotton', 'market'], ['soybean', 'market'], ['pomegranate', 'market'], ['tur', 'market'],
    ['banana', 'market'], ['chilli', 'market'], ['potato', 'market'],
    ['बाज़ार', 'market'], ['बाजार', 'market'], ['बाजारभाव', 'market'], ['मंडी', 'market'],
    ['प्याज़', 'market'], ['कांदा', 'market'], ['अंगूर', 'market'], ['द्राक्ष', 'market'], ['टमाटर', 'market'], ['टोमॅटो', 'market'],
    ['गेहूँ', 'market'], ['गहू', 'market'], ['कपास', 'market'], ['कापूस', 'market'], ['सोयाबीन', 'market'],
    ['अनार', 'market'], ['डाळिंब', 'market'], ['तूर', 'market'], ['केला', 'market'], ['केळी', 'market'], ['मिर्च', 'market'], ['मिरची', 'market'], ['आलू', 'market'], ['बटाटा', 'market'],
    ['soil', 'soil'], ['मिट्टी', 'soil'], ['माती', 'soil'],
    ['profile', 'profile'], ['account', 'profile'], ['settings', 'profile'], ['प्रोफ़ाइल', 'profile'], ['प्रोफाइल', 'profile'],
  ];
  const nonCropMarketWords = ['market', 'price', 'mandi', 'बाज़ार', 'बाजार', 'बाजारभाव', 'मंडी'];

  const runSearchQuery = (rawText, spoken = false) => {
    const cleaned = String(rawText || '').trim();
    if (!cleaned) return;
    const value = cleaned.toLocaleLowerCase();
    const wordCount = value.split(/\s+/).length;
    const match = wordCount <= 3 ? routeWords.find(([word]) => value.includes(word)) : null;
    if (!match) {
      // Treat questions or multi-word queries as a direct Gemini AI question!
      window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', {
        detail: { question: cleaned, autoSubmit: true },
      }));
      search.value = '';
      return;
    }
    navigation.navigate(match[1]);
    if (match[1] === 'market' && !nonCropMarketWords.some((word) => value.includes(word))) {
      document.querySelector('#crop-search').value = cleaned;
      market.refresh();
    }
    if (spoken) {
      showToast(`${translate('voiceHeard')} ${cleaned}`);
    }
    search.value = '';
  };

  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !search.value.trim()) return;
    runSearchQuery(search.value, false);
  });

  voiceBtn?.addEventListener('click', () => {
    startVoiceCapture({
      button: voiceBtn,
      showToast,
      onInterim: (text) => { search.value = text; },
      onResult: (transcript) => runSearchQuery(transcript, true),
      onUnavailable: () => {
        window.dispatchEvent(new CustomEvent('bhumi:open-ai-chat', { detail: { question: search.value || '' } }));
      },
    });
  });

  document.querySelector('#market-voice-btn')?.addEventListener('click', (event) => {
    startVoiceCapture({
      button: event.currentTarget,
      showToast,
      onInterim: (text) => {
        const cropInput = document.querySelector('#crop-search');
        if (cropInput) cropInput.value = text;
      },
      onResult: (transcript) => {
        const cropInput = document.querySelector('#crop-search');
        if (cropInput) {
          cropInput.value = transcript;
          market.refresh();
          showToast(`${translate('voiceHeard')} ${transcript}`);
        }
      },
    });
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

function initLanguage(navigation, weather, market, cropHealth, soil, authModal) {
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
  authModal?.syncText?.();
  document.querySelector('#profile-language').textContent = languageLabel();
  picker.addEventListener('change', () => {
    const language = setLanguage(picker.value);
    try { localStorage.setItem('bhumiMitra.language', language); } catch { /* the interface still works without persistence */ }
    updateDashboardDate(language);
    setGuidanceLanguage(language);
    navigation.refresh();
    weather.updateLocation();
    renderForecast();
    market.refresh();
    cropHealth.refresh();
    soil.refresh();
    authModal?.syncText?.();
    document.querySelector('#profile-language').textContent = languageLabel(language);
  });
}

function initSplash3d() {
  const splash = document.querySelector('#splash-3d');
  if (!splash) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const dismiss = () => {
    splash.classList.add('is-leaving');
    window.setTimeout(() => splash.remove(), 580);
  };
  if (reduced) {
    splash.remove();
    return;
  }
  window.setTimeout(dismiss, 1450);
  splash.addEventListener('click', dismiss);
}

function initAiAssistant() {
  const backdrop = document.querySelector('#ai-chat-backdrop');
  const closeBtn = document.querySelector('#ai-chat-close');
  const form = document.querySelector('#ai-chat-form');
  const input = document.querySelector('#ai-chat-input');
  const micBtn = document.querySelector('#ai-chat-mic');
  const submitBtn = document.querySelector('#ai-chat-submit');
  const langPicker = document.querySelector('#guidance-lang-picker');
  const contextBadge = document.querySelector('#ai-chat-context-badge');
  const messagesBox = document.querySelector('#ai-chat-messages');
  if (!backdrop || !form || !input || !messagesBox) return;

  let activeContext = '';
  const chatHistory = [];

  if (langPicker) {
    langPicker.value = getGuidanceLanguage();
    langPicker.addEventListener('change', () => {
      setGuidanceLanguage(langPicker.value);
    });
  }

  const close = () => {
    stopSpeaking();
    backdrop.hidden = true;
  };

  const renderMessages = () => {
    if (!chatHistory.length) {
      messagesBox.innerHTML = `<div class="chat-bubble chat-bubble-ai"><p>${translate('aiWelcomeMsg')}</p></div>`;
      return;
    }
    messagesBox.innerHTML = chatHistory.map((msg, idx) => {
      if (msg.role === 'user') {
        const div = document.createElement('div');
        div.textContent = msg.text;
        return `<div class="chat-bubble chat-bubble-user"><p>${div.innerHTML}</p></div>`;
      }
      if (msg.error) {
        return `<div class="chat-bubble chat-bubble-warn"><strong>${msg.title}</strong><p>${msg.text}</p></div>`;
      }
      return `<div class="chat-bubble chat-bubble-ai"><p>${msg.text}</p>${msg.disclaimer ? `<small>${msg.disclaimer}</small>` : ''}<div class="ai-followup-bar"><button type="button" class="outline-button compact-button" data-chat-listen="${idx}">🔊 ${translate('listenAnswer')}</button><button type="button" class="outline-button compact-button" data-chat-stop>⏹ ${translate('stopVoiceBtn')}</button></div></div>`;
    }).join('');
    messagesBox.scrollTop = messagesBox.scrollHeight;
  };

  messagesBox.addEventListener('click', (event) => {
    const listenBtn = event.target.closest('[data-chat-listen]');
    if (listenBtn) {
      const idx = Number(listenBtn.dataset.chatListen);
      const msg = chatHistory[idx];
      if (!msg) return;
      explainAndSpeak({
        topic: 'Farming Advisory',
        summary: msg.text,
        fallbackText: msg.text,
        button: listenBtn,
        showToast,
      });
      return;
    }
    if (event.target.closest('[data-chat-stop]')) {
      stopSpeaking();
    }
  });

  const askQuestion = async (questionText) => {
    const question = String(questionText || input.value || '').trim();
    if (!question || submitBtn.disabled) return;
    const chosenLang = langPicker?.value || getGuidanceLanguage();

    const historySnapshot = chatHistory.filter((m) => !m.error).slice(-6).map((m) => ({ role: m.role, text: m.text }));
    chatHistory.push({ role: 'user', text: question });
    input.value = '';
    renderMessages();

    submitBtn.disabled = true;
    submitBtn.textContent = '…';
    const typingEl = document.createElement('div');
    typingEl.className = 'chat-bubble chat-bubble-ai chat-typing';
    typingEl.textContent = translate('analysisLoading');
    messagesBox.append(typingEl);
    messagesBox.scrollTop = messagesBox.scrollHeight;

    try {
      const district = document.querySelector('#profile-district')?.value.trim() || 'Nashik, Maharashtra';
      const data = await apiRequest('/api/assistant/ask', {
        method: 'POST',
        body: JSON.stringify({
          question,
          context: activeContext,
          history: historySnapshot,
          district,
          language: chosenLang,
        }),
      });
      typingEl.remove();
      chatHistory.push({
        role: 'ai',
        text: `${data.answer} ${data.actionTip}`.trim(),
        disclaimer: data.disclaimer || '',
      });
      renderMessages();
    } catch (err) {
      typingEl.remove();
      const notConfigured = err.data?.code === 'GEMINI_NOT_CONFIGURED';
      chatHistory.push({
        role: 'ai',
        error: true,
        title: translate(notConfigured ? 'aiUnavailableTitle' : 'aiBusyTitle'),
        text: notConfigured ? translate('aiUnavailableMsg') : err.message,
      });
      renderMessages();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = translate('sendBtn');
    }
  };

  const openChat = (detail = {}) => {
    activeContext = detail.context || '';
    if (langPicker) langPicker.value = getGuidanceLanguage();
    if (contextBadge) {
      if (detail.label) {
        contextBadge.textContent = `${translate('aiContextLabel')} ${detail.label}`;
        contextBadge.hidden = false;
      } else {
        contextBadge.hidden = true;
      }
    }
    renderMessages();
    input.value = detail.question || '';
    backdrop.hidden = false;
    input.focus();
    if (detail.autoSubmit && detail.question) {
      askQuestion(detail.question);
    }
  };

  window.addEventListener('bhumi:open-ai-chat', (event) => openChat(event.detail || {}));
  document.querySelector('#open-ai-chat-btn')?.addEventListener('click', () => openChat());
  document.querySelector('#ai-fab-btn')?.addEventListener('click', () => openChat());

  closeBtn?.addEventListener('click', close);
  backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    askQuestion(input.value);
  });
  micBtn?.addEventListener('click', () => {
    startVoiceCapture({
      button: micBtn,
      showToast,
      onInterim: (text) => { input.value = text; },
      onResult: (transcript) => {
        input.value = transcript;
        askQuestion(transcript);
      },
    });
  });
}

initSplash3d();
const navigation = initNavigation();
const weather = initWeather(showToast);
const market = initMarket(showToast);
const cropHealth = initCropHealth(showToast);
const soil = initSoil(showToast);
onAuthChange = () => {
  market.syncFromServer();
  cropHealth.syncFromServer();
  soil.syncFromServer();
};
const authModal = initAuthModal();
initProfile(authModal);
initHeader(showToast);
initAppUpdates(showToast);
initSearch(navigation, market);
initAiAssistant();
initLanguage(navigation, weather, market, cropHealth, soil, authModal);

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* optional offline cache */ });
}

export { showToast };
