import { districtWeather } from './data.js';
import { translate } from './language.js';
import { pushLiveAlert } from './notifications.js';
import { apiUrl } from './api.js';

const dayKeys = ['dayToday', 'dayTue', 'dayWed', 'dayThu', 'dayFri', 'daySat', 'daySun'];
const liveWeatherByKey = {};
let activeCoords = null;
let activeLabel = 'Nashik, Maharashtra';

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

function getActiveWeatherData() {
  return liveWeatherByKey[activeLabel] || districtWeather[activeLabel] || districtWeather['Nashik, Maharashtra'];
}

export function renderForecast() {
  const data = getActiveWeatherData();
  const compact = document.querySelector('#dashboard-forecast');
  const full = document.querySelector('#weather-forecast');
  const items = (data.forecast || []).map((item, index) => {
    const day = index === 0 ? translate('dayToday') : (item.short || translate(dayKeys[index]));
    const iconClass = item.kind === 'rain' ? 'rain' : item.kind === 'cloud' ? 'cloud' : '';
    const rainMeta = item.rain !== undefined ? `<small class="day-rain">☂ ${item.rain}%</small>` : '';
    return `<div class="forecast-day ${index === 0 ? 'today' : ''}"><span class="day-label">${day}</span><span class="day-icon ${iconClass}">${item.icon}</span><span class="day-high">${item.high}°</span><span class="day-low">${item.low}°</span>${rainMeta}</div>`;
  }).join('');
  if (compact) compact.innerHTML = items;
  if (full) full.innerHTML = items;
}

function renderHourly(hourly = []) {
  const strip = document.querySelector('#weather-hourly');
  if (!strip) return;
  if (!hourly.length) {
    strip.innerHTML = '<small class="history-empty">Hourly forecast loads from Open-Meteo.</small>';
    return;
  }
  strip.innerHTML = hourly.map((h, i) => `
    <div class="hourly-card ${i === 0 ? 'now' : ''}">
      <span class="h-time">${i === 0 ? translate('dayToday') : h.label}</span>
      <span class="h-icon">${h.icon}</span>
      <strong class="h-temp">${h.temp}°</strong>
      <small class="h-rain">☂ ${h.rain}%</small>
      <small class="h-wind">${h.windSpeed} km/h</small>
    </div>
  `).join('');
}

