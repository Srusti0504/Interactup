import { signInWithGoogle, signOutUser, submitInquiry } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { ViewId } from '../types';
import { escapeHtml, iconSvg } from './Icons';

interface NavItem {
  id: ViewId;
  label: string;
  shortLabel: string;
  icon: string;
}

const CORE_NAV_ITEMS: NavItem[] = [
  { id: 'city', label: 'Confidence City', shortLabel: 'City', icon: 'compass' },
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: 'dashboard' },
  { id: 'lab', label: 'Confidence Lab', shortLabel: 'Lab', icon: 'mic' },
  { id: 'community', label: 'Circles & Arena', shortLabel: 'Circles', icon: 'users' },
  { id: 'builder', label: 'Builder & Impact', shortLabel: 'Build', icon: 'layers' },
  { id: 'wrapped', label: 'Wrapped', shortLabel: 'Wrapped', icon: 'award' },
];

export class LayoutShell {
  readonly root: HTMLElement;
  readonly mainOutlet: HTMLElement;
  private headerContainer: HTMLElement;
  private mobileDrawer: HTMLElement;
  private mobileBottomBar: HTMLElement;
  private notificationPanel: HTMLElement;
  private guideDrawer: HTMLElement;
  private toastContainer: HTMLElement;
  private footerContainer: HTMLElement;

  private mobileMenuOpen = false;
  private notificationsOpen = false;
  private guideOpen = false;
  private guideMessages: { role: 'user' | 'assistant'; text: string }[] = [
    {
      role: 'assistant',
      text: 'Hi! I am Spark Guide. Ask me how to tackle stage fear, pick a Confidence Lab mission, or find a student circle near you.',
    },
  ];
  private guideBusy = false;

  constructor(mountTarget: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'relative z-10 min-h-screen flex flex-col';

    const skipLink = document.createElement('a');
    skipLink.href = '#main-content';
    skipLink.className = 'skip-link';
    skipLink.textContent = 'Skip to main content';

    this.headerContainer = document.createElement('header');
    this.headerContainer.className =
      'sticky top-0 z-40 border-b border-white/10 bg-[#050816]/85 backdrop-blur-xl';

    this.mobileDrawer = document.createElement('div');
    this.mobileDrawer.className = 'hidden lg:hidden';

    this.notificationPanel = document.createElement('div');
    this.notificationPanel.className = 'hidden';

    this.mainOutlet = document.createElement('main');
    this.mainOutlet.id = 'main-content';
    this.mainOutlet.tabIndex = -1;
    this.mainOutlet.className = 'flex-1 w-full pb-20 lg:pb-12 focus:outline-none';

    this.footerContainer = document.createElement('footer');
    this.footerContainer.className =
      'border-t border-white/10 bg-[#050816]/90 backdrop-blur-xl mt-16 pb-20 lg:pb-10';

    this.mobileBottomBar = document.createElement('nav');
    this.mobileBottomBar.setAttribute('aria-label', 'Mobile quick navigation');
    this.mobileBottomBar.className =
      'lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/12 bg-[#070B1E]/95 backdrop-blur-xl px-2 py-1.5';

    this.guideDrawer = document.createElement('aside');
    this.guideDrawer.setAttribute('aria-label', 'Spark Guide Assistant');
    this.guideDrawer.className = 'hidden';

    this.toastContainer = document.createElement('div');
    this.toastContainer.setAttribute('aria-live', 'polite');
    this.toastContainer.className =
      'fixed top-20 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none';

    this.root.append(
      skipLink,
      this.headerContainer,
      this.mobileDrawer,
      this.notificationPanel,
      this.mainOutlet,
      this.footerContainer,
      this.mobileBottomBar,
      this.guideDrawer,
      this.toastContainer
    );

    mountTarget.innerHTML = '';
    mountTarget.appendChild(this.root);

    store.subscribe((state) => this.render(state));
  }

