import { demoForecast } from './data.js';
import { translate } from './language.js';

const dayKeys = ['dayToday', 'dayTue', 'dayWed', 'dayThu', 'dayFri', 'daySat', 'daySun'];
const locationKeys = {
  'Nashik, Maharashtra': 'locationNashik',
  'Pune, Maharashtra': 'locationPune',
  'Nagpur, Maharashtra': 'locationNagpur',
  'Kolhapur, Maharashtra': 'locationKolhapur',
};

export function renderForecast() {
  const compact = document.querySelector('#dashboard-forecast');
  const full = document.querySelector('#weather-forecast');
  const items = demoForecast.map((item, index) => {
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
    const value = selector.value;
    const shown = translate(locationKeys[value] || 'locationNashik');
    document.querySelector('#location-label').textContent = shown;
    document.querySelector('#weather-city-line').textContent = shown;
    document.querySelector('#forecast-city-label').textContent = shown.split(',')[0];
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
      () => {
        button.disabled = false;
        showToast(translate('locationDetected'));
      },
      () => {
        button.disabled = false;
        showToast(translate('locationUnavailable'), 'error');
      },
      { timeout: 8000, maximumAge: 300000 },
    );
  });
  renderForecast();
  return { updateLocation };
}
