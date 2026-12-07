import { escapeHtml, iconSvg } from '../components/Icons';
import { BADGE_CATALOG, DISTRICTS, INDIAN_CITIES } from '../data/seed';
import { updateUserProgress } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { ViewId } from '../types';

export function renderDashboardView(container: HTMLElement, state: AppState) {
  const { profile, practiceHistory, weeklyMissions, circles, events, certificates } = state;
  const levelProgressPct = profile.sparkXp % 100;

  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <!-- Top Identity Banner -->
      <div class="glass-elevated rounded-3xl p-6 sm:p-8 border border-violet-400/25 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div class="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-5">
          <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500 via-cyan-400 to-amber-400 p-[2px] shrink-0 shadow-[0_0_28px_rgba(34,211,238,0.35)]">
            <div class="w-full h-full rounded-[14px] bg-[#070B1E] flex flex-col items-center justify-center">
              <span class="text-cyan-300">${iconSvg('spark', 'w-6 h-6')}</span>
              <span class="font-mono text-xs font-bold text-white mt-0.5">Lv.${profile.sparkLevel}</span>
            </div>
          </div>

          <div class="space-y-2 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="font-display font-bold text-2xl sm:text-3xl text-white">
                ${escapeHtml(profile.displayName)}’s Confidence City
              </h1>
              <span class="px-2.5 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/30 font-mono text-xs text-amber-300">
                ${escapeHtml(profile.growthWord || 'Fearless')}
              </span>
            </div>
            <p class="text-xs font-mono text-slate-300">
              ${escapeHtml(profile.college)} · ${escapeHtml(profile.city)} · ${profile.badges.length} Badges
            </p>
            <div class="max-w-md space-y-1 pt-1">
              <div class="flex justify-between text-[11px] font-mono text-slate-400">
                <span>Level ${profile.sparkLevel} Progress</span>
                <span class="tabular-nums">${profile.sparkXp} XP (${levelProgressPct}/100 to Lv.${profile.sparkLevel + 1})</span>
              </div>
              <div class="h-2 rounded-full bg-white/10 overflow-hidden">
                <div class="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-amber-400" style="width: ${levelProgressPct}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Streak + Comeback Shield -->
        <div class="lg:col-span-5 grid grid-cols-2 gap-3">
          <div class="rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col justify-between">
            <span class="text-xs font-mono uppercase text-amber-300">Momentum Streak</span>
            <div class="font-display font-extrabold text-3xl text-white tabular-nums mt-1">
              ${profile.streakWeeks}w
            </div>
            <p class="text-[11px] text-slate-400 mt-1">Active weekly rhythm</p>
          </div>
          <div class="rounded-2xl bg-white/5 border border-white/10 p-4 flex flex-col justify-between">
            <span class="text-xs font-mono uppercase text-cyan-300">Comeback Shield</span>
            <div class="font-display font-extrabold text-2xl text-white tabular-nums mt-1">
              ${profile.comebackShieldsLeft} left
            </div>
            <button
              type="button"
              id="use-shield-btn"
              class="mt-2 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-[11px] font-semibold text-cyan-200"
            >
              Use Monthly Shield
            </button>
          </div>
        </div>
      </div>

      <!-- Constellation Map + Weekly Missions -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Personal Constellation SVG -->
        <div class="lg:col-span-7 glass-surface rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="font-display font-bold text-xl text-white">Your Confidence Constellation</h2>
              <p class="text-xs text-slate-400">Tap any district star to jump straight into its workspace</p>
            </div>
            <button
              type="button"
              data-dash-nav="lab"
              class="px-3.5 py-2 rounded-xl bg-amber-400 text-[#050816] text-xs font-bold hover:bg-amber-300"
            >
              Practice +75 XP
            </button>
          </div>

          <div class="rounded-2xl bg-[#040714] border border-white/10 p-4 relative">
            <svg viewBox="0 0 600 320" class="w-full h-64" role="img" aria-label="Interactive Confidence Constellation Map">
              <!-- Orbit rings -->
              <circle cx="300" cy="160" r="65" fill="none" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 4"/>
              <circle cx="300" cy="160" r="128" fill="none" stroke="rgba(255,255,255,0.06)"/>
              <!-- Trails -->
              <line x1="300" y1="160" x2="120" y2="85" stroke="#F59E0B" stroke-opacity="0.55" stroke-width="2"/>
              <line x1="300" y1="160" x2="480" y2="85" stroke="#22D3EE" stroke-opacity="0.55" stroke-width="2"/>
              <line x1="300" y1="160" x2="130" y2="245" stroke="#8B5CF6" stroke-opacity="0.55" stroke-width="2"/>
              <line x1="300" y1="160" x2="470" y2="245" stroke="#F472B6" stroke-opacity="0.55" stroke-width="2"/>

              <!-- Central Spark -->
              <circle cx="300" cy="160" r="24" fill="rgba(139,92,246,0.28)" stroke="#C4B5FD" stroke-width="2"/>
              <circle cx="300" cy="160" r="9" fill="#FDE68A"/>
              <text x="300" y="202" text-anchor="middle" fill="#F4F6FB" font-size="12" font-family="JetBrains Mono, monospace">
                SPARK Lv.${profile.sparkLevel}
              </text>

              <!-- 4 District Stars -->
              ${[
                { d: DISTRICTS[0], x: 120, y: 85 },
                { d: DISTRICTS[1], x: 480, y: 85 },
                { d: DISTRICTS[2], x: 130, y: 245 },
                { d: DISTRICTS[3], x: 470, y: 245 },
              ]
                .map(({ d, x, y }) => {
                  const lit = profile.sparkXp >= d.unlockXp;
                  return `
                    <g class="cursor-pointer" data-constellation-nav="${d.targetView}">
                      <circle cx="${x}" cy="${y}" r="22" fill="${d.accentHex}${lit ? '44' : '18'}" stroke="${d.accentHex}" stroke-width="${lit ? 2.5 : 1.5}"/>
                      <circle cx="${x}" cy="${y}" r="7" fill="${d.accentHex}"/>
                      <text x="${x}" y="${y + 38}" text-anchor="middle" fill="#F4F6FB" font-size="13" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">
                        ${escapeHtml(d.shortName)} ${lit ? '★' : '○'}
                      </text>
                    </g>
                  `;
                })
                .join('')}
            </svg>
          </div>

          <!-- Quick Profile Settings -->
          <form id="dash-profile-form" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <input
              type="text"
              name="displayName"
              value="${escapeHtml(profile.displayName)}"
              placeholder="Display name"
              required
              class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
            />
            <select name="city" class="px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
              ${INDIAN_CITIES.map(
                (c) => `<option value="${escapeHtml(c)}" ${profile.city === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
              ).join('')}
            </select>
            <div class="flex gap-2">
              <input
                type="text"
                name="college"
                value="${escapeHtml(profile.college)}"
                placeholder="Your college"
                required
                class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
              />
              <button type="submit" class="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white">
                Save
              </button>
            </div>
          </form>
        </div>

        <!-- Weekly Missions Checklist -->
        <div class="lg:col-span-5 glass-surface rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-display font-bold text-xl text-white">Weekly Growth Missions</h2>
            <span class="text-xs font-mono text-cyan-300">
              ${weeklyMissions.filter((m) => m.completed).length}/${weeklyMissions.length} Done
            </span>
          </div>

          <div class="space-y-2.5">
            ${weeklyMissions
              .map(
                (m) => `
              <div class="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
                <div class="flex items-start gap-3">
                  <button
                    type="button"
                    data-complete-mission="${m.id}"
                    class="mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      m.completed
                        ? 'bg-emerald-500 border-emerald-400 text-[#050816]'
                        : 'border-white/30 hover:border-cyan-400 text-transparent'
                    }"
                    aria-label="Toggle ${escapeHtml(m.title)}"
                  >
                    ${iconSvg('check', 'w-3.5 h-3.5')}
                  </button>
                  <div>
                    <p class="text-xs sm:text-sm font-medium ${m.completed ? 'line-through text-slate-400' : 'text-white'}">
                      ${escapeHtml(m.title)}
                    </p>
                    <p class="text-[11px] font-mono text-slate-400 uppercase mt-0.5">${escapeHtml(m.district)} · +${m.xpReward} XP</p>
                  </div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <!-- Recommended Circles & Events -->
          <div class="pt-3 border-t border-white/10 space-y-2.5">
            <p class="text-xs font-mono uppercase text-amber-300">Recommended Next Steps</p>
            <div class="p-3 rounded-xl bg-white/4 border border-white/8 flex items-center justify-between gap-3">
              <div>
                <p class="text-xs font-semibold text-white">${escapeHtml(circles[0]?.name || 'Speaking Circle')}</p>
                <p class="text-[11px] text-slate-400">${escapeHtml(circles[0]?.schedule || 'Weekly')}</p>
              </div>
              <button type="button" data-dash-nav="community" class="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
                Join
              </button>
            </div>
            <div class="p-3 rounded-xl bg-white/4 border border-white/8 flex items-center justify-between gap-3">
              <div>
                <p class="text-xs font-semibold text-white">${escapeHtml(events[0]?.title || 'Live Arena')}</p>
                <p class="text-[11px] text-slate-400">${events[0]?.seatsRemaining ?? 20} seats remaining</p>
              </div>
              <button type="button" data-dash-nav="community" class="text-xs font-semibold text-amber-300 hover:text-amber-200">
                RSVP
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Badges + Practice History + Certificate Wallet -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-6 glass-surface rounded-2xl p-6 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="font-display font-bold text-xl text-white">Earned & Unlockable Badges</h2>
            <span class="text-xs font-mono text-slate-400">${profile.badges.length}/${BADGE_CATALOG.length}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${BADGE_CATALOG.map((b) => {
              const earned = profile.badges.includes(b.id);
              return `
                <div class="p-3 rounded-xl border ${
                  earned ? 'bg-violet-500/15 border-violet-400/40' : 'bg-white/3 border-white/8 opacity-75'
                }">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-white">${escapeHtml(b.name)}</span>
                    <span class="text-[10px] font-mono uppercase ${earned ? 'text-emerald-300' : 'text-slate-400'}">
                      ${earned ? 'Earned' : b.district}
                    </span>
                  </div>
                  <p class="text-[11px] text-slate-300 mt-1">${escapeHtml(b.description)}</p>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="lg:col-span-6 space-y-6">
          <div class="glass-surface rounded-2xl p-6 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-xl text-white">Recent Confidence Lab History</h2>
              <button type="button" data-dash-nav="lab" class="text-xs font-semibold text-amber-300 hover:text-amber-200">
                New Run
              </button>
            </div>
            ${
              practiceHistory.length
                ? `<div class="space-y-2.5">
                  ${practiceHistory
                    .slice(0, 4)
                    .map(
                      (s) => `
                    <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
                      <div class="min-w-0">
                        <p class="text-xs font-semibold text-white truncate">${escapeHtml(s.mission)} (${s.durationSec}s)</p>
                        <p class="text-[11px] text-slate-400 truncate">${escapeHtml(s.transcript)}</p>
                      </div>
                      <div class="text-right shrink-0 font-mono text-xs">
                        <span class="text-cyan-300 font-bold">${s.confidenceScore}</span>
                        <span class="text-slate-500"> · ${s.wpm} WPM</span>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
                : `<p class="text-sm text-slate-400">No Confidence Lab runs saved yet. Complete one 30-second challenge to start your trail!</p>`
            }
          </div>

          <div class="glass-surface rounded-2xl p-6 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-xl text-white">Verified Certificate Wallet</h2>
              <button type="button" data-dash-nav="wrapped" class="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
                Verify ID
              </button>
            </div>
            <div class="space-y-2">
              ${certificates
                .slice(0, 3)
                .map(
                  (c) => `
                <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <p class="text-xs font-semibold text-white">${escapeHtml(c.title)}</p>
                    <p class="text-[11px] font-mono text-slate-400">${escapeHtml(c.uniqueCode)} · ${escapeHtml(c.recipientName)}</p>
                  </div>
                  <span class="text-[10px] font-mono text-emerald-300 uppercase">Verified</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#use-shield-btn')?.addEventListener('click', async () => {
    store.toggleComebackShield();
    const s = store.getState();
    if (s.firebaseUser) {
      try {
        await updateUserProgress(s.firebaseUser.uid, {
          comebackShieldsLeft: s.profile.comebackShieldsLeft,
          streakWeeks: s.profile.streakWeeks,
        });
      } catch {
        // Handled
      }
    }
  });

  container.querySelectorAll<HTMLElement>('[data-constellation-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      store.setView(el.dataset.constellationNav as ViewId);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dash-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setView(btn.dataset.dashNav as ViewId);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-complete-mission]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.completeMission;
      if (!id) return;
      const done = store.completeWeeklyMission(id);
      if (done) {
        store.pushToast('Mission Completed!', 'Spark XP added to your Constellation.', 'success');
        const s = store.getState();
        if (s.firebaseUser) {
          try {
            await updateUserProgress(s.firebaseUser.uid, {
              sparkXp: s.profile.sparkXp,
              sparkLevel: s.profile.sparkLevel,
            });
          } catch {
            // Handled
          }
        }
      }
    });
  });

  container.querySelector('#dash-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const displayName = String(fd.get('displayName') || '').trim();
    const city = String(fd.get('city') || '').trim();
    const college = String(fd.get('college') || '').trim();
    const current = store.getState();
    store.setProfile({ ...current.profile, displayName, city, college });
    if (current.firebaseUser) {
      try {
        await updateUserProgress(current.firebaseUser.uid, { displayName, city, college });
      } catch {
        // Handled
      }
    }
    store.pushToast('Profile Updated', `${displayName} · ${city}`, 'success');
  });
}
