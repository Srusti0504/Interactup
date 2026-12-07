import * as xb from 'xrblocks';
import { LayoutShell } from './components/Layout';
import {
  checkIsAdmin,
  ensureUserProfile,
  fetchActiveCircles,
  fetchAnnouncements,
  fetchEvents,
  fetchStartupIdeas,
  fetchUserCertificates,
  fetchUserPracticeSessions,
  observeAuth,
  testConnection,
} from './lib/firebase';
import { store, type AppState } from './state/store';
import { renderAdminView } from './views/AdminView';
import { renderBuilderImpactView } from './views/BuilderImpactView';
import { renderCityView } from './views/CityView';
import { renderCommunityView } from './views/CommunityView';
import { renderConfidenceLabView } from './views/ConfidenceLabView';
import { renderDashboardView } from './views/DashboardView';
import { renderWrappedPortfolioView } from './views/WrappedPortfolioView';
import { ConfidenceCityScene } from './xr/ConfidenceCityScene';

function bootstrapUI() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  const layout = new LayoutShell(rootEl);

  let prevKey = '';
  const renderView = (state: AppState) => {
    const key = [
      state.activeView,
      state.focusedDistrict ?? '',
      state.firebaseUser?.uid ?? 'guest',
      state.isAdmin ? '1' : '0',
      state.profile.sparkXp,
      state.profile.sparkLevel,
      state.profile.streakWeeks,
      state.profile.comebackShieldsLeft,
      state.profile.displayName,
      state.profile.city,
      state.practiceHistory.length,
      state.joinedCircleIds.length,
      state.registeredEventIds.length,
      state.startupIdeas.length,
      state.events.length,
      state.weeklyMissions.filter((m) => m.completed).length,
    ].join('|');

    if (key === prevKey) return;
    prevKey = key;

    const outlet = layout.mainOutlet;
    switch (state.activeView) {
      case 'city':
        renderCityView(outlet, state);
        break;
      case 'dashboard':
        renderDashboardView(outlet, state);
        break;
      case 'lab':
        renderConfidenceLabView(outlet, state);
        break;
      case 'community':
        renderCommunityView(outlet, state);
        break;
      case 'builder':
        renderBuilderImpactView(outlet, state);
        break;
      case 'wrapped':
        renderWrappedPortfolioView(outlet, state);
        break;
      case 'admin':
        renderAdminView(outlet, state);
        break;
    }
  };

  store.subscribe(renderView);
}

async function bootstrapFirebase() {
  await testConnection();

  // Load public community directories cleanly (falls back to rich seed data if empty)
  Promise.allSettled([
    fetchActiveCircles(),
    fetchEvents(),
    fetchStartupIdeas(),
    fetchAnnouncements(),
  ]).then(([circlesRes, eventsRes, ideasRes, annRes]) => {
    if (circlesRes.status === 'fulfilled' && circlesRes.value.length > 0) {
      store.setCircles(circlesRes.value);
    }
    if (eventsRes.status === 'fulfilled' && eventsRes.value.length > 0) {
      store.setEvents(eventsRes.value);
    }
    if (ideasRes.status === 'fulfilled' && ideasRes.value.length > 0) {
      store.setStartupIdeas(ideasRes.value);
    }
    if (annRes.status === 'fulfilled' && annRes.value.length > 0) {
      store.setAnnouncements(annRes.value);
    }
  });

  observeAuth(async (user) => {
    if (!user) {
      store.setAuthState(null, false);
      return;
    }
    try {
      const current = store.getState().profile;
      const [isAdmin, profile, sessions, certs] = await Promise.all([
        checkIsAdmin(user),
        ensureUserProfile(user, { city: current.city, college: current.college }),
        fetchUserPracticeSessions(user.uid).catch(() => []),
        fetchUserCertificates(user.uid).catch(() => []),
      ]);
      store.setAuthState(user, isAdmin, profile);
      if (sessions.length > 0) store.setPracticeHistory(sessions);
      if (certs.length > 0) store.setCertificates(certs);
    } catch {
      store.setAuthState(user, false);
    }
  });
}

function bootstrapXR() {
  const options = new xb.Options();
  options.setAppTitle('InteractUp: The Confidence City');
  options.setAppDescription('Turn stage fear into stage presence in an interactive 3D campus.');
  options.reticles.enabled = true;
  xb.add(new ConfidenceCityScene());
  void xb.init(options);
}

document.addEventListener('DOMContentLoaded', () => {
  bootstrapUI();
  void bootstrapFirebase();
  bootstrapXR();
});
