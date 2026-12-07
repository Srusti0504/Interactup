import type { User } from 'firebase/auth';
import {
  BADGE_CATALOG,
  DEFAULT_WEEKLY_MISSIONS,
  SAMPLE_ANNOUNCEMENTS,
  SAMPLE_CERTIFICATES,
  SAMPLE_CIRCLES,
  SAMPLE_EVENTS,
  SAMPLE_STARTUP_IDEAS,
} from '../data/seed';
import type {
  AnnouncementItem,
  CertificateItem,
  CircleItem,
  DistrictId,
  LiveEventItem,
  PracticeSessionRecord,
  StartupIdeaItem,
  ToastMessage,
  UserProfile,
  ViewId,
  WeeklyMissionItem,
} from '../types';

export interface AppState {
  activeView: ViewId;
  focusedDistrict: DistrictId | null;
  authReady: boolean;
  firebaseUser: User | null;
  isAdmin: boolean;
  profile: UserProfile;
  practiceHistory: PracticeSessionRecord[];
  weeklyMissions: WeeklyMissionItem[];
  circles: CircleItem[];
  joinedCircleIds: string[];
  events: LiveEventItem[];
  registeredEventIds: string[];
  startupIdeas: StartupIdeaItem[];
  certificates: CertificateItem[];
  announcements: AnnouncementItem[];
  toasts: ToastMessage[];
}

const STORAGE_KEY = 'interactup_confidence_city_v1';

interface PersistedGuestSlice {
  profile: UserProfile;
  practiceHistory: PracticeSessionRecord[];
  weeklyMissions: WeeklyMissionItem[];
  joinedCircleIds: string[];
  registeredEventIds: string[];
}

function loadGuestSlice(): Partial<PersistedGuestSlice> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedGuestSlice>;
  } catch {
    return {};
  }
}

