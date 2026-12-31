const SENT_ALERTS_KEY = 'bhumiMitra.sentAlerts.v1';
const liveAlerts = [];

function isNotificationsEnabled() {
  try {
    const profile = JSON.parse(localStorage.getItem('bhumiMitra.demoProfile.v1') || '{}');
    return profile.notificationsOn !== false;
  } catch {
    return true;
  }
}

function getSentSet() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SENT_ALERTS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markSent(tag) {
  try {
    const set = getSentSet();
    set.add(tag);
    sessionStorage.setItem(SENT_ALERTS_KEY, JSON.stringify([...set].slice(-20)));
  } catch { /* ignore */ }
}

export async function requestMobileAlertPermission() {
  const capLocal = window.Capacitor?.Plugins?.LocalNotifications;
  if (capLocal?.requestPermissions) {
    try {
      const res = await capLocal.requestPermissions();
      return res?.display === 'granted';
    } catch {
      return false;
    }
  }
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  } catch {
    return false;
  }
}

export async function sendMobileNotification({ title, body, tag = 'bhumi-mitra-alert', force = false }) {
  if (!isNotificationsEnabled()) return false;
  if (!force && tag && getSentSet().has(tag)) return false;

  const capLocal = window.Capacitor?.Plugins?.LocalNotifications;
  if (capLocal?.schedule) {
    try {
      const perm = await capLocal.checkPermissions?.();
      if (perm?.display === 'granted' || (await requestMobileAlertPermission())) {
        await capLocal.schedule({
          notifications: [{
            id: Math.floor(Date.now() % 2147483000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 250) },
          }],
        });
        if (tag) markSent(tag);
        return true;
      }
    } catch { /* fallback to web Notification */ }
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready.catch(() => null);
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: './assets/icon.svg',
          badge: './assets/icon.svg',
          tag,
        });
        if (tag) markSent(tag);
        return true;
      }
    }
    new Notification(title, { body, icon: './assets/icon.svg', tag });
    if (tag) markSent(tag);
    return true;
  } catch {
    return false;
  }
}

export function renderNotificationPanel() {
  const list = document.querySelector('#notification-list');
  const dot = document.querySelector('#notification-button i');
  if (!list) return;

  if (!liveAlerts.length) {
    list.innerHTML = `<div class="notification-item"><span class="notice-icon weather-icon">✦</span><div><strong>Bhumi Mitra</strong><small>Live weather and mandi alerts will appear here.</small><time>Just now</time></div></div>`;
    if (dot) dot.hidden = true;
    return;
  }

  list.innerHTML = liveAlerts.slice(0, 5).map((item) => `
    <div class="notification-item">
      <span class="notice-icon ${item.kind === 'market' ? 'market-icon' : 'weather-icon'}">${item.icon || '✦'}</span>
      <div>
        <strong>${item.title}</strong>
        <small>${item.body}</small>
        <time>${item.time}</time>
      </div>
    </div>
  `).join('');

  if (dot) dot.hidden = false;
}

export function pushLiveAlert({ id, kind = 'weather', icon = '☂', title, body, notifyMobile = false }) {
  if (!title || !body) return;
  const existingIdx = liveAlerts.findIndex((a) => a.id === id);
  const entry = {
    id,
    kind,
    icon,
    title,
    body,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  if (existingIdx >= 0) liveAlerts.splice(existingIdx, 1, entry);
  else liveAlerts.unshift(entry);

  renderNotificationPanel();

  if (notifyMobile) {
    sendMobileNotification({ title, body, tag: id });
  }
}
