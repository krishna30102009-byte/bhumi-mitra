import { apiUrl } from './api.js';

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
  if (Notification.permission === 'granted') {
    subscribeWebPush().catch(() => { /* optional */ });
    return true;
  }
  if (Notification.permission === 'denied') return false;
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      subscribeWebPush().catch(() => { /* optional */ });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export async function subscribeWebPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const keyRes = await fetch(apiUrl('/api/notifications/vapid-public-key'));
    if (!keyRes.ok) return false;
    const { publicKey } = await keyRes.json();
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }
  const district = document.querySelector('#weather-location')?.value || 'Nashik, Maharashtra';
  const token = (() => { try { return localStorage.getItem('bhumiMitra.authToken.v1') || ''; } catch { return ''; } })();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  await fetch(apiUrl('/api/notifications/subscribe'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ subscription: sub.toJSON(), district }),
  });
  return true;
}

export async function loadInitialLiveAlert() {
  const district = document.querySelector('#weather-location')?.value || 'Nashik, Maharashtra';
  try {
    const res = await fetch(apiUrl(`/api/notifications/live?district=${encodeURIComponent(district)}`));
    if (!res.ok) return;
    const data = await res.json();
    if (data?.payload) {
      pushLiveAlert({
        id: `server-live-${district}`,
        kind: 'weather',
        icon: '🌱',
        title: data.payload.title,
        body: data.payload.body,
        notifyMobile: false,
      });
    }
  } catch { /* offline */ }
}

export async function triggerServerLiveNotification() {
  const district = document.querySelector('#weather-location')?.value || 'Nashik, Maharashtra';
  await subscribeWebPush().catch(() => false);
  const res = await fetch(apiUrl('/api/notifications/send-live'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ district }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.payload) {
    pushLiveAlert({
      id: `live-push-${Date.now()}`,
      kind: 'weather',
      icon: '🌱',
      title: data.payload.title,
      body: data.payload.body,
      notifyMobile: data.pushed === 0,
    });
  }
  return data;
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
          icon: './assets/bhumi-mitra-icon.jpg',
          badge: './assets/bhumi-mitra-icon.jpg',
          tag,
        });
        if (tag) markSent(tag);
        return true;
      }
    }
    new Notification(title, { body, icon: './assets/bhumi-mitra-icon.jpg', tag });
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
