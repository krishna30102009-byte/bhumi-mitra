import { districtWeather } from './data.js';
import { translate } from './language.js';
import { pushLiveAlert } from './notifications.js';
import { apiUrl } from './api.js';

const dayKeys = ['dayToday', 'dayTue', 'dayWed', 'dayThu', 'dayFri', 'daySat', 'daySun'];
const liveWeatherByDistrict = { ...districtWeather };

function findNearestDistrict(lat, lon) {
  let best = 'Nashik, Maharashtra';
  let minDist = Infinity;
  Object.entries(districtWeather).forEach(([name, info]) => {
    const dLat = info.coords.lat - lat;
    const dLon = info.coords.lon - lon;
    const dist = dLat * dLat + dLon * dLon;
    if (dist < minDist) {
      minDist = dist;
      best = name;
    }
  });
  return best;
}

function getActiveDistrict() {
  const selector = document.querySelector('#weather-location');
  const key = selector?.value || 'Nashik, Maharashtra';
  return { key, data: liveWeatherByDistrict[key] || districtWeather['Nashik, Maharashtra'] };
}

export function renderForecast() {
  const { data } = getActiveDistrict();
  const compact = document.querySelector('#dashboard-forecast');
  const full = document.querySelector('#weather-forecast');
  const items = data.forecast.map((item, index) => {
    const day = item.day && index > 0 ? item.day : translate(dayKeys[index]);
    const iconClass = item.kind === 'rain' ? 'rain' : item.kind === 'cloud' ? 'cloud' : '';
    return `<div class="forecast-day ${index === 0 ? 'today' : ''}"><span class="day-label">${day}</span><span class="day-icon ${iconClass}">${item.icon}</span><span class="day-high">${item.high}°</span><span class="day-low">${item.low}°</span></div>`;
  }).join('');
  if (compact) compact.innerHTML = items;
  if (full) full.innerHTML = items;
}