function saveGuestSlice(state: AppState) {
  try {
    const payload: PersistedGuestSlice = {
      profile: state.profile,
      practiceHistory: state.practiceHistory.slice(0, 12),
      weeklyMissions: state.weeklyMissions,
      joinedCircleIds: state.joinedCircleIds,
      registeredEventIds: state.registeredEventIds,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

const guest = loadGuestSlice();

const DEFAULT_PROFILE: UserProfile = guest.profile ?? {
  uid: 'guest-spark',
  displayName: 'Curious Spark',
  city: 'Bengaluru',
  college: 'Your Campus Chapter',
  role: 'student',
  sparkLevel: 1,
  sparkXp: 40,
  streakWeeks: 1,
  comebackShieldsLeft: 1,
  growthWord: 'Emerging',
  badges: [],
};

type Listener = (state: AppState) => void;

class Store {
  private state: AppState = {
    activeView: 'city',
    focusedDistrict: null,
    authReady: false,
    firebaseUser: null,
    isAdmin: false,
    profile: DEFAULT_PROFILE,
    practiceHistory: guest.practiceHistory ?? [],
    weeklyMissions: guest.weeklyMissions ?? DEFAULT_WEEKLY_MISSIONS.map((m) => ({ ...m })),
    circles: [...SAMPLE_CIRCLES],
    joinedCircleIds: guest.joinedCircleIds ?? [],
    events: [...SAMPLE_EVENTS],
    registeredEventIds: guest.registeredEventIds ?? [],
    startupIdeas: [...SAMPLE_STARTUP_IDEAS],
    certificates: [...SAMPLE_CERTIFICATES],
    announcements: [...SAMPLE_ANNOUNCEMENTS],
    toasts: [],
  };

  private listeners = new Set<Listener>();

  getState(): AppState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(persist = false) {
    if (persist) saveGuestSlice(this.state);
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  setView(view: ViewId, district: DistrictId | null = null) {
    this.state = {
      ...this.state,
      activeView: view,
      focusedDistrict: district ?? this.state.focusedDistrict,
    };
    this.emit(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setFocusedDistrict(district: DistrictId | null) {
    this.state = { ...this.state, focusedDistrict: district };
    this.emit(false);
  }

  setAuthState(firebaseUser: User | null, isAdmin: boolean, profile?: UserProfile) {
    this.state = {
      ...this.state,
      authReady: true,
      firebaseUser,
      isAdmin,
      profile: profile ?? this.state.profile,
    };
    this.emit(true);
  }

  setProfile(profile: UserProfile) {
    this.state = { ...this.state, profile };
    this.emit(true);
  }

  addXpAndBadges(xpDelta: number, badgeIds: string[] = [], growthWord?: string): UserProfile {
    const current = this.state.profile;
    const newXp = current.sparkXp + xpDelta;
    const newLevel = Math.max(1, Math.min(100, Math.floor(newXp / 100) + 1));
    const mergedBadges = Array.from(new Set([...current.badges, ...badgeIds])).filter((b) =>
      BADGE_CATALOG.some((cat) => cat.id === b)
    );
    const updated: UserProfile = {
      ...current,
      sparkXp: newXp,
      sparkLevel: newLevel,
      badges: mergedBadges,
      growthWord: growthWord || current.growthWord,
    };
    this.state = { ...this.state, profile: updated };
    this.emit(true);
    return updated;
  }

  completeWeeklyMission(missionId: string): boolean {
    const target = this.state.weeklyMissions.find((m) => m.id === missionId);
    if (!target || target.completed) return false;
    this.state = {
      ...this.state,
      weeklyMissions: this.state.weeklyMissions.map((m) =>
        m.id === missionId ? { ...m, completed: true } : m
      ),
    };
    this.addXpAndBadges(target.xpReward);
    this.emit(true);
    return true;
  }

  toggleComebackShield() {
    const current = this.state.profile;
    if (current.comebackShieldsLeft <= 0) {
      this.pushToast('Comeback Shield used this month', 'Resets on the 1st of next month.', 'info');
      return;
    }
    this.state = {
      ...this.state,
      profile: {
        ...current,
        comebackShieldsLeft: current.comebackShieldsLeft - 1,
        streakWeeks: current.streakWeeks + 1,
      },
    };
    this.emit(true);
    this.pushToast(
      'Comeback Shield Activated',
      'Your weekly momentum streak is protected—consistency over perfection!',
      'success'
    );
  }

  setPracticeHistory(history: PracticeSessionRecord[]) {
    this.state = { ...this.state, practiceHistory: history };
    this.emit(true);
  }

  prependPracticeSession(session: PracticeSessionRecord) {
    this.state = {
      ...this.state,
      practiceHistory: [session, ...this.state.practiceHistory].slice(0, 25),
    };
    this.emit(true);
  }

  setCircles(circles: CircleItem[]) {
    this.state = { ...this.state, circles: circles.length ? circles : [...SAMPLE_CIRCLES] };
    this.emit(false);
  }

  markCircleJoined(circleId: string) {
    if (this.state.joinedCircleIds.includes(circleId)) return;
    this.state = {
      ...this.state,
      joinedCircleIds: [...this.state.joinedCircleIds, circleId],
      circles: this.state.circles.map((c) =>
        c.id === circleId ? { ...c, memberCount: c.memberCount + 1 } : c
      ),
    };
    this.emit(true);
  }

  setEvents(events: LiveEventItem[]) {
    this.state = { ...this.state, events: events.length ? events : [...SAMPLE_EVENTS] };
    this.emit(false);
  }

  markEventRegistered(eventId: string) {
    if (this.state.registeredEventIds.includes(eventId)) return;
    this.state = {
      ...this.state,
      registeredEventIds: [...this.state.registeredEventIds, eventId],
      events: this.state.events.map((e) =>
        e.id === eventId ? { ...e, seatsRemaining: Math.max(0, e.seatsRemaining - 1) } : e
      ),
    };
    this.emit(true);
  }

  setStartupIdeas(ideas: StartupIdeaItem[]) {
    this.state = {
      ...this.state,
      startupIdeas: ideas.length ? ideas : [...SAMPLE_STARTUP_IDEAS],
    };
    this.emit(false);
  }

  prependStartupIdea(idea: StartupIdeaItem) {
    this.state = {
      ...this.state,
      startupIdeas: [idea, ...this.state.startupIdeas],
    };
    this.emit(false);
  }

  setCertificates(certs: CertificateItem[]) {
    this.state = {
      ...this.state,
      certificates: certs.length ? certs : [...SAMPLE_CERTIFICATES],
    };
    this.emit(false);
  }

  setAnnouncements(announcements: AnnouncementItem[]) {
    this.state = {
      ...this.state,
      announcements: announcements.length ? announcements : [...SAMPLE_ANNOUNCEMENTS],
    };
    this.emit(false);
  }

  pushToast(title: string, detail = '', tone: ToastMessage['tone'] = 'info') {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.state = {
      ...this.state,
      toasts: [...this.state.toasts, { id, title, detail, tone }],
    };
    this.emit(false);
    setTimeout(() => this.dismissToast(id), 4500);
  }

  dismissToast(id: string) {
    if (!this.state.toasts.some((t) => t.id === id)) return;
    this.state = {
      ...this.state,
      toasts: this.state.toasts.filter((t) => t.id !== id),
    };
    this.emit(false);
  }
}

export const store = new Store();
