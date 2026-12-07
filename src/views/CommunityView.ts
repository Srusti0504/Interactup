import { escapeHtml, iconSvg } from '../components/Icons';
import { INDIAN_CITIES } from '../data/seed';
import { registerForEvent, submitCircleRequest, updateUserProgress } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { LiveEventItem } from '../types';

const filterState = {
  city: 'All',
  format: 'All',
  focus: 'All',
};

function formatCountdown(dateIso: string): string {
  const diff = new Date(dateIso).getTime() - Date.now();
  if (diff <= 0) return 'Starting Soon';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return days > 0 ? `${days}d ${hours}h left` : `${hours}h ${mins}m left`;
}

function downloadIcsCalendar(event: LiveEventItem) {
  const start = new Date(event.dateIso);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//InteractUp//Confidence City//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@interactup.org`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${event.title} (InteractUp Live Arena)`,
    `DESCRIPTION:${event.description} — Speaker: ${event.speakerName}`,
    `LOCATION:${event.city} (${event.format})`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function renderCommunityView(container: HTMLElement, state: AppState) {
  const filteredCircles = state.circles.filter((c) => {
    const cityOk = filterState.city === 'All' || c.city === filterState.city;
    const formatOk = filterState.format === 'All' || c.format === filterState.format;
    const focusOk = filterState.focus === 'All' || c.focus === filterState.focus;
    return cityOk && formatOk && focusOk;
  });

  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <!-- Circle Finder Header -->
      <div class="space-y-4">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p class="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">Connect District · Peer Circles</p>
            <h1 class="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">
              Circle Finder & Live Arena
            </h1>
            <p class="text-sm text-slate-300 mt-1 max-w-2xl">
              Find supportive small-group chapters across Indian cities or join live moderated Arena sessions—always free.
            </p>
          </div>
          <span class="text-xs font-mono text-slate-400">Sample circles ready + live Firestore sync</span>
        </div>

        <!-- Filters -->
        <div class="glass-surface rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="text-[11px] font-mono text-slate-400 block mb-1" for="filter-city">City / Hub</label>
            <select id="filter-city" class="w-full px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
              <option value="All">All Cities</option>
              ${INDIAN_CITIES.map(
                (c) => `<option value="${escapeHtml(c)}" ${filterState.city === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
              ).join('')}
            </select>
          </div>
          <div>
            <label class="text-[11px] font-mono text-slate-400 block mb-1" for="filter-focus">Focus Track</label>
            <select id="filter-focus" class="w-full px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
              ${['All', 'Public Speaking', 'Wellness', 'Startups', 'Business Cases']
                .map((f) => `<option value="${f}" ${filterState.focus === f ? 'selected' : ''}>${f}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label class="text-[11px] font-mono text-slate-400 block mb-1" for="filter-format">Format</label>
            <select id="filter-format" class="w-full px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
              ${['All', 'online', 'offline', 'hybrid']
                .map((fmt) => `<option value="${fmt}" ${filterState.format === fmt ? 'selected' : ''}>${fmt === 'All' ? 'All Formats' : fmt}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <!-- Circles Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          ${
            filteredCircles.length
              ? filteredCircles
                  .map((circle) => {
                    const joined = state.joinedCircleIds.includes(circle.id);
                    return `
                  <article class="glass-elevated rounded-2xl p-5 flex flex-col justify-between gap-4 border border-white/10">
                    <div class="space-y-2.5">
                      <div class="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span class="text-cyan-300 uppercase">${escapeHtml(circle.focus)}</span>
                        <span class="text-slate-400">${escapeHtml(circle.city)} · ${escapeHtml(circle.format)}</span>
                      </div>
                      <h3 class="font-display font-bold text-lg text-white">${escapeHtml(circle.name)}</h3>
                      <p class="text-xs text-slate-300">${escapeHtml(circle.college || 'Open Student Hub')} · ${escapeHtml(circle.schedule)}</p>
                      <div class="flex flex-wrap gap-1.5 pt-1">
                        <span class="text-[11px] font-mono px-2 py-0.5 rounded bg-white/6 text-slate-300">${escapeHtml(circle.level)}</span>
                        <span class="text-[11px] font-mono px-2 py-0.5 rounded bg-white/6 text-slate-300">${circle.memberCount} members</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-join-circle="${circle.id}"
                      data-circle-name="${escapeHtml(circle.name)}"
                      data-circle-city="${escapeHtml(circle.city)}"
                      ${joined ? 'disabled' : ''}
                      class="w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                        joined
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                          : 'bg-cyan-500 text-[#050816] hover:bg-cyan-400 font-bold'
                      }"
                    >
                      ${joined ? 'Joined Circle ✓' : 'Request to Join Circle'}
                    </button>
                  </article>
                `;
                  })
                  .join('')
              : `<div class="col-span-full glass-surface rounded-2xl p-6 text-center text-sm text-slate-300">No circles match those exact filters yet—request a new chapter below!</div>`
          }
        </div>
      </div>

      <!-- Live Arena Events -->
      <div class="space-y-4">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.16em] text-amber-300">Live Arena</p>
          <h2 class="font-display font-bold text-2xl sm:text-3xl text-white mt-1">
            Upcoming Showcases, Workshops & Micro-Stages
          </h2>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${state.events
            .map((evt) => {
              const registered = state.registeredEventIds.includes(evt.id);
              const pct = Math.max(8, Math.round((evt.seatsRemaining / evt.seatsTotal) * 100));
              return `
              <article class="glass-elevated rounded-2xl p-6 flex flex-col justify-between gap-4 border border-white/10">
                <div class="space-y-3">
                  <div class="flex items-center justify-between gap-2 text-xs font-mono">
                    <span class="text-amber-300 uppercase">${escapeHtml(evt.eventType)}</span>
                    <span class="text-cyan-300 tabular-nums">${formatCountdown(evt.dateIso)}</span>
                  </div>
                  <h3 class="font-display font-bold text-xl text-white">${escapeHtml(evt.title)}</h3>
                  <p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(evt.description)}</p>
                  <div class="text-xs text-slate-200 pt-1">
                    <strong>Speaker:</strong> ${escapeHtml(evt.speakerName)} · <span class="text-slate-400">${escapeHtml(evt.city)} (${escapeHtml(evt.format)})</span>
                  </div>
                </div>

                <div class="space-y-3 pt-2 border-t border-white/10">
                  <div>
                    <div class="flex justify-between text-[11px] font-mono text-slate-400 mb-1">
                      <span>Seats Remaining</span>
                      <span class="tabular-nums">${evt.seatsRemaining} / ${evt.seatsTotal}</span>
                    </div>
                    <div class="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div class="h-full bg-amber-400 rounded-full" style="width: ${pct}%"></div>
                    </div>
                  </div>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      data-rsvp-event="${evt.id}"
                      ${registered || evt.seatsRemaining <= 0 ? 'disabled' : ''}
                      class="flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        registered
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                          : 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#050816] hover:opacity-95'
                      }"
                    >
                      ${registered ? 'Seat Reserved ✓' : evt.seatsRemaining <= 0 ? 'Full' : 'Reserve Free Seat'}
                    </button>
                    <button
                      type="button"
                      data-ics-event="${evt.id}"
                      class="px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                      ${iconSvg('calendar', 'w-3.5 h-3.5')}
                      <span>.ICS</span>
                    </button>
                  </div>
                </div>
              </article>
            `;
            })
            .join('')}
        </div>
      </div>

      <!-- Request a New Chapter Form -->
      <div class="glass-surface rounded-2xl p-6 sm:p-8 border border-cyan-400/20">
        <div class="max-w-2xl space-y-4">
          <h2 class="font-display font-bold text-2xl text-white">No Chapter Near You? Request a New Campus Chapter</h2>
          <p class="text-sm text-slate-300">
            Start a peer speaking or startup circle at your college with our zero-cost starter kit and mentor onboarding.
          </p>
          <form id="new-chapter-form" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              name="targetName"
              placeholder="Proposed chapter or circle name"
              required
              class="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-sm text-white"
            />
            <input
              type="text"
              name="college"
              placeholder="College / Campus name"
              required
              class="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-sm text-white"
            />
            <select name="city" class="px-3.5 py-2.5 rounded-xl bg-[#0B1128] border border-white/12 text-sm text-white">
              ${INDIAN_CITIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
            </select>
            <input
              type="text"
              name="interest"
              placeholder="Focus (Speaking, Wellness, Startups)"
              required
              class="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-sm text-white"
            />
            <textarea
              name="note"
              rows="2"
              placeholder="Why would students on your campus love this circle?"
              class="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-sm text-white"
            ></textarea>
            <div class="sm:col-span-2">
              <button type="submit" class="px-6 py-3 rounded-xl bg-cyan-500 text-[#050816] font-bold text-sm hover:bg-cyan-400">
                Submit Chapter Request
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#filter-city')?.addEventListener('change', (e) => {
    filterState.city = (e.target as HTMLSelectElement).value;
    renderCommunityView(container, store.getState());
  });
  container.querySelector('#filter-focus')?.addEventListener('change', (e) => {
    filterState.focus = (e.target as HTMLSelectElement).value;
    renderCommunityView(container, store.getState());
  });
  container.querySelector('#filter-format')?.addEventListener('change', (e) => {
    filterState.format = (e.target as HTMLSelectElement).value;
    renderCommunityView(container, store.getState());
  });

  container.querySelectorAll<HTMLButtonElement>('[data-join-circle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.joinCircle || '';
      const name = btn.dataset.circleName || 'Circle';
      const city = btn.dataset.circleCity || 'Online';
      store.markCircleJoined(id);
      const updated = store.addXpAndBadges(45, ['circle-ally']);
      store.completeWeeklyMission('wm-2');

      const user = store.getState().firebaseUser;
      if (user) {
        try {
          await submitCircleRequest(user.uid, {
            requestType: 'join_circle',
            targetName: name,
            city,
            note: 'Requested to join via Circle Finder.',
          });
          await updateUserProgress(user.uid, {
            sparkXp: updated.sparkXp,
            sparkLevel: updated.sparkLevel,
            badges: updated.badges,
          });
        } catch {
          // Handled
        }
      }
      store.pushToast('Joined Circle!', `Welcome to ${name}. +45 Spark XP`, 'success');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-rsvp-event]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const eventId = btn.dataset.rsvpEvent || '';
      store.markEventRegistered(eventId);
      const updated = store.addXpAndBadges(50, ['arena-regular']);
      store.completeWeeklyMission('wm-2');

      const s = store.getState();
      if (s.firebaseUser && !eventId.startsWith('evt-')) {
        try {
          await registerForEvent(eventId, s.firebaseUser.uid, s.profile.displayName, s.profile.city);
          await updateUserProgress(s.firebaseUser.uid, {
            sparkXp: updated.sparkXp,
            sparkLevel: updated.sparkLevel,
            badges: updated.badges,
          });
        } catch {
          // Handled
        }
      }
      store.pushToast('Seat Reserved!', 'Added to your Dashboard + download .ICS anytime.', 'success');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ics-event]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ev = state.events.find((x) => x.id === btn.dataset.icsEvent);
      if (ev) downloadIcsCalendar(ev);
    });
  });

  container.querySelector('#new-chapter-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const targetName = String(fd.get('targetName') || '').trim();
    const college = String(fd.get('college') || '').trim();
    const city = String(fd.get('city') || '').trim();
    const interest = String(fd.get('interest') || '').trim();
    const note = String(fd.get('note') || '').trim();
    const s = store.getState();

    if (s.firebaseUser) {
      try {
        await submitCircleRequest(s.firebaseUser.uid, {
          requestType: 'new_chapter',
          targetName,
          college,
          city,
          interest,
          note,
        });
      } catch {
        // Handled
      }
    }
    form.reset();
    store.pushToast('Chapter Request Received!', `${targetName} (${city}) queued for steward review.`, 'success');
  });
}
