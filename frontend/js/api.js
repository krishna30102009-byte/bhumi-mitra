const AUTH_TOKEN_KEY = 'bhumiMitra.authToken.v1';
const API_BASE_KEY = 'bhumiMitra.apiBaseUrl.v1';
const DEFAULT_CAPACITOR_API = 'http://10.46.125.113:3000';

export function isNativeCapacitor() {
  return Boolean(window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'capacitor:');
}

export function getApiBaseUrl() {
  if (!isNativeCapacitor()) return '';
  try {
    const saved = localStorage.getItem(API_BASE_KEY);
    if (saved && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch { /* ignore */ }
  return DEFAULT_CAPACITOR_API;
}

export function setApiBaseUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  try {
    if (clean) localStorage.setItem(API_BASE_KEY, clean);
    else localStorage.removeItem(API_BASE_KEY);
  } catch { /* ignore */ }
  return getApiBaseUrl();
}

export function apiUrl(path) {
  if (!path.startsWith('/')) return path;
  const base = getApiBaseUrl();
  return base ? `${base}${path}` : path;
}

export function getAuthToken() {
  try { return localStorage.getItem(AUTH_TOKEN_KEY) || ''; } catch { return ''; }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch { /* ignore */ }
}

export async function apiRequest(url, options = {}) {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(apiUrl(url), { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error('Backend server is not reachable. Check server URL or make sure the server is running.');
    err.status = response.status || 503;
    throw err;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Server request failed.');
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}
