import campusImg from '../assets/images/campus_constellation_hub_1796663715098.jpg';
import speakerImg from '../assets/images/speaker_showcase_stage_1796663715591.jpg';
import builderImg from '../assets/images/builder_studio_collab_1796663715819.jpg';
import { escapeHtml, iconSvg } from '../components/Icons';
import { DISTRICTS, LIVE_STATS, TESTIMONIALS, TRUST_ATTRIBUTES } from '../data/seed';
import { submitInquiry } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { DistrictId, ViewId } from '../types';

export function renderCityView(container: HTMLElement, state: AppState) {
  const userXp = state.profile.sparkXp;

  container.innerHTML = `
    <!-- Section 1: Hero Over Live 3D Confidence City -->
    <section class="relative min-h-[82vh] flex flex-col justify-between max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12">
      <div class="max-w-3xl space-y-6 pt-4 sm:pt-10">
        <div class="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-cyan-300">
          ${iconSvg('spark', 'w-4 h-4')}
          <span>InteractUp · The Confidence City</span>
        </div>

        <h1 class="font-display font-extrabold text-4xl sm:text-6xl lg:text-7xl tracking-tight leading-[1.03] text-white">
          Your confidence has an address.
        </h1>

        <p class="text-base sm:text-xl text-slate-200/90 max-w-2xl leading-relaxed">
          Enter InteractUp’s Confidence City — a 100% free world where Indian students overcome stage fear, find genuine circles, build startups, and lead with verified impact.
        </p>

        <div class="flex flex-wrap items-center gap-3.5 pt-2">
          <button
            type="button"
            data-city-nav="dashboard"
            class="px-6 py-3.5 rounded-xl bg-gradient-to-r from-violet-600 via-violet-500 to-cyan-500 text-white font-semibold text-sm sm:text-base shadow-[0_0_28px_rgba(139,92,246,0.45)] hover:opacity-95 transition-opacity inline-flex items-center gap-2"
          >
            <span>Enter the Confidence City</span>
            ${iconSvg('arrow-right', 'w-4 h-4')}
          </button>

          <button
            type="button"
            data-city-nav="lab"
            class="px-6 py-3.5 rounded-xl glass-elevated text-white font-semibold text-sm sm:text-base border border-amber-400/40 hover:border-amber-300 transition-colors inline-flex items-center gap-2"
          >
            <span class="text-amber-300">${iconSvg('mic', 'w-4 h-4')}</span>
            <span>Try 30-Second Challenge</span>
          </button>
        </div>

        <!-- Quick 3D Focus Controls -->
        <div class="pt-3">
          <p class="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-400 mb-2">
            Inspect 3D District Beacons (move cursor or tap to focus)
          </p>
          <div class="flex flex-wrap gap-2">
            ${DISTRICTS.map((d) => {
              const active = state.focusedDistrict === d.id;
              return `
                <button
                  type="button"
                  data-focus-district="${d.id}"
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-white/15 text-white border-white/40'
                      : 'bg-[#090F26]/80 text-slate-300 border-white/10 hover:text-white hover:border-white/25'
                  }"
                  style="border-left: 3px solid ${d.accentHex};"
                >
                  ${escapeHtml(d.name)}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- Animated Live Counters + Trust Bar -->
      <div class="mt-12 space-y-5">
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          ${LIVE_STATS.map(
            (stat) => `
            <div class="glass-surface rounded-2xl p-4 sm:p-5">
              <div class="font-display font-bold text-2xl sm:text-3xl text-white tabular-nums" data-count-target="${stat.target}" data-count-suffix="${stat.suffix}">
                ${stat.target.toLocaleString('en-IN')}${stat.suffix}
              </div>
              <div class="text-xs sm:text-sm text-slate-300 mt-1">${escapeHtml(stat.label)}</div>
            </div>
          `
          ).join('')}
        </div>

        <div class="glass-surface rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs font-mono text-slate-300">
          ${TRUST_ATTRIBUTES.map(
            (item) => `<span class="inline-flex items-center gap-1.5"><span class="text-cyan-400">${iconSvg('check', 'w-3.5 h-3.5')}</span>${escapeHtml(item)}</span>`
          ).join('')}
        </div>
      </div>
    </section>

    <!-- Section 2: The Four Explorable Districts -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.16em] text-violet-300">Four Explorable Districts</p>
          <h2 class="font-display font-bold text-3xl sm:text-4xl text-white mt-1">
            Turn stage fear into stage presence.
          </h2>
        </div>
        <p class="text-sm text-slate-300 max-w-md">
          Every Spark unlocks districts step by step—whether you start by speaking for 30 seconds or launching a campus circle.
        </p>
      </div>

      <!-- Swipeable horizontal snap on mobile, 4-column grid on desktop -->
      <div class="flex md:grid md:grid-cols-2 xl:grid-cols-4 gap-4 overflow-x-auto snap-x snap-mandatory pb-2 md:overflow-visible">
        ${DISTRICTS.map((d) => {
          const pct = Math.min(100, Math.round((userXp / d.unlockXp) * 100));
          const unlocked = userXp >= d.unlockXp;
          return `
            <article class="snap-center shrink-0 w-[84vw] sm:w-[340px] md:w-auto glass-elevated rounded-2xl p-6 flex flex-col justify-between gap-5 border border-white/10 hover:border-white/25 transition-colors">
              <div class="space-y-4">
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                    style="background: ${d.accentHex}22; border: 1px solid ${d.accentHex}55; color: ${d.accentHex};"
                  >
                    ${iconSvg(d.iconName, 'w-5 h-5')}
                  </span>
                  <span class="text-[11px] font-mono uppercase tracking-wider" style="color: ${d.accentHex};">
                    ${unlocked ? 'District Lit' : `${pct}% to light`}
                  </span>
                </div>

                <div>
                  <h3 class="font-display font-bold text-xl text-white">${escapeHtml(d.name)}</h3>
                  <p class="text-xs font-mono text-slate-400 mt-0.5">${escapeHtml(d.badgeText)}</p>
                </div>

                <p class="text-sm text-slate-200 leading-relaxed">${escapeHtml(d.promise)}</p>

                <ul class="space-y-2 text-xs text-slate-300">
                  ${d.experiences
                    .map(
                      (exp) => `
                    <li class="flex items-start gap-2">
                      <span class="mt-0.5 shrink-0" style="color: ${d.accentHex};">${iconSvg('check', 'w-3.5 h-3.5')}</span>
                      <span>${escapeHtml(exp)}</span>
                    </li>
                  `
                    )
                    .join('')}
                </ul>
              </div>

              <div class="space-y-3 pt-2 border-t border-white/10">
                <div>
                  <div class="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
                    <span>Unlock Path</span>
                    <span>${Math.min(userXp, d.unlockXp)}/${d.unlockXp} XP</span>
                  </div>
                  <div class="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div class="h-full rounded-full transition-all" style="width: ${pct}%; background: ${d.accentHex};"></div>
                  </div>
                </div>

                <button
                  type="button"
                  data-city-nav="${d.targetView}"
                  data-district-target="${d.id}"
                  class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-white/8 hover:bg-white/15 border border-white/12 flex items-center justify-center gap-2 transition-colors"
                >
                  <span>${escapeHtml(d.ctaLabel)}</span>
                  ${iconSvg('arrow-right', 'w-3.5 h-3.5')}
                </button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>

    <!-- Section 3: Campus & Talent Constellations Showcase -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="glass-surface rounded-2xl overflow-hidden flex flex-col">
          <img
            src="${campusImg}"
            alt="Students gathered in an illuminated Indian campus courtyard circle"
            class="w-full h-48 object-cover"
            referrerpolicy="no-referrer"
          />
          <div class="p-6 flex-1 flex flex-col justify-between space-y-4">
            <div>
              <p class="text-xs font-mono uppercase tracking-wider text-cyan-300">Campus Constellation</p>
              <h3 class="font-display font-bold text-xl text-white mt-1">Bring InteractUp to Your Campus</h3>
              <p class="text-sm text-slate-300 mt-2 leading-relaxed">
                Partner as a college club, placement cell, or student ambassador to host zero-cost speaking & confidence circles.
              </p>
            </div>
            <button
              type="button"
              data-city-nav="community"
              class="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1.5"
            >
              <span>Request a Campus Chapter</span>
              ${iconSvg('arrow-right', 'w-3.5 h-3.5')}
            </button>
          </div>
        </div>

        <div class="glass-surface rounded-2xl overflow-hidden flex flex-col">
          <img
            src="${speakerImg}"
            alt="Student speaker presenting calmly on an illuminated arena stage"
            class="w-full h-48 object-cover"
            referrerpolicy="no-referrer"
          />
          <div class="p-6 flex-1 flex flex-col justify-between space-y-4">
            <div>
              <p class="text-xs font-mono uppercase tracking-wider text-amber-300">Speak & Live Arena</p>
              <h3 class="font-display font-bold text-xl text-white mt-1">From Nervous First Mic to Confident Presence</h3>
              <p class="text-sm text-slate-300 mt-2 leading-relaxed">
                Practice privately in the 30-Second Confidence Lab before stepping into warm, peer-moderated Live Arena showcases.
              </p>
            </div>
            <button
              type="button"
              data-city-nav="lab"
              class="text-xs font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5"
            >
              <span>Start 30s Speaking Run</span>
              ${iconSvg('arrow-right', 'w-3.5 h-3.5')}
            </button>
          </div>
        </div>

        <div class="glass-surface rounded-2xl overflow-hidden flex flex-col">
          <img
            src="${builderImg}"
            alt="Student startup builders collaborating late at night on prototypes"
            class="w-full h-48 object-cover"
            referrerpolicy="no-referrer"
          />
          <div class="p-6 flex-1 flex flex-col justify-between space-y-4">
            <div>
              <p class="text-xs font-mono uppercase tracking-wider text-violet-300">Talent Constellation</p>
              <h3 class="font-display font-bold text-xl text-white mt-1">Verify Real Student Builders & Leaders</h3>
              <p class="text-sm text-slate-300 mt-2 leading-relaxed">
                Discover resilient communicators, workshop hosts, and startup builders backed by verifiable Impact Certificates.
              </p>
            </div>
            <button
              type="button"
              data-city-nav="builder"
              class="text-xs font-semibold text-violet-300 hover:text-violet-200 inline-flex items-center gap-1.5"
            >
              <span>Explore Builder & Talent</span>
              ${iconSvg('arrow-right', 'w-3.5 h-3.5')}
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Section 4: Student Stories (Sample Community Voices) -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div class="flex items-center justify-between gap-4">
        <h2 class="font-display font-bold text-2xl sm:text-3xl text-white">Voices from the City</h2>
        <span class="text-[11px] font-mono text-slate-400">Sample Student Stories</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${TESTIMONIALS.map(
          (t) => `
          <blockquote class="glass-surface rounded-2xl p-6 flex flex-col justify-between gap-4">
            <p class="text-sm text-slate-200 leading-relaxed">“${escapeHtml(t.quote)}”</p>
            <footer>
              <p class="text-sm font-semibold text-white">${escapeHtml(t.name)}</p>
              <p class="text-xs font-mono text-cyan-300">${escapeHtml(t.meta)}</p>
            </footer>
          </blockquote>
        `
        ).join('')}
      </div>
    </section>

    <!-- Section 5: Final CTA & Community QR -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6">
      <div class="glass-elevated rounded-3xl p-6 sm:p-10 border border-violet-400/25 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-8 space-y-4">
          <p class="text-xs font-mono uppercase tracking-[0.18em] text-amber-300">Zero Fees · Open Doors</p>
          <h2 class="font-display font-extrabold text-3xl sm:text-5xl text-white leading-tight">
            Your voice matters. Your city is waiting.
          </h2>
          <p class="text-sm sm:text-base text-slate-300 max-w-xl">
            Start with one 30-second Confidence Lab run today, or join our pan-India student WhatsApp circle for weekly prompts and live speaking rooms.
          </p>
          <form id="hero-final-email" class="flex flex-col sm:flex-row gap-2.5 max-w-lg pt-2">
            <input
              type="text"
              name="studentName"
              placeholder="Your name & city"
              required
              class="px-4 py-3 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder:text-slate-400 flex-1"
            />
            <button
              type="submit"
              class="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-[#050816] font-bold text-sm hover:opacity-95 whitespace-nowrap"
            >
              Light My Spark
            </button>
          </form>
        </div>

        <div class="lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-2xl bg-[#070B1E]/90 border border-white/10 text-center space-y-3">
          <div class="w-28 h-28 rounded-xl bg-white p-2 flex items-center justify-center" aria-label="WhatsApp Community QR Placeholder">
            <svg viewBox="0 0 100 100" class="w-full h-full text-[#050816]" fill="currentColor" aria-hidden="true">
              <rect x="6" y="6" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="6"/>
              <rect x="14" y="14" width="12" height="12"/>
              <rect x="66" y="6" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="6"/>
              <rect x="74" y="14" width="12" height="12"/>
              <rect x="6" y="66" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="6"/>
              <rect x="14" y="74" width="12" height="12"/>
              <rect x="44" y="14" width="10" height="10"/>
              <rect x="44" y="34" width="12" height="12"/>
              <rect x="44" y="56" width="10" height="10"/>
              <rect x="66" y="48" width="12" height="12"/>
              <rect x="82" y="66" width="12" height="12"/>
              <rect x="64" y="78" width="14" height="14"/>
            </svg>
          </div>
          <div>
            <p class="text-xs font-semibold text-white">WhatsApp Campus Circle</p>
            <p class="text-[11px] font-mono text-slate-400">Weekly speaking prompts & events</p>
          </div>
        </div>
      </div>
    </section>
  `;

  // Animate counters subtly on mount
  container.querySelectorAll<HTMLElement>('[data-count-target]').forEach((el) => {
    const target = Number(el.dataset.countTarget || 0);
    const suffix = el.dataset.countSuffix || '';
    const duration = 700;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const val = Math.round(target * (1 - Math.pow(1 - p, 3)));
      el.textContent = `${val.toLocaleString('en-IN')}${suffix}`;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-city-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.cityNav as ViewId;
      const dist = (btn.dataset.districtTarget as DistrictId | undefined) ?? null;
      store.setView(view, dist);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-focus-district]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.focusDistrict as DistrictId;
      const next = state.focusedDistrict === id ? null : id;
      store.setFocusedDistrict(next);
      const info = DISTRICTS.find((d) => d.id === id);
      if (info && next) store.pushToast(info.name, info.promise, 'info');
    });
  });

  container.querySelector('#hero-final-email')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const nameCity = String(fd.get('studentName') || '').trim();
    const user = store.getState().firebaseUser;
    if (user) {
      try {
        await submitInquiry(user.uid, {
          inquiryType: 'contact',
          contactName: nameCity,
          city: store.getState().profile.city,
          message: 'Opted into Confidence City Spark Launch.',
        });
      } catch {
        // Handled cleanly
      }
    }
    store.setProfile({
      ...store.getState().profile,
      displayName: nameCity.split(',')[0].trim() || store.getState().profile.displayName,
    });
    store.pushToast('Spark Ignited!', 'Launching your Confidence Lab first run.', 'success');
    store.setView('lab');
  });
}
