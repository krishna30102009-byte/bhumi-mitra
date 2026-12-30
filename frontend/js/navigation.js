import { translate } from './language.js';

const routeLabels = {
  dashboard: 'overview', weather: 'weatherAnalysis', crop: 'cropHealthAnalysis',
  market: 'marketPricesTitle', soil: 'soilAnalysisTitle', profile: 'farmerProfile',
};

export function initNavigation() {
  const navigate = (route) => {
    if (!routeLabels[route]) return;
    document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active', view.dataset.view === route));
    document.querySelectorAll('.nav-item[data-route], .bottom-nav-item[data-route]').forEach((item) => {
      const isActive = item.dataset.route === route;
      item.classList.toggle('active', isActive);
      if (isActive) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    document.querySelector('#current-crumb').textContent = translate(routeLabels[route]);
    if (window.location.hash !== `#${route}`) history.replaceState(null, '', `#${route}`);
    document.querySelector('#sidebar')?.classList.remove('mobile-open');
    document.querySelector('.mobile-nav-scrim')?.remove();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  document.addEventListener('click', (event) => {
    const routeButton = event.target.closest('[data-route]');
    if (routeButton) navigate(routeButton.dataset.route);
  });

  const menuButton = document.querySelector('#mobile-menu');
  menuButton?.addEventListener('click', () => {
    const sidebar = document.querySelector('#sidebar');
    const isOpen = sidebar.classList.toggle('mobile-open');
    if (isOpen) {
      const scrim = document.createElement('button');
      scrim.className = 'mobile-nav-scrim';
      scrim.setAttribute('aria-label', 'Close navigation');
      scrim.addEventListener('click', () => {
        sidebar.classList.remove('mobile-open');
        scrim.remove();
      });
      document.body.append(scrim);
    } else document.querySelector('.mobile-nav-scrim')?.remove();
  });

  // Capacitor Android hardware back button handling (safe no-op on web browsers).
  const capacitorApp = window.Capacitor?.Plugins?.App;
  if (capacitorApp?.addListener) {
    capacitorApp.addListener('backButton', () => {
      const authModal = document.querySelector('#modal-backdrop');
      if (authModal && !authModal.hidden) {
        document.querySelector('#modal-close')?.click();
        return;
      }
      const enquiryModal = document.querySelector('.enquiry-backdrop:not([hidden])');
      if (enquiryModal) {
        enquiryModal.hidden = true;
        return;
      }
      const sidebar = document.querySelector('#sidebar');
      if (sidebar?.classList.contains('mobile-open')) {
        sidebar.classList.remove('mobile-open');
        document.querySelector('.mobile-nav-scrim')?.remove();
        return;
      }
      const current = document.querySelector('.view.active')?.dataset.view || 'dashboard';
      if (current !== 'dashboard') {
        navigate('dashboard');
        return;
      }
      capacitorApp.exitApp?.();
    });
  }

  const initialRoute = window.location.hash.slice(1);
  navigate(routeLabels[initialRoute] ? initialRoute : 'dashboard');
  return {
    navigate,
    refresh: () => {
      const route = document.querySelector('.view.active')?.dataset.view || 'dashboard';
      document.querySelector('#current-crumb').textContent = translate(routeLabels[route] || 'overview');
    },
  };
}