export function initWeather(showToast) {
  const selector = document.querySelector('#weather-location');

  const applyWeatherUI = (data, source = 'demo', fetchedAt = '', coords = null) => {
    const shown = translate(data.locationKey);
    const shortCity = shown.split(',')[0];

    const setText = (id, text) => {
      const el = document.querySelector(id);
      if (el) el.textContent = text;
    };

    setText('#location-label', shown);
    setText('#weather-city-line', shown);
    setText('#forecast-city-label', shortCity);

    const heroIcon = document.querySelector('.weather-now-icon');
    const heroTemp = document.querySelector('.weather-temp');
    const heroPlace = document.querySelector('.weather-place');
    const heroCond = document.querySelector('.weather-condition');
    const heroMeta = document.querySelector('.weather-meta');
    if (heroIcon) heroIcon.textContent = data.icon;
    if (heroTemp) heroTemp.innerHTML = `${data.temp}<span>°</span>`;
    if (heroCond) heroCond.textContent = translate(data.conditionKey);
    if (heroPlace) heroPlace.innerHTML = `${shortCity} · <span>${translate('today')}</span>`;
    if (heroMeta) heroMeta.innerHTML = `<span>↗ ${data.windSpeed} km/h</span><span>◌ ${data.humidity}%</span>`;

    setText('#dash-temp-val', `${data.temp}`);
    setText('#dash-temp-diff', data.diff);
    setText('#dash-humidity-val', `${data.humidity}`);
    setText('#dash-rain-val', `${data.rainChance}`);
    setText('#dash-wind-val', `${data.windSpeed}`);

    const largeIcon = document.querySelector('.large-weather-icon');
    const curTemp = document.querySelector('.current-temp');
    const curDesc = document.querySelector('.current-desc strong');
    if (largeIcon) largeIcon.textContent = data.icon;
    if (curTemp) curTemp.innerHTML = `${data.temp}<span>°</span>`;
    if (curDesc) curDesc.textContent = translate(data.conditionKey);
    setText('#w-humidity', `${data.humidity}%`);
    setText('#w-rainfall', data.rainfall);
    setText('#w-wind', `${data.windSpeed} km/h ${data.windDir}`);
    setText('#w-uv', data.uv);
    setText('#w-best-window', data.bestWindow);
    setText('#w-rain-risk', translate(data.rainRiskKey));

    setText('#w-alert-title', translate(data.alertTitleKey));
    setText('#w-alert-sub', translate(data.alertSubKey));
    setText('#dash-alert-sub', translate(data.alertSubKey));

    const tagText = source === 'open-meteo-live' ? 'LIVE OPEN-METEO' : translate('demoData');
    document.querySelectorAll('#view-dashboard .hero-kicker .demo-tag, #view-weather .current-weather-card .demo-tag').forEach((tag) => {
      tag.textContent = tagText;
    });
    const metaEl = document.querySelector('#weather-live-meta');
    if (metaEl && source === 'open-meteo-live' && fetchedAt) {
      const timeStr = new Date(fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const coordStr = coords ? ` (${coords.lat}, ${coords.lon})` : '';
      metaEl.textContent = `Open-Meteo live${coordStr} · ${timeStr}`;
    }

    renderForecast();
  };

  const updateLocation = async (coords = null, forceRefresh = false) => {
    const { key, data } = getActiveDistrict();
    applyWeatherUI(data, 'demo');
    try {
      const params = new URLSearchParams({ district: key });
      if (coords) {
        params.set('lat', String(coords.latitude));
        params.set('lon', String(coords.longitude));
      }
      if (forceRefresh) params.set('refresh', '1');
      const res = await fetch(apiUrl(`/api/weather?${params.toString()}`));
      if (!res.ok) return;
      const payload = await res.json();
      if (payload?.weather) {
        liveWeatherByDistrict[key] = payload.weather;
        applyWeatherUI(payload.weather, payload.source, payload.fetchedAt, payload.coords);
        const w = payload.weather;
        const city = translate(w.locationKey).split(',')[0];
        if (w.rainChance >= 40) {
          pushLiveAlert({
            id: `weather-rain-${key}`,
            kind: 'weather',
            icon: '☂',
            title: `${city}: ${translate(w.alertTitleKey)}`,
            body: `${w.rainChance}% rain chance · ${w.temp}°C`,
            notifyMobile: true,
          });
        } else {
          pushLiveAlert({
            id: `weather-info-${key}`,
            kind: 'weather',
            icon: w.icon || '☀',
            title: `${city}: ${w.temp}°C · ${translate(w.conditionKey)}`,
            body: `${translate('humidity')}: ${w.humidity}% · ${translate('windSpeed')}: ${w.windSpeed} km/h`,
            notifyMobile: false,
          });
        }
      }
    } catch { /* keep fallback */ }
  };

  selector.addEventListener('change', () => updateLocation());
  document.querySelector('#weather-refresh-btn')?.addEventListener('click', async () => {
    const btn = document.querySelector('#weather-refresh-btn');
    if (btn) btn.disabled = true;
    await updateLocation(null, true);
    if (btn) btn.disabled = false;
    showToast(translate('liveRefreshed'));
  });
  document.querySelector('#geo-button').addEventListener('click', () => {
    const button = document.querySelector('#geo-button');
    if (!navigator.geolocation) {
      showToast(translate('locationUnavailable'), 'error');
      return;
    }
    button.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        button.disabled = false;
        const nearest = findNearestDistrict(position.coords.latitude, position.coords.longitude);
        selector.value = nearest;
        updateLocation(position.coords);
        showToast(`${translate('locationDetected')} (${translate(districtWeather[nearest].locationKey)})`);
      },
      () => {
        button.disabled = false;
        showToast(translate('locationUnavailable'), 'error');
      },
      { timeout: 8000, maximumAge: 300000 },
    );
  });

  updateLocation();
  return { updateLocation };
}