export function initWeather(showToast) {
  const selector = document.querySelector('#weather-location');
  const citySearch = document.querySelector('#weather-city-search');
  const resultsBox = document.querySelector('#weather-search-results');

  const applyWeatherUI = (data, source = 'loading', fetchedAt = '', coords = null, displayLabel = activeLabel) => {
    const shown = data.locationKey ? translate(data.locationKey) : displayLabel;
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
    if (heroCond) heroCond.textContent = translate(data.conditionKey || 'partlyCloudy');
    if (heroPlace) heroPlace.innerHTML = `${shortCity} · <span>${translate('today')}</span>`;
    if (heroMeta) heroMeta.innerHTML = `<span>↗ ${data.windSpeed} km/h</span><span>◌ ${data.humidity}%</span>`;

    setText('#dash-temp-val', `${data.temp}`);
    setText('#dash-temp-diff', data.diff || '0°');
    setText('#dash-humidity-val', `${data.humidity}`);
    setText('#dash-rain-val', `${data.rainChance}`);
    setText('#dash-wind-val', `${data.windSpeed}`);

    const largeIcon = document.querySelector('.large-weather-icon');
    const curTemp = document.querySelector('.current-temp');
    const curDesc = document.querySelector('.current-desc strong');
    if (largeIcon) largeIcon.textContent = data.icon;
    if (curTemp) curTemp.innerHTML = `${data.temp}<span>°</span>`;
    if (curDesc) curDesc.textContent = translate(data.conditionKey || 'partlyCloudy');
    setText('#weather-feels-like', data.feelsLike !== undefined ? `${translate('feelsLike')} ${data.feelsLike}°C` : '');
    setText('#w-humidity', `${data.humidity}%`);
    setText('#w-rainfall', data.rainfall);
    setText('#w-wind', `${data.windSpeed} km/h ${data.windDir}`);
    setText('#w-uv', data.uv);
    setText('#w-best-window', data.bestWindow);
    setText('#w-rain-risk', translate(data.rainRiskKey));

    const extraEl = document.querySelector('#weather-extra-meta');
    if (extraEl && source === 'open-meteo-live') {
      const parts = [];
      if (data.windGusts !== undefined) parts.push(`Gusts ${data.windGusts} km/h`);
      if (data.cloudCover !== undefined) parts.push(`Clouds ${data.cloudCover}%`);
      if (data.pressure) parts.push(`${data.pressure} hPa`);
      if (data.sunrise && data.sunset) parts.push(`☀ ${data.sunrise} / ☾ ${data.sunset}`);
      extraEl.textContent = parts.join(' · ');
    }

    setText('#w-alert-title', translate(data.alertTitleKey));
    setText('#w-alert-sub', translate(data.alertSubKey));
    setText('#dash-alert-sub', translate(data.alertSubKey));

    const tagText = source === 'open-meteo-live'
      ? 'LIVE OPEN-METEO'
      : source === 'error'
        ? translate('weatherOffline')
        : 'LIVE…';
    document.querySelectorAll('#view-dashboard .hero-kicker .demo-tag, #view-weather .current-weather-card .demo-tag').forEach((tag) => {
      tag.textContent = tagText;
    });

    const metaEl = document.querySelector('#weather-live-meta');
    if (metaEl) {
      if (source === 'open-meteo-live' && fetchedAt) {
        const timeStr = new Date(fetchedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const coordStr = coords ? ` (${coords.lat}, ${coords.lon})` : '';
        metaEl.textContent = `Open-Meteo live${coordStr} · ${timeStr}`;
      } else if (source === 'error') {
        metaEl.textContent = translate('weatherOffline');
      }
    }

    renderForecast();
    renderHourly(data.hourly || []);
  };

  const fetchWeather = async ({ label = selector.value, coords = null, forceRefresh = false } = {}) => {
    activeLabel = label;
    activeCoords = coords;
    const params = new URLSearchParams({ district: label });
    if (coords) {
      params.set('lat', String(coords.lat ?? coords.latitude));
      params.set('lon', String(coords.lon ?? coords.longitude));
    }
    if (forceRefresh) params.set('refresh', '1');

    try {
      const res = await fetch(apiUrl(`/api/weather?${params.toString()}`));
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.weather) {
        throw new Error(payload?.error || translate('weatherOffline'));
      }
      liveWeatherByKey[label] = payload.weather;
      applyWeatherUI(payload.weather, payload.source, payload.fetchedAt, payload.coords, label);

      const w = payload.weather;
      const city = (w.locationKey ? translate(w.locationKey) : label).split(',')[0];
      if (w.rainChance >= 40) {
        pushLiveAlert({
          id: `weather-rain-${label}`,
          kind: 'weather',
          icon: '☂',
          title: `${city}: ${translate(w.alertTitleKey)}`,
          body: `${w.rainChance}% rain chance · ${w.temp}°C · Wind ${w.windSpeed} km/h`,
          notifyMobile: true,
        });
      } else {
        pushLiveAlert({
          id: `weather-info-${label}`,
          kind: 'weather',
          icon: w.icon || '☀',
          title: `${city}: ${w.temp}°C · ${translate(w.conditionKey || 'partlyCloudy')}`,
          body: `${translate('humidity')}: ${w.humidity}% · ${translate('windSpeed')}: ${w.windSpeed} km/h`,
          notifyMobile: false,
        });
      }
    } catch (err) {
      const fallback = getActiveWeatherData();
      applyWeatherUI(fallback, 'error', '', coords, label);
      showToast(err.message || translate('weatherOffline'), 'error');
    }
  };

  selector.addEventListener('change', () => fetchWeather({ label: selector.value }));

  document.querySelector('#weather-refresh-btn')?.addEventListener('click', async () => {
    const btn = document.querySelector('#weather-refresh-btn');
    if (btn) btn.disabled = true;
    await fetchWeather({ label: activeLabel, coords: activeCoords, forceRefresh: true });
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
        fetchWeather({
          label: nearest,
          coords: { lat: position.coords.latitude, lon: position.coords.longitude },
          forceRefresh: true,
        });
        showToast(`${translate('locationDetected')} (${translate(districtWeather[nearest].locationKey)})`);
      },
      () => {
        button.disabled = false;
        showToast(translate('locationUnavailable'), 'error');
      },
      { timeout: 8000, maximumAge: 300000 },
    );
  });

  // Open-Meteo Geocoding search for any village / town / district in India
  let geoTimer = null;
  citySearch?.addEventListener('input', () => {
    const q = citySearch.value.trim();
    window.clearTimeout(geoTimer);
    if (q.length < 2) {
      if (resultsBox) resultsBox.hidden = true;
      return;
    }
    geoTimer = window.setTimeout(async () => {
      try {
        const res = await fetch(apiUrl(`/api/weather/search?q=${encodeURIComponent(q)}`));
        const data = await res.json();
        const items = data.results || [];
        if (!resultsBox) return;
        if (!items.length) {
          resultsBox.innerHTML = `<div class="geo-empty">No matching place found.</div>`;
          resultsBox.hidden = false;
          return;
        }
        resultsBox.innerHTML = items.map((item) => `
          <button type="button" class="geo-result-btn" data-lat="${item.lat}" data-lon="${item.lon}" data-label="${item.label}">
            <strong>${item.name}</strong>
            <small>${[item.admin2, item.admin1].filter(Boolean).join(', ') || item.country}</small>
          </button>
        `).join('');
        resultsBox.hidden = false;
      } catch {
        if (resultsBox) resultsBox.hidden = true;
      }
    }, 320);
  });

  resultsBox?.addEventListener('click', (event) => {
    const btn = event.target.closest('.geo-result-btn');
    if (!btn) return;
    const label = btn.dataset.label;
    const lat = Number(btn.dataset.lat);
    const lon = Number(btn.dataset.lon);
    resultsBox.hidden = true;
    if (citySearch) citySearch.value = label;
    fetchWeather({ label, coords: { lat, lon }, forceRefresh: true });
  });

  document.addEventListener('click', (event) => {
    if (resultsBox && !resultsBox.contains(event.target) && event.target !== citySearch) {
      resultsBox.hidden = true;
    }
  });

  fetchWeather({ label: selector.value });
  return {
    updateLocation: () => fetchWeather({ label: activeLabel, coords: activeCoords }),
  };
}