  private getNavItems(state: AppState): NavItem[] {
    if (!state.isAdmin) return CORE_NAV_ITEMS;
    return [
      ...CORE_NAV_ITEMS,
      { id: 'admin', label: 'Admin', shortLabel: 'Admin', icon: 'shield' },
    ];
  }

  private render(state: AppState) {
    this.renderHeader(state);
    this.renderMobileDrawer(state);
    this.renderMobileBottomBar(state);
    this.renderNotifications(state);
    this.renderGuideDrawer();
    this.renderToasts(state);
    this.renderFooter(state);
  }

  private renderHeader(state: AppState) {
    const navItems = this.getNavItems(state);
    const active = state.activeView;
    const isSignedIn = Boolean(state.firebaseUser);

    this.headerContainer.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <!-- Zone 1: Brand Identity -->
        <button
          type="button"
          data-nav="city"
          class="flex items-center gap-2.5 text-left group shrink-0"
          aria-label="InteractUp Confidence City Home"
        >
          <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-cyan-400 to-amber-400 p-[1px] shadow-[0_0_20px_rgba(139,92,246,0.45)] group-hover:scale-105 transition-transform">
            <span class="w-full h-full rounded-[11px] bg-[#070B1E] flex items-center justify-center text-cyan-300">
              ${iconSvg('spark', 'w-4 h-4')}
            </span>
          </span>
          <span class="flex flex-col leading-tight">
            <span class="font-display font-bold text-base tracking-tight text-white">InteractUp</span>
            <span class="hidden xl:block text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-300/80">Confidence City</span>
          </span>
        </button>

        <!-- Zone 2: Single-Line Navigation Menu -->
        <nav aria-label="Primary navigation" class="hidden lg:flex items-center gap-1 min-w-0">
          ${navItems
            .map((item) => {
              const isCurrent = active === item.id;
              return `
                <button
                  type="button"
                  data-nav="${item.id}"
                  ${isCurrent ? 'aria-current="page"' : ''}
                  class="px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    isCurrent
                      ? 'bg-violet-500/20 text-white border border-violet-400/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }"
                >
                  ${iconSvg(item.icon, 'w-4 h-4 shrink-0')}
                  <span>${escapeHtml(item.label)}</span>
                </button>
              `;
            })
            .join('')}
        </nav>

        <!-- Zone 3: Spark Status, Notifications & Auth -->
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-action="toggle-guide"
            class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-cyan-200 border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 transition-colors whitespace-nowrap"
            aria-label="Open Spark Guide AI Coach"
          >
            ${iconSvg('chat', 'w-3.5 h-3.5')}
            <span>Spark Guide</span>
          </button>

          <button
            type="button"
            data-action="toggle-notifications"
            class="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 border border-white/10"
            aria-label="Notifications (${state.announcements.length})"
            aria-expanded="${this.notificationsOpen}"
          >
            ${iconSvg('bell', 'w-4 h-4')}
            <span class="sr-only">Notifications</span>
            <span class="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-sm bg-amber-400 text-[#050816] font-mono text-[10px] font-bold flex items-center justify-center">
              ${state.announcements.length}
            </span>
          </button>

          ${
            isSignedIn
              ? `
            <button
              type="button"
              data-nav="dashboard"
              class="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/12 hover:border-violet-400/40 text-xs font-medium text-white whitespace-nowrap"
              title="View your Confidence City Dashboard"
            >
              <span class="font-mono text-amber-300">Lv.${state.profile.sparkLevel}</span>
              <span class="max-w-[100px] truncate">${escapeHtml(state.profile.displayName)}</span>
            </button>
            <button
              type="button"
              data-action="signout"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white border border-white/10 hover:bg-white/5 whitespace-nowrap"
            >
              Sign out
            </button>
          `
              : `
            <button
              type="button"
              data-action="signin"
              class="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-gradient-to-r from-violet-600 to-cyan-500 text-white hover:opacity-95 shadow-[0_0_18px_rgba(139,92,246,0.35)] whitespace-nowrap"
            >
              Sign In with Google
            </button>
          `
          }

          <button
            type="button"
            data-action="toggle-mobile-menu"
            class="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-white/10 border border-white/10"
            aria-label="${this.mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}"
            aria-expanded="${this.mobileMenuOpen}"
          >
            ${iconSvg(this.mobileMenuOpen ? 'close' : 'menu', 'w-5 h-5')}
          </button>
        </div>
      </div>
    `;

    this.headerContainer.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.nav as ViewId;
        this.mobileMenuOpen = false;
        store.setView(view);
      });
    });

    this.headerContainer.querySelector('[data-action="signin"]')?.addEventListener('click', async () => {
      try {
        await signInWithGoogle();
        store.pushToast('Welcome to Confidence City', 'Your Spark profile is now synced.', 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google sign-in canceled.';
        store.pushToast('Sign-in notice', msg, 'warning');
      }
    });

    this.headerContainer.querySelector('[data-action="signout"]')?.addEventListener('click', async () => {
      await signOutUser();
      store.pushToast('Signed out', 'Guest progress remains saved locally.', 'info');
    });

    this.headerContainer
      .querySelector('[data-action="toggle-mobile-menu"]')
      ?.addEventListener('click', () => {
        this.mobileMenuOpen = !this.mobileMenuOpen;
        this.renderMobileDrawer(store.getState());
        this.renderHeader(store.getState());
      });

    this.headerContainer
      .querySelector('[data-action="toggle-notifications"]')
      ?.addEventListener('click', () => {
        this.notificationsOpen = !this.notificationsOpen;
        this.renderNotifications(store.getState());
      });

    this.headerContainer
      .querySelector('[data-action="toggle-guide"]')
      ?.addEventListener('click', () => {
        this.guideOpen = !this.guideOpen;
        this.renderGuideDrawer();
      });
  }

  private renderMobileDrawer(state: AppState) {
    if (!this.mobileMenuOpen) {
      this.mobileDrawer.className = 'hidden';
      this.mobileDrawer.innerHTML = '';
      return;
    }

    const navItems = this.getNavItems(state);
    this.mobileDrawer.className =
      'lg:hidden fixed inset-x-0 top-16 z-40 border-b border-white/15 bg-[#070B1E]/95 backdrop-blur-xl px-4 py-4 shadow-2xl';
    this.mobileDrawer.innerHTML = `
      <div class="flex flex-col gap-1.5 max-w-lg mx-auto">
        <div class="flex items-center justify-between px-3 py-2 mb-1 rounded-lg bg-white/5 border border-white/10 text-xs">
          <span class="text-slate-300">Spark Level <strong class="font-mono text-amber-300">Lv.${state.profile.sparkLevel}</strong> · ${state.profile.sparkXp} XP</span>
          <span class="font-mono text-cyan-300">${state.profile.streakWeeks}w streak</span>
        </div>
        ${navItems
          .map((item) => {
            const isCurrent = state.activeView === item.id;
            return `
              <button
                type="button"
                data-mobile-nav="${item.id}"
                class="w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 text-left ${
                  isCurrent
                    ? 'bg-violet-500/20 text-white border border-violet-400/40'
                    : 'text-slate-200 hover:bg-white/5'
                }"
              >
                ${iconSvg(item.icon, 'w-4 h-4 text-cyan-300')}
                <span>${escapeHtml(item.label)}</span>
              </button>
            `;
          })
          .join('')}
        <button
          type="button"
          data-mobile-guide="open"
          class="mt-1 w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 text-cyan-200 bg-cyan-500/10 border border-cyan-400/25"
        >
          ${iconSvg('chat', 'w-4 h-4')}
          <span>Ask Spark Guide (AI Coach)</span>
        </button>
      </div>
    `;

    this.mobileDrawer.querySelectorAll<HTMLButtonElement>('[data-mobile-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mobileMenuOpen = false;
        store.setView(btn.dataset.mobileNav as ViewId);
      });
    });
    this.mobileDrawer.querySelector('[data-mobile-guide]')?.addEventListener('click', () => {
      this.mobileMenuOpen = false;
      this.guideOpen = true;
      this.renderMobileDrawer(store.getState());
      this.renderGuideDrawer();
    });
  }

  private renderMobileBottomBar(state: AppState) {
    const primaryTabs: NavItem[] = [
      { id: 'city', label: 'Confidence City', shortLabel: 'City', icon: 'compass' },
      { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: 'dashboard' },
      { id: 'lab', label: 'Confidence Lab', shortLabel: 'Lab', icon: 'mic' },
      { id: 'community', label: 'Circles & Arena', shortLabel: 'Circles', icon: 'users' },
      { id: 'wrapped', label: 'Wrapped', shortLabel: 'Wrapped', icon: 'award' },
    ];

    this.mobileBottomBar.innerHTML = `
      <div class="grid grid-cols-5 gap-1 max-w-md mx-auto">
        ${primaryTabs
          .map((item) => {
            const active = state.activeView === item.id;
            return `
              <button
                type="button"
                data-bottom-nav="${item.id}"
                ${active ? 'aria-current="page"' : ''}
                class="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors ${
                  active ? 'text-cyan-300 bg-white/10' : 'text-slate-400 hover:text-white'
                }"
              >
                ${iconSvg(item.icon, 'w-4 h-4 mb-0.5')}
                <span class="truncate max-w-full">${escapeHtml(item.shortLabel)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    this.mobileBottomBar.querySelectorAll<HTMLButtonElement>('[data-bottom-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mobileMenuOpen = false;
        store.setView(btn.dataset.bottomNav as ViewId);
      });
    });
  }

  private renderNotifications(state: AppState) {
    if (!this.notificationsOpen) {
      this.notificationPanel.className = 'hidden';
      this.notificationPanel.innerHTML = '';
      return;
    }

    this.notificationPanel.className =
      'fixed top-16 right-4 z-50 w-80 sm:w-96 rounded-xl glass-elevated p-4 shadow-2xl border border-white/15';
    this.notificationPanel.innerHTML = `
      <div class="flex items-center justify-between mb-3">
        <h3 class="text-sm font-semibold text-white">City Announcements</h3>
        <button type="button" data-close-notif class="text-slate-400 hover:text-white p-1" aria-label="Close notifications">
          ${iconSvg('close', 'w-4 h-4')}
        </button>
      </div>
      <div class="space-y-2.5 max-h-72 overflow-y-auto pr-1">
        ${state.announcements
          .map(
            (ann) => `
          <div class="p-3 rounded-lg bg-white/5 border border-white/8">
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="text-xs font-semibold text-cyan-300 uppercase font-mono">${escapeHtml(ann.district)}</span>
              <span class="text-[11px] font-mono text-slate-400">${new Date(ann.createdAtIso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
            </div>
            <p class="text-xs font-semibold text-white mb-0.5">${escapeHtml(ann.title)}</p>
            <p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(ann.body)}</p>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    this.notificationPanel.querySelector('[data-close-notif]')?.addEventListener('click', () => {
      this.notificationsOpen = false;
      this.renderNotifications(store.getState());
    });
  }

  private renderGuideDrawer() {
    if (!this.guideOpen) {
      this.guideDrawer.className = 'hidden';
      this.guideDrawer.innerHTML = '';
      return;
    }

    this.guideDrawer.className =
      'fixed bottom-20 lg:bottom-6 right-4 z-50 w-[calc(100vw-2rem)] sm:w-96 rounded-2xl glass-elevated border border-cyan-400/25 shadow-2xl overflow-hidden flex flex-col max-h-[70vh]';
    this.guideDrawer.innerHTML = `
      <div class="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#0B1128]">
        <div class="flex items-center gap-2">
          <span class="text-cyan-300">${iconSvg('spark', 'w-4 h-4')}</span>
          <div>
            <p class="text-sm font-semibold text-white">Spark Guide</p>
            <p class="text-[11px] text-slate-400">Free speaking & community coach</p>
          </div>
        </div>
        <button type="button" data-close-guide class="p-1 text-slate-400 hover:text-white" aria-label="Close Spark Guide">
          ${iconSvg('close', 'w-4 h-4')}
        </button>
      </div>
      <div id="guide-messages" class="p-4 space-y-3 overflow-y-auto flex-1 text-xs leading-relaxed">
        ${this.guideMessages
          .map(
            (m) => `
          <div class="${
            m.role === 'user'
              ? 'ml-8 p-2.5 rounded-xl bg-violet-500/20 border border-violet-400/30 text-white'
              : 'mr-6 p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-200'
          }">
            ${escapeHtml(m.text)}
          </div>
        `
          )
          .join('')}
        ${this.guideBusy ? '<div class="text-xs font-mono text-cyan-300">Spark Guide is thinking...</div>' : ''}
      </div>
      <form id="guide-form" class="p-3 border-t border-white/10 flex gap-2 bg-[#070B1E]">
        <input
          id="guide-input"
          type="text"
          placeholder="Ask for a 30s speech tip or circle..."
          class="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-white placeholder:text-slate-400"
          required
        />
        <button
          type="submit"
          ${this.guideBusy ? 'disabled' : ''}
          class="px-3 py-2 rounded-lg bg-cyan-500 text-[#050816] text-xs font-bold hover:bg-cyan-400 disabled:opacity-50"
        >
          Ask
        </button>
      </form>
    `;

    const msgBox = this.guideDrawer.querySelector('#guide-messages');
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    this.guideDrawer.querySelector('[data-close-guide]')?.addEventListener('click', () => {
      this.guideOpen = false;
      this.renderGuideDrawer();
    });

    this.guideDrawer.querySelector('#guide-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.guideBusy) return;
      const input = this.guideDrawer.querySelector<HTMLInputElement>('#guide-input');
      const text = input?.value.trim() || '';
      if (!text) return;

      this.guideMessages.push({ role: 'user', text });
      this.guideBusy = true;
      this.renderGuideDrawer();

      try {
        const s = store.getState();
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            context: `Student ${s.profile.displayName} in ${s.profile.city}, Spark Lv.${s.profile.sparkLevel}, viewing ${s.activeView}`,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not reach Spark Guide right now.');
        }
        this.guideMessages.push({ role: 'assistant', text: data.reply || 'Keep building your voice!' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Spark Guide unavailable right now.';
        this.guideMessages.push({
          role: 'assistant',
          text: `${msg} You can still jump straight into the 30-Second Confidence Lab anytime.`,
        });
      } finally {
        this.guideBusy = false;
        this.renderGuideDrawer();
      }
    });
  }

  private renderToasts(state: AppState) {
    this.toastContainer.innerHTML = state.toasts
      .map((t) => {
        const borderTone =
          t.tone === 'success'
            ? 'border-emerald-400/45'
            : t.tone === 'warning'
              ? 'border-amber-400/45'
              : t.tone === 'error'
                ? 'border-rose-400/50'
                : 'border-cyan-400/40';
        return `
          <div class="pointer-events-auto glass-elevated rounded-xl p-3.5 shadow-xl border ${borderTone} flex items-start justify-between gap-3">
            <div>
              <p class="text-xs font-semibold text-white">${escapeHtml(t.title)}</p>
              ${t.detail ? `<p class="text-xs text-slate-300 mt-0.5">${escapeHtml(t.detail)}</p>` : ''}
            </div>
            <button type="button" data-dismiss-toast="${t.id}" class="text-slate-400 hover:text-white p-0.5" aria-label="Dismiss notification">
              ${iconSvg('close', 'w-3.5 h-3.5')}
            </button>
          </div>
        `;
      })
      .join('');

    this.toastContainer.querySelectorAll<HTMLButtonElement>('[data-dismiss-toast]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.dismissToast) store.dismissToast(btn.dataset.dismissToast);
      });
    });
  }

  private renderFooter(state: AppState) {
    this.footerContainer.innerHTML = `
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div class="md:col-span-5 space-y-3">
          <div class="flex items-center gap-2">
            <span class="text-cyan-300">${iconSvg('spark', 'w-5 h-5')}</span>
            <span class="font-display font-bold text-lg text-white">InteractUp: The Confidence City</span>
          </div>
          <p class="text-sm text-slate-300 max-w-md leading-relaxed">
            Turn stage fear into stage presence. A 100% free Indian student community for public speaking, wellness circles, startups, and transparent campus leadership.
          </p>
          <p class="text-xs font-mono text-slate-400">
            Active Spark: ${escapeHtml(state.profile.displayName)} · ${escapeHtml(state.profile.city)}
          </p>
        </div>

        <div class="md:col-span-3 space-y-2">
          <h4 class="text-xs font-mono uppercase tracking-wider text-cyan-300">Explore Districts</h4>
          <ul class="space-y-1.5 text-sm text-slate-300">
            <li><button type="button" data-footer-nav="city" class="hover:text-white">Confidence City Map</button></li>
            <li><button type="button" data-footer-nav="lab" class="hover:text-white">30-Second Confidence Lab</button></li>
            <li><button type="button" data-footer-nav="community" class="hover:text-white">Circles & Live Arena</button></li>
            <li><button type="button" data-footer-nav="builder" class="hover:text-white">Builder Studio & Impact</button></li>
            <li><button type="button" data-footer-nav="wrapped" class="hover:text-white">Wrapped & Verify Certificate</button></li>
          </ul>
        </div>

        <div class="md:col-span-4 space-y-3">
          <h4 class="text-xs font-mono uppercase tracking-wider text-amber-300">Weekly Challenge Dispatch</h4>
          <form id="footer-newsletter" class="flex gap-2">
            <input
              type="text"
              name="contactName"
              placeholder="Your name or campus"
              required
              class="w-32 px-3 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-white placeholder:text-slate-400"
            />
            <input
              type="email"
              name="emailNote"
              placeholder="you@college.edu.in"
              required
              class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white/5 border border-white/12 text-xs text-white placeholder:text-slate-400"
            />
            <button type="submit" class="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white shrink-0">
              Join
            </button>
          </form>
          <p class="text-[11px] text-slate-400">
            Zero spam. Open-source governance & free student circles across India.
          </p>
        </div>
      </div>
    `;

    this.footerContainer.querySelectorAll<HTMLButtonElement>('[data-footer-nav]').forEach((btn) => {
      btn.addEventListener('click', () => store.setView(btn.dataset.footerNav as ViewId));
    });

    this.footerContainer.querySelector('#footer-newsletter')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const fd = new FormData(form);
      const contactName = String(fd.get('contactName') || '').trim();
      const emailNote = String(fd.get('emailNote') || '').trim();
      const user = store.getState().firebaseUser;
      try {
        if (user) {
          await submitInquiry(user.uid, {
            inquiryType: 'contact',
            contactName,
            city: store.getState().profile.city,
            message: `Newsletter / Weekly Dispatch request (${emailNote})`,
          });
        }
        form.reset();
        store.pushToast('Subscribed to Weekly Challenges', 'Check your Spark Dashboard for this week’s prompt.', 'success');
      } catch {
        form.reset();
        store.pushToast('Saved locally', 'Sign in with Google anytime to sync dispatches.', 'info');
      }
    });
  }
}
