import { escapeHtml, iconSvg } from '../components/Icons';
import {
  adminCreateEvent,
  adminIssueCertificate,
  adminPublishAnnouncement,
  adminUpdateDocStatus,
  fetchAdminDashboardData,
  fetchAnnouncements,
  fetchEvents,
} from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type {
  CircleRequestItem,
  DistrictId,
  InquiryItem,
  VolunteerApplicationItem,
} from '../types';

let adminCache: {
  loaded: boolean;
  users: Record<string, unknown>[];
  circleRequests: CircleRequestItem[];
  volunteerApplications: VolunteerApplicationItem[];
  inquiries: InquiryItem[];
} = {
  loaded: false,
  users: [],
  circleRequests: [],
  volunteerApplications: [],
  inquiries: [],
};

async function loadAdminData(container: HTMLElement) {
  try {
    const res = await fetchAdminDashboardData();
    adminCache = { loaded: true, ...res };
    renderAdminView(container, store.getState());
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load admin metrics.';
    store.pushToast('Admin Load Notice', msg, 'warning');
  }
}

export function renderAdminView(container: HTMLElement, state: AppState) {
  if (!state.isAdmin) {
    container.innerHTML = `
      <section class="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div class="glass-elevated rounded-3xl p-8 text-center space-y-4 border border-rose-400/30">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 text-rose-300 flex items-center justify-center">
            ${iconSvg('shield', 'w-6 h-6')}
          </div>
          <h1 class="font-display font-bold text-2xl text-white">Steward & Admin Access Required</h1>
          <p class="text-sm text-slate-300">
            This governance console is restricted to verified InteractUp admins. Sign in with an authorized Google account to review chapter requests, issue verified certificates, and publish announcements.
          </p>
        </div>
      </section>
    `;
    return;
  }

  if (!adminCache.loaded) {
    container.innerHTML = `
      <section class="max-w-7xl mx-auto px-4 sm:px-6 py-12 text-sm font-mono text-cyan-300">
        Loading Confidence City Admin Console...
      </section>
    `;
    void loadAdminData(container);
    return;
  }

  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.16em] text-cyan-300">Verified Governance Console</p>
          <h1 class="font-display font-extrabold text-3xl text-white mt-1">Confidence City Admin</h1>
        </div>
        <button
          type="button"
          id="admin-refresh-btn"
          class="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white"
        >
          Refresh Live Data
        </button>
      </div>

      <!-- Analytics KPI Row -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="glass-surface rounded-2xl p-4">
          <p class="text-[11px] font-mono text-slate-400">REGISTERED SPARKS</p>
          <p class="font-display font-bold text-2xl text-white mt-1 tabular-nums">${adminCache.users.length}</p>
        </div>
        <div class="glass-surface rounded-2xl p-4">
          <p class="text-[11px] font-mono text-slate-400">CIRCLE / CHAPTER REQUESTS</p>
          <p class="font-display font-bold text-2xl text-cyan-300 mt-1 tabular-nums">${adminCache.circleRequests.length}</p>
        </div>
        <div class="glass-surface rounded-2xl p-4">
          <p class="text-[11px] font-mono text-slate-400">VOLUNTEER APPLICATIONS</p>
          <p class="font-display font-bold text-2xl text-pink-300 mt-1 tabular-nums">${adminCache.volunteerApplications.length}</p>
        </div>
        <div class="glass-surface rounded-2xl p-4">
          <p class="text-[11px] font-mono text-slate-400">PARTNER INQUIRIES</p>
          <p class="font-display font-bold text-2xl text-amber-300 mt-1 tabular-nums">${adminCache.inquiries.length}</p>
        </div>
      </div>

      <!-- Creation Actions: Announcements + Events + Certificates -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <!-- Publish Announcement -->
        <form id="admin-announcement-form" class="glass-elevated rounded-2xl p-5 space-y-3">
          <h2 class="font-display font-bold text-lg text-white">Publish Announcement</h2>
          <input type="text" name="title" placeholder="Headline" required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          <select name="district" class="w-full px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
            <option value="all">All Districts</option>
            <option value="speak">Speak</option>
            <option value="connect">Connect</option>
            <option value="build">Build</option>
            <option value="lead">Lead</option>
          </select>
          <textarea name="body" rows="2" placeholder="Announcement message..." required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white"></textarea>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-cyan-500 text-[#050816] font-bold text-xs">Publish</button>
        </form>

        <!-- Create Live Arena Event -->
        <form id="admin-event-form" class="glass-elevated rounded-2xl p-5 space-y-3">
          <h2 class="font-display font-bold text-lg text-white">Create Live Arena Event</h2>
          <input type="text" name="title" placeholder="Event title" required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          <div class="grid grid-cols-2 gap-2">
            <input type="text" name="city" value="Online" placeholder="City" required class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
            <input type="number" name="seatsTotal" value="80" min="5" placeholder="Seats" required class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          </div>
          <input type="text" name="speakerName" placeholder="Speaker / Facilitator" required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          <button type="submit" class="w-full py-2.5 rounded-xl bg-amber-400 text-[#050816] font-bold text-xs">Create Event</button>
        </form>

        <!-- Issue Verified Certificate -->
        <form id="admin-cert-form" class="glass-elevated rounded-2xl p-5 space-y-3">
          <h2 class="font-display font-bold text-lg text-white">Issue Verified Certificate</h2>
          <input type="text" name="recipientName" placeholder="Recipient full name" required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          <input type="text" name="title" placeholder="Achievement title" required class="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs text-white" />
          <div class="grid grid-cols-2 gap-2">
            <select name="district" class="px-3 py-2 rounded-xl bg-[#0B1128] border border-white/12 text-xs text-white">
              <option value="speak">Speak</option>
              <option value="connect">Connect</option>
              <option value="build">Build</option>
              <option value="lead">Lead</option>
            </select>
            <input type="text" name="userId" value="${escapeHtml(state.profile.uid)}" placeholder="Recipient UID" required class="px-3 py-2 rounded-xl bg-white/5 border border-white/12 text-xs font-mono text-white" />
          </div>
          <button type="submit" class="w-full py-2.5 rounded-xl bg-emerald-400 text-[#050816] font-bold text-xs">Issue Certificate</button>
        </form>
      </div>

      <!-- Review Queues -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="glass-surface rounded-2xl p-5 space-y-3">
          <h3 class="font-display font-bold text-base text-white">Circle & Chapter Requests</h3>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            ${
              adminCache.circleRequests.length
                ? adminCache.circleRequests
                    .map(
                      (r) => `
                  <div class="p-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1">
                    <div class="flex justify-between font-mono text-[11px]">
                      <span class="text-cyan-300">${escapeHtml(r.requestType)}</span>
                      <span class="text-amber-300">${escapeHtml(r.status)}</span>
                    </div>
                    <p class="font-semibold text-white">${escapeHtml(r.targetName)} (${escapeHtml(r.city)})</p>
                    <button type="button" data-approve-col="circleRequests" data-approve-id="${r.id}" class="text-[11px] font-semibold text-emerald-300 hover:underline">
                      Mark Approved
                    </button>
                  </div>
                `
                    )
                    .join('')
                : '<p class="text-xs text-slate-400">Queue is clear.</p>'
            }
          </div>
        </div>

        <div class="glass-surface rounded-2xl p-5 space-y-3">
          <h3 class="font-display font-bold text-base text-white">Volunteer Applications</h3>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            ${
              adminCache.volunteerApplications.length
                ? adminCache.volunteerApplications
                    .map(
                      (v) => `
                  <div class="p-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1">
                    <div class="flex justify-between font-mono text-[11px]">
                      <span class="text-pink-300">${escapeHtml(v.role)}</span>
                      <span class="text-amber-300">${escapeHtml(v.status)}</span>
                    </div>
                    <p class="font-semibold text-white">${escapeHtml(v.applicantName)} · ${escapeHtml(v.city)}</p>
                    <button type="button" data-approve-col="volunteerApplications" data-approve-id="${v.id}" class="text-[11px] font-semibold text-emerald-300 hover:underline">
                      Approve Track
                    </button>
                  </div>
                `
                    )
                    .join('')
                : '<p class="text-xs text-slate-400">Queue is clear.</p>'
            }
          </div>
        </div>

        <div class="glass-surface rounded-2xl p-5 space-y-3">
          <h3 class="font-display font-bold text-base text-white">Partnership & Contact Inquiries</h3>
          <div class="space-y-2 max-h-64 overflow-y-auto">
            ${
              adminCache.inquiries.length
                ? adminCache.inquiries
                    .map(
                      (q) => `
                  <div class="p-3 rounded-xl bg-white/5 border border-white/10 text-xs space-y-1">
                    <div class="flex justify-between font-mono text-[11px]">
                      <span class="text-amber-300">${escapeHtml(q.inquiryType)}</span>
                      <span class="text-slate-400">${escapeHtml(q.status)}</span>
                    </div>
                    <p class="font-semibold text-white">${escapeHtml(q.contactName)} ${q.organization ? `(${escapeHtml(q.organization)})` : ''}</p>
                    <p class="text-slate-300">${escapeHtml(q.message)}</p>
                    <button type="button" data-approve-col="inquiries" data-approve-id="${q.id}" class="text-[11px] font-semibold text-emerald-300 hover:underline">
                      Mark Reviewed
                    </button>
                  </div>
                `
                    )
                    .join('')
                : '<p class="text-xs text-slate-400">No new inquiries.</p>'
            }
          </div>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#admin-refresh-btn')?.addEventListener('click', () => {
    adminCache.loaded = false;
    void loadAdminData(container);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-approve-col]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const col = btn.dataset.approveCol as 'circleRequests' | 'volunteerApplications' | 'inquiries';
      const id = btn.dataset.approveId || '';
      const nextStatus = col === 'inquiries' ? 'reviewed' : 'approved';
      await adminUpdateDocStatus(col, id, nextStatus);
      store.pushToast('Updated', `${col} entry marked ${nextStatus}.`, 'success');
      void loadAdminData(container);
    });
  });

  container.querySelector('#admin-announcement-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    await adminPublishAnnouncement(
      state.profile.uid,
      String(fd.get('title') || ''),
      String(fd.get('body') || ''),
      String(fd.get('district') || 'all') as 'all' | DistrictId
    );
    const updated = await fetchAnnouncements();
    store.setAnnouncements(updated);
    form.reset();
    store.pushToast('Announcement Published', 'Live inside the notification bell.', 'success');
  });

  container.querySelector('#admin-event-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const seatsTotal = Number(fd.get('seatsTotal') || 80);
    await adminCreateEvent(state.profile.uid, {
      title: String(fd.get('title') || ''),
      eventType: 'Speaking Arena',
      city: String(fd.get('city') || 'Online'),
      format: 'online',
      skill: 'Public Speaking',
      dateIso: new Date(Date.now() + 5 * 86400000).toISOString(),
      seatsTotal,
      seatsRemaining: seatsTotal,
      speakerName: String(fd.get('speakerName') || ''),
      description: 'Community-led InteractUp Live Arena session.',
    });
    const events = await fetchEvents();
    if (events.length) store.setEvents(events);
    form.reset();
    store.pushToast('Live Arena Event Created', 'Now visible in Circles & Arena.', 'success');
  });

  container.querySelector('#admin-cert-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const code = `IU-2026-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    await adminIssueCertificate({
      uniqueCode: code,
      userId: String(fd.get('userId') || state.profile.uid),
      recipientName: String(fd.get('recipientName') || ''),
      title: String(fd.get('title') || ''),
      district: String(fd.get('district') || 'lead') as DistrictId,
      role: 'Verified Community Builder',
      issuedBy: 'InteractUp Admin Council',
    });
    form.reset();
    store.pushToast('Certificate Issued', `Verification Code: ${code}`, 'success');
  });
}
