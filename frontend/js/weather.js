import { districtWeather } from './data.js';
import { translate } from './language.js';

const dayKeys = ['dayToday', 'dayTue', 'dayWed', 'dayThu', 'dayFri', 'daySat', 'daySun'];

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
  return { key, data: districtWeather[key] || districtWeather['Nashik, Maharashtra'] };
}

export function renderForecast() {
  const { data } = getActiveDistrict();
  const compact = document.querySelector('#dashboard-forecast');
  const full = document.querySelector('#weather-forecast');
  const items = data.forecast.map((item, index) => {
    const day = translate(dayKeys[index]);
    const iconClass = item.kind === 'rain' ? 'rain' : item.kind === 'cloud' ? 'cloud' : '';
    return `<div class="forecast-day ${index === 0 ? 'today' : ''}"><span class="day-label">${day}</span><span class="day-icon ${iconClass}">${item.icon}</span><span class="day-high">${item.high}°</span><span class="day-low">${item.low}°</span></div>`;
  }).join('');
  if (compact) compact.innerHTML = items;
  if (full) full.innerHTML = items;
}

export function initWeather(showToast) {
  const selector = document.querySelector('#weather-location');

  const updateLocation = () => {
    const { data } = getActiveDistrict();
    const shown = translate(data.locationKey);
    const shortCity = shown.split(',')[0];

    const setText = (id, text) => {
      const el = document.querySelector(id);
      if (el) el.textContent = text;
    };

    // Location labels
    setText('#location-label', shown);
    setText('#weather-city-line', shown);
    setText('#forecast-city-label', shortCity);

    // Dashboard hero & KPIs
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

    // Weather view current card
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

    // Weather alert + Dashboard alert strip
    setText('#w-alert-title', translate(data.alertTitleKey));
    setText('#w-alert-sub', translate(data.alertSubKey));
    setText('#dash-alert-sub', translate(data.alertSubKey));

    renderForecast();
  };

  selector.addEventListener('change', updateLocation);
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
        updateLocation();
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
