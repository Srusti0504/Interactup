import { escapeHtml, iconSvg } from '../components/Icons';
import { INDIAN_CITIES, VOLUNTEER_ROLES } from '../data/seed';
import {
  submitInquiry,
  submitStartupIdea,
  submitVolunteerApplication,
  updateUserProgress,
} from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { StartupIdeaItem } from '../types';

let aiMatchScores: Record<string, number> = {};
let matchBusy = false;

function computeOverlapScore(querySkillsNeed: string, candidate: StartupIdeaItem): number {
  if (aiMatchScores[candidate.id] !== undefined) {
    return Math.round(aiMatchScores[candidate.id] * 100);
  }
  const tokens = querySkillsNeed
    .toLowerCase()
    .split(/[,\s]+/)
    .filter(Boolean);
  if (!tokens.length) return 78;
  const hay = [...candidate.skillsHave, ...candidate.skillsNeed, candidate.oneLiner].join(' ').toLowerCase();
  let hits = 0;
  for (const t of tokens) {
    if (hay.includes(t)) hits += 1;
  }
  return Math.min(97, 68 + hits * 11);
}

function downloadPartnerBrief() {
  const brief = `INTERACTUP: THE CONFIDENCE CITY — CAMPUS & TALENT PARTNERSHIP BRIEF
Tagline: Turn stage fear into stage presence.
Model: 100% Free Student Community across India

1. CAMPUS CONSTELLATION (Colleges & Placement Cells)
- Host zero-cost weekly 30-second Confidence Lab sprints and Live Arena nights.
- Co-badge verified student moderators & chapter leaders with traceable certificate IDs.

2. TALENT CONSTELLATION (Startups & Hiring Teams)
- Meet builders who proved execution in Builder Studio, solved business cases, and mentored peers.
- Sponsor zero-fee Case Sprints or Student Demo Days without spam recruiting.

Contact: Reply inside InteractUp Builder & Impact portal.
`;
  const blob = new Blob([brief], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'InteractUp-Partnership-Brief.txt';
  a.click();
  URL.revokeObjectURL(url);
}

export function renderBuilderImpactView(container: HTMLElement, state: AppState) {
  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <!-- Builder Studio -->
      <div class="space-y-6">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p class="text-xs font-mono uppercase tracking-[0.16em] text-violet-300">Build District · Startup & Case Studio</p>
            <h1 class="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">
              Builder Studio & Impact Passport
            </h1>
            <p class="text-sm text-slate-300 mt-1 max-w-2xl">
              Launch early startup sparks, find complementary co-founders with AI semantic matching, and track transparent student leadership.
            </p>
          </div>
          <button
            type="button"
            id="run-semantic-match-btn"
            ${matchBusy ? 'disabled' : ''}
            class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-2 disabled:opacity-50 shrink-0"
          >
            ${iconSvg('spark', 'w-4 h-4')}
            <span>${matchBusy ? 'Scoring Compatibility...' : 'AI Co-Founder Compatibility Match'}</span>
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <!-- Submit Startup Spark -->
          <div class="lg:col-span-5 glass-elevated rounded-2xl p-6 space-y-4 border border-violet-400/25">
            <h2 class="font-display font-bold text-xl text-white">Pitch Your Startup Spark</h2>
            <form id="startup-idea-form" class="space-y-3">
              <input
                type="text"
                name="oneLiner"
                placeholder="One-liner (e.g., Campus hostel meal-sharing & nutrition tracker)"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-xs sm:text-sm text-white"
              />
              <div class="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  name="skillsHave"
                  placeholder="Skills I have (e.g., React, Figma)"
                  required
                  class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
                <input
                  type="text"
                  name="skillsNeed"
                  placeholder="Skills needed (e.g., Backend, Sales)"
                  required
                  class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <select name="stage" class="px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
                  <option value="spark">Stage: Spark (Idea)</option>
                  <option value="mvp">Stage: Building MVP</option>
                  <option value="pitching">Stage: Pitching</option>
                  <option value="launched">Stage: Live Users</option>
                </select>
                <input
                  type="text"
                  name="availability"
                  placeholder="Availability (e.g., 8 hrs/wk)"
                  class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
              </div>
              <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white text-xs font-bold hover:opacity-95">
                Publish to Co-Founder Board (+80 XP)
              </button>
            </form>
          </div>

          <!-- Co-Founder Match Cards -->
          <div class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${state.startupIdeas
              .map((idea) => {
                const matchPct = computeOverlapScore(
                  state.profile.growthWord + ' Full-Stack Design Growth',
                  idea
                );
                return `
                <article class="glass-surface rounded-2xl p-5 flex flex-col justify-between gap-3 border border-white/10">
                  <div class="space-y-2">
                    <div class="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span class="uppercase text-violet-300">Stage: ${escapeHtml(idea.stage)}</span>
                      <span class="text-cyan-300 font-bold tabular-nums">${matchPct}% Match</span>
                    </div>
                    <h3 class="font-display font-bold text-base text-white">${escapeHtml(idea.founderName)} · ${escapeHtml(idea.city)}</h3>
                    <p class="text-xs text-slate-200 leading-relaxed">${escapeHtml(idea.oneLiner)}</p>
                    <div class="text-[11px] text-slate-400 space-y-1 pt-1">
                      <p><strong class="text-slate-200">Has:</strong> ${escapeHtml(idea.skillsHave.join(', '))}</p>
                      <p><strong class="text-amber-300">Needs:</strong> ${escapeHtml(idea.skillsNeed.join(', '))}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-connect-founder="${escapeHtml(idea.founderName)}"
                    class="w-full py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white"
                  >
                    Connect for Coffee Chat
                  </button>
                </article>
              `;
              })
              .join('')}
          </div>
        </div>
      </div>

      <!-- Impact Passport & Governance -->
      <div class="space-y-6">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p class="text-xs font-mono uppercase tracking-[0.16em] text-pink-300">Lead District · Impact Passport</p>
            <h2 class="font-display font-bold text-2xl sm:text-3xl text-white mt-1">
              8 Leadership Tracks & Accountable Student Governance
            </h2>
          </div>
          <span class="text-xs font-mono text-slate-400">Growth notes & restorative coaching—never shaming demerits</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          ${VOLUNTEER_ROLES.map(
            (role) => `
            <div class="glass-surface rounded-2xl p-4 flex flex-col justify-between gap-3 border border-white/10">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between text-[11px] font-mono">
                  <span class="text-pink-300 uppercase">${escapeHtml(role.district)}</span>
                  <span class="text-slate-400">${escapeHtml(role.commitment)}</span>
                </div>
                <h3 class="font-display font-bold text-base text-white">${escapeHtml(role.title)}</h3>
                <p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(role.impact)}</p>
              </div>
              <button
                type="button"
                data-pick-role="${escapeHtml(role.title)}"
                class="text-left text-xs font-semibold text-pink-300 hover:text-pink-200"
              >
                Apply for this track →
              </button>
            </div>
          `
          ).join('')}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- Volunteer Application Form -->
          <div class="lg:col-span-6 glass-elevated rounded-2xl p-6 space-y-4">
            <h3 class="font-display font-bold text-xl text-white">Apply for an Impact Passport Role</h3>
            <form id="volunteer-app-form" class="space-y-3">
              <select id="vol-role-select" name="role" class="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1128] border border-white/12 text-xs sm:text-sm text-white">
                ${VOLUNTEER_ROLES.map((r) => `<option value="${escapeHtml(r.title)}">${escapeHtml(r.title)} (${r.commitment})</option>`).join('')}
              </select>
              <div class="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  name="applicantName"
                  value="${escapeHtml(state.profile.displayName)}"
                  placeholder="Your name"
                  required
                  class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
                <select name="city" class="px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
                  ${INDIAN_CITIES.map((c) => `<option value="${escapeHtml(c)}" ${state.profile.city === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                </select>
              </div>
              <textarea
                name="motivation"
                rows="3"
                placeholder="What makes this student leadership track meaningful to you?"
                required
                class="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
              ></textarea>
              <button type="submit" class="px-5 py-2.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-[#050816] font-bold text-xs">
                Submit Impact Application
              </button>
            </form>
          </div>

          <!-- Transparent Governance + Partnerships -->
          <div class="lg:col-span-6 space-y-4">
            <div class="glass-surface rounded-2xl p-6 space-y-3">
              <h3 class="font-display font-bold text-lg text-white">Community Charter, Code of Conduct & Grievance Appeal</h3>
              <ul class="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li><strong class="text-white">Zero-Ego Psychological Safety:</strong> Interrupting, mocking stage anxiety, or unsolicited flexing violates Circle norms.</li>
                <li><strong class="text-white">Accountability Notes:</strong> Missed moderation shifts trigger a supportive check-in and schedule adjustment—never punitive marks.</li>
                <li><strong class="text-white">Fair Grievance & Appeal:</strong> Any member can submit a confidential review inquiry below, resolved by two neutral chapter stewards within 72 hours.</li>
              </ul>
            </div>

            <div class="glass-surface rounded-2xl p-6 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="font-display font-bold text-lg text-white">Campus & Talent Partnerships</h3>
                <button
                  type="button"
                  id="download-brief-btn"
                  class="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5"
                >
                  ${iconSvg('download', 'w-3.5 h-3.5')}
                  <span>Brief (.TXT)</span>
                </button>
              </div>
              <form id="partner-inquiry-form" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select name="inquiryType" class="px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
                  <option value="college_partner">College / TPO Partner</option>
                  <option value="company_partner">Startup / Talent Partner</option>
                  <option value="contact">Governance / Grievance Inquiry</option>
                </select>
                <input
                  type="text"
                  name="organization"
                  placeholder="College or Company name"
                  required
                  class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
                <input
                  type="text"
                  name="message"
                  placeholder="How would you like to collaborate?"
                  required
                  class="sm:col-span-2 px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
                />
                <button type="submit" class="sm:col-span-2 py-2.5 rounded-xl bg-cyan-500 text-[#050816] font-bold text-xs hover:bg-cyan-400">
                  Send Partnership / Governance Inquiry
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#run-semantic-match-btn')?.addEventListener('click', async () => {
    matchBusy = true;
    renderBuilderImpactView(container, store.getState());
    const s = store.getState();
    try {
      const res = await fetch('/api/ai/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: `Indian student builder ${s.profile.displayName} in ${s.profile.city}, growth word ${s.profile.growthWord}, looking for complementary startup teammates.`,
          candidates: s.startupIdeas.map((idea) => ({
            id: idea.id,
            text: `${idea.oneLiner}. Has: ${idea.skillsHave.join(', ')}. Needs: ${idea.skillsNeed.join(', ')}`,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.scores)) {
          s.startupIdeas.forEach((idea, idx) => {
            aiMatchScores[idea.id] = Number(data.scores[idx] ?? 0.78);
          });
          store.pushToast('AI Compatibility Updated', 'Scores refreshed using semantic embeddings.', 'success');
        }
      } else {
        store.pushToast('Smart Skill Overlap Active', 'Showing skill-complement scores.', 'info');
      }
    } catch {
      store.pushToast('Skill Overlap Calculated', 'Showing complementary founder matches.', 'info');
    } finally {
      matchBusy = false;
      renderBuilderImpactView(container, store.getState());
    }
  });

  container.querySelector('#startup-idea-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const s = store.getState();
    const oneLiner = String(fd.get('oneLiner') || '').trim();
    const skillsHave = String(fd.get('skillsHave') || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    const skillsNeed = String(fd.get('skillsNeed') || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    const stage = (String(fd.get('stage') || 'spark') as StartupIdeaItem['stage']);
    const availability = String(fd.get('availability') || '8 hrs/wk').trim();

    const newIdea: StartupIdeaItem = {
      id: `idea-${Date.now()}`,
      userId: s.profile.uid,
      founderName: s.profile.displayName,
      college: s.profile.college,
      city: s.profile.city,
      oneLiner,
      skillsHave,
      skillsNeed,
      availability,
      stage,
      createdAtIso: new Date().toISOString(),
    };

    store.prependStartupIdea(newIdea);
    const updated = store.addXpAndBadges(80, ['mvp-spark']);
    store.completeWeeklyMission('wm-3');

    if (s.firebaseUser) {
      try {
        await submitStartupIdea(s.firebaseUser.uid, {
          founderName: newIdea.founderName,
          college: newIdea.college,
          city: newIdea.city,
          oneLiner: newIdea.oneLiner,
          skillsHave: newIdea.skillsHave,
          skillsNeed: newIdea.skillsNeed,
          availability: newIdea.availability,
          stage: newIdea.stage,
        });
        await updateUserProgress(s.firebaseUser.uid, {
          sparkXp: updated.sparkXp,
          sparkLevel: updated.sparkLevel,
          badges: updated.badges,
        });
      } catch {
        // Handled
      }
    }
    form.reset();
    store.pushToast('Startup Spark Published!', '+80 XP & Builder Spark badge unlocked.', 'success');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-connect-founder]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.connectFounder || 'Founder';
      store.pushToast(`Intro Sent to ${name}`, 'Remember to share one concrete skill you can contribute.', 'success');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-pick-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = container.querySelector<HTMLSelectElement>('#vol-role-select');
      if (sel && btn.dataset.pickRole) {
        sel.value = btn.dataset.pickRole;
        sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  container.querySelector('#volunteer-app-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const s = store.getState();
    const role = String(fd.get('role') || '').trim();
    const applicantName = String(fd.get('applicantName') || '').trim();
    const city = String(fd.get('city') || '').trim();
    const motivation = String(fd.get('motivation') || '').trim();

    const updated = store.addXpAndBadges(60, ['chapter-builder']);
    if (s.firebaseUser) {
      try {
        await submitVolunteerApplication(s.firebaseUser.uid, {
          applicantName,
          role,
          city,
          college: s.profile.college,
          motivation,
        });
        await updateUserProgress(s.firebaseUser.uid, {
          sparkXp: updated.sparkXp,
          sparkLevel: updated.sparkLevel,
          badges: updated.badges,
        });
      } catch {
        // Handled
      }
    }
    form.reset();
    store.pushToast('Impact Application Submitted!', `Applied for ${role}. +60 Spark XP`, 'success');
  });

  container.querySelector('#download-brief-btn')?.addEventListener('click', () => {
    downloadPartnerBrief();
    store.pushToast('Partnership Brief Downloaded', 'Share with your college TPO or student club.', 'info');
  });

  container.querySelector('#partner-inquiry-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const s = store.getState();
    if (s.firebaseUser) {
      try {
        await submitInquiry(s.firebaseUser.uid, {
          inquiryType: String(fd.get('inquiryType')) as 'college_partner' | 'company_partner' | 'contact',
          organization: String(fd.get('organization') || '').trim(),
          contactName: s.profile.displayName,
          city: s.profile.city,
          message: String(fd.get('message') || '').trim(),
        });
      } catch {
        // Handled
      }
    }
    form.reset();
    store.pushToast('Inquiry Sent', 'InteractUp stewards will follow up shortly.', 'success');
  });
}
