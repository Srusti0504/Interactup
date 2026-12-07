import { escapeHtml, iconSvg } from '../components/Icons';
import { SAMPLE_CERTIFICATES } from '../data/seed';
import { updateUserProgress, verifyCertificateByCode } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { CertificateItem } from '../types';

let generatedLinkedInPost = '';
let linkedinBusy = false;
let verifyResult: CertificateItem | null | undefined = undefined;
let verifyQueryCode = '';

function downloadWrappedCardPng(state: AppState) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 900, 1120);
  grad.addColorStop(0, '#050816');
  grad.addColorStop(0.5, '#12123A');
  grad.addColorStop(1, '#081C2E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 1120);

  // Decorative constellation rings
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(690, 220, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.3)';
  ctx.beginPath();
  ctx.arc(200, 880, 190, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#22D3EE';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('INTERACTUP · CONFIDENCE WRAPPED 2026', 64, 96);

  ctx.fillStyle = '#F4F6FB';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(state.profile.displayName, 64, 190);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '28px sans-serif';
  ctx.fillText(`${state.profile.college} · ${state.profile.city}`, 64, 240);

  const totalRuns = Math.max(1, state.practiceHistory.length);
  const avgConfidence = state.practiceHistory.length
    ? Math.round(
        state.practiceHistory.reduce((acc, s) => acc + s.confidenceScore, 0) /
          state.practiceHistory.length
      )
    : 82;

  const stats = [
    { label: 'SPARK LEVEL', val: `Lv.${state.profile.sparkLevel} (${state.profile.sparkXp} XP)` },
    { label: 'CONFIDENCE RUNS', val: `${totalRuns} Sessions` },
    { label: 'AVG CONFIDENCE', val: `${avgConfidence} / 100` },
    { label: 'BADGES UNLOCKED', val: `${state.profile.badges.length} Badges` },
  ];

  stats.forEach((item, idx) => {
    const y = 330 + idx * 140;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(64, y, 772, 112);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(item.label, 96, y + 42);
    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(item.val, 96, y + 90);
  });

  ctx.fillStyle = '#F472B6';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('GROWTH WORD OF THE SEASON', 64, 935);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText((state.profile.growthWord || 'FEARLESS').toUpperCase(), 64, 1008);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '22px sans-serif';
  ctx.fillText('Turn stage fear into stage presence · interactup.org', 64, 1068);

  const link = document.createElement('a');
  link.download = `InteractUp-Wrapped-${state.profile.displayName.replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function renderWrappedPortfolioView(container: HTMLElement, state: AppState) {
  const runs = state.practiceHistory.length;
  const avgConfidence = runs
    ? Math.round(state.practiceHistory.reduce((acc, r) => acc + r.confidenceScore, 0) / runs)
    : 82;
  const totalMinutes = Math.max(
    1,
    Math.round(state.practiceHistory.reduce((acc, r) => acc + r.durationSec, 30) / 60)
  );

  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Confidence Wrapped Card -->
        <div class="lg:col-span-5 glass-elevated rounded-3xl p-6 sm:p-8 border border-amber-400/30 bg-gradient-to-br from-[#0B1128] via-[#131036] to-[#081A2C] space-y-6">
          <div class="flex items-center justify-between">
            <span class="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">Confidence Wrapped</span>
            <span class="text-xs font-mono text-amber-300">2026 Season</span>
          </div>

          <div>
            <h1 class="font-display font-extrabold text-3xl text-white">${escapeHtml(state.profile.displayName)}</h1>
            <p class="text-xs font-mono text-slate-300 mt-1">${escapeHtml(state.profile.college)} · ${escapeHtml(state.profile.city)}</p>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-white/6 p-4 border border-white/10">
              <p class="text-[11px] font-mono text-slate-400">SPARK LEVEL</p>
              <p class="font-display font-bold text-2xl text-amber-300 mt-1 tabular-nums">Lv.${state.profile.sparkLevel}</p>
            </div>
            <div class="rounded-2xl bg-white/6 p-4 border border-white/10">
              <p class="text-[11px] font-mono text-slate-400">MINUTES SPOKEN</p>
              <p class="font-display font-bold text-2xl text-cyan-300 mt-1 tabular-nums">${totalMinutes} min</p>
            </div>
            <div class="rounded-2xl bg-white/6 p-4 border border-white/10">
              <p class="text-[11px] font-mono text-slate-400">AVG CONFIDENCE</p>
              <p class="font-display font-bold text-2xl text-white mt-1 tabular-nums">${avgConfidence}/100</p>
            </div>
            <div class="rounded-2xl bg-white/6 p-4 border border-white/10">
              <p class="text-[11px] font-mono text-slate-400">GROWTH WORD</p>
              <p class="font-display font-bold text-xl text-pink-300 mt-1">${escapeHtml(state.profile.growthWord || 'Fearless')}</p>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              id="download-wrapped-btn"
              class="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-[#050816] font-bold text-xs inline-flex items-center justify-center gap-2 hover:opacity-95"
            >
              ${iconSvg('download', 'w-4 h-4')}
              <span>Download Shareable PNG</span>
            </button>
            <button
              type="button"
              id="copy-wrapped-summary-btn"
              class="py-3 px-4 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              ${iconSvg('share', 'w-4 h-4')}
              <span>Copy Recap</span>
            </button>
          </div>
        </div>

        <!-- LinkedIn Post Generator -->
        <div class="lg:col-span-7 glass-surface rounded-3xl p-6 sm:p-8 space-y-5 border border-white/10">
          <div>
            <p class="text-xs font-mono uppercase tracking-[0.16em] text-violet-300">Credible Storytelling</p>
            <h2 class="font-display font-bold text-2xl text-white mt-1">LinkedIn Post Generator</h2>
            <p class="text-xs text-slate-300 mt-1">
              Turn a Confidence Lab win, Circle facilitation, or Startup pitch into an authentic reflection post.
            </p>
          </div>

          <form id="linkedin-gen-form" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              name="achievement"
              value="Completed the 30-Second Confidence Lab & joined an InteractUp Speaking Circle"
              placeholder="Achievement"
              required
              class="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
            />
            <input
              type="text"
              name="role"
              value="${escapeHtml(state.profile.role === 'student' ? 'Student Builder & Speaker' : state.profile.role)}"
              placeholder="Your role"
              required
              class="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
            />
            <input
              type="text"
              name="skillLearned"
              value="Structured pacing & overcoming stage anxiety"
              placeholder="Key skill learned"
              required
              class="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/12 text-xs text-white"
            />
            <button
              type="submit"
              ${linkedinBusy ? 'disabled' : ''}
              class="sm:col-span-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs disabled:opacity-50"
            >
              ${linkedinBusy ? 'Writing Authentic Reflection...' : 'Generate LinkedIn Post with Gemini'}
            </button>
          </form>

          ${
            generatedLinkedInPost
              ? `
            <div class="space-y-2.5 pt-2">
              <textarea
                id="linkedin-output"
                rows="6"
                class="w-full rounded-xl bg-[#050816]/85 border border-cyan-400/30 p-3.5 text-xs text-slate-100 leading-relaxed"
              >${escapeHtml(generatedLinkedInPost)}</textarea>
              <button
                type="button"
                id="copy-linkedin-btn"
                class="px-4 py-2 rounded-xl bg-cyan-500 text-[#050816] font-bold text-xs hover:bg-cyan-400"
              >
                Copy Post to Clipboard
              </button>
            </div>
          `
              : ''
          }
        </div>
      </div>

      <!-- Certificate Verification Portal -->
      <div class="glass-elevated rounded-3xl p-6 sm:p-8 border border-cyan-400/20 space-y-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p class="text-xs font-mono uppercase tracking-[0.16em] text-emerald-300">Public Portfolio & Verification</p>
            <h2 class="font-display font-bold text-2xl text-white mt-1">Verify an InteractUp Impact Certificate</h2>
            <p class="text-xs text-slate-300 mt-1">
              Colleges and recruiters can verify authentic leadership credentials by entering the certificate ID (sample IDs: <code class="font-mono text-cyan-300">IU-2026-SPK-0101</code> or <code class="font-mono text-cyan-300">IU-2026-BLD-0204</code>).
            </p>
          </div>
          <form id="verify-cert-form" class="flex gap-2 w-full md:w-auto">
            <input
              type="text"
              name="certCode"
              value="${escapeHtml(verifyQueryCode)}"
              placeholder="Enter Certificate ID (e.g., IU-2026-SPK-0101)"
              required
              class="flex-1 md:w-64 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-xs font-mono text-white"
            />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-emerald-400 text-[#050816] font-bold text-xs hover:bg-emerald-300">
              Verify
            </button>
          </form>
        </div>

        ${
          verifyResult !== undefined
            ? verifyResult
              ? `
            <div class="p-5 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="space-y-1">
                <span class="text-xs font-mono text-emerald-300 uppercase">Verified Authentic Credential ✓</span>
                <h3 class="font-display font-bold text-lg text-white">${escapeHtml(verifyResult.title)}</h3>
                <p class="text-xs text-slate-200">
                  Recipient: <strong>${escapeHtml(verifyResult.recipientName)}</strong> · District: ${escapeHtml(verifyResult.district)} · Issued by ${escapeHtml(verifyResult.issuedBy)}
                </p>
              </div>
              <span class="font-mono text-xs px-3 py-1.5 rounded-lg bg-[#050816] text-emerald-300 border border-emerald-400/30">
                ${escapeHtml(verifyResult.uniqueCode)}
              </span>
            </div>
          `
              : `
            <div class="p-4 rounded-2xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-200">
              No certificate found matching “${escapeHtml(verifyQueryCode)}”. Double-check the ID or ask an InteractUp steward.
            </div>
          `
            : ''
        }
      </div>
    </section>
  `;

  container.querySelector('#download-wrapped-btn')?.addEventListener('click', async () => {
    downloadWrappedCardPng(state);
    const updated = store.addXpAndBadges(35, ['story-sharer']);
    store.completeWeeklyMission('wm-4');
    if (state.firebaseUser) {
      try {
        await updateUserProgress(state.firebaseUser.uid, {
          sparkXp: updated.sparkXp,
          sparkLevel: updated.sparkLevel,
          badges: updated.badges,
        });
      } catch {
        // Handled
      }
    }
    store.pushToast('Confidence Wrapped Exported!', 'PNG card downloaded. +35 Spark XP', 'success');
  });

  container.querySelector('#copy-wrapped-summary-btn')?.addEventListener('click', async () => {
    const text = `My InteractUp Confidence Wrapped 2026: Spark Lv.${state.profile.sparkLevel} (${state.profile.sparkXp} XP) · Avg Confidence ${avgConfidence}/100 · Growth Word: ${state.profile.growthWord || 'Fearless'} ✨ #InteractUp #ConfidenceCity`;
    await navigator.clipboard?.writeText(text);
    store.pushToast('Recap Copied!', 'Ready to paste into WhatsApp or Instagram Stories.', 'success');
  });

  container.querySelector('#linkedin-gen-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const achievement = String(fd.get('achievement') || '').trim();
    const role = String(fd.get('role') || '').trim();
    const skillLearned = String(fd.get('skillLearned') || '').trim();

    linkedinBusy = true;
    renderWrappedPortfolioView(container, store.getState());

    try {
      const res = await fetch('/api/ai/linkedin-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: state.profile.displayName,
          city: state.profile.city,
          achievement,
          role,
          eventTitle: 'InteractUp Confidence City',
          skillLearned,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        generatedLinkedInPost = data.post || '';
      } else {
        generatedLinkedInPost = `Stepping out of my comfort zone with InteractUp: The Confidence City (${state.profile.city})!\n\nToday I ${achievement.toLowerCase()} as a ${role}.\n\nKey focus: ${skillLearned}.\n\n• Stage fear shrinks the moment you rehearse in a supportive room.\n• Consistency beats waiting until you "feel ready".\n• Student-led communities make growth free and accessible.\n\n#InteractUp #ConfidenceCity #PublicSpeaking #StudentBuilders`;
      }
      store.completeWeeklyMission('wm-4');
      store.addXpAndBadges(25, ['story-sharer']);
    } finally {
      linkedinBusy = false;
      renderWrappedPortfolioView(container, store.getState());
    }
  });

  container.querySelector('#copy-linkedin-btn')?.addEventListener('click', async () => {
    const box = container.querySelector<HTMLTextAreaElement>('#linkedin-output');
    if (box) {
      await navigator.clipboard?.writeText(box.value);
      store.pushToast('Copied LinkedIn Post', 'Paste directly into your LinkedIn composer.', 'success');
    }
  });

  container.querySelector('#verify-cert-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    verifyQueryCode = String(fd.get('certCode') || '').trim();
    const sampleMatch = SAMPLE_CERTIFICATES.find(
      (c) => c.uniqueCode.toLowerCase() === verifyQueryCode.toLowerCase()
    );
    if (sampleMatch) {
      verifyResult = sampleMatch;
      renderWrappedPortfolioView(container, store.getState());
      return;
    }
    try {
      verifyResult = await verifyCertificateByCode(verifyQueryCode);
    } catch {
      verifyResult = null;
    }
    renderWrappedPortfolioView(container, store.getState());
  });
}
