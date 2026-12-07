import { escapeHtml, iconSvg } from '../components/Icons';
import { CONFIDENCE_MISSIONS } from '../data/seed';
import { savePracticeSession, updateUserProgress } from '../lib/firebase';
import { store, type AppState } from '../state/store';
import type { ConfidenceReport, PracticeSessionRecord } from '../types';

const FILLER_WORDS = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'you know', 'so yeah'];

interface LabControllerState {
  missionId: string;
  promptIndex: number;
  durationSec: 30 | 60 | 180;
  inputMode: 'voice' | 'text';
  recording: boolean;
  elapsedSec: number;
  transcript: string;
  textDraft: string;
  pauseCount: number;
  lastWordAt: number;
  analyzing: boolean;
  latestResult: PracticeSessionRecord | null;
  previousResult: PracticeSessionRecord | null;
  micError: string;
}

const labState: LabControllerState = {
  missionId: CONFIDENCE_MISSIONS[0].id,
  promptIndex: 0,
  durationSec: 30,
  inputMode: 'voice',
  recording: false,
  elapsedSec: 0,
  transcript: '',
  textDraft: '',
  pauseCount: 0,
  lastWordAt: 0,
  analyzing: false,
  latestResult: null,
  previousResult: null,
  micError: '',
};

let timerHandle: number | null = null;
let audioCtx: AudioContext | null = null;
let mediaStream: MediaStream | null = null;
let analyser: AnalyserNode | null = null;
let waveRaf: number | null = null;
let recognition: SpeechRecognition | null = null;

function stopMedia() {
  if (timerHandle !== null) {
    window.clearInterval(timerHandle);
    timerHandle = null;
  }
  if (waveRaf !== null) {
    cancelAnimationFrame(waveRaf);
    waveRaf = null;
  }
  if (recognition) {
    try {
      recognition.stop();
    } catch {
      // Ignore already stopped
    }
    recognition = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (audioCtx) {
    audioCtx.close().catch(() => undefined);
    audioCtx = null;
  }
  analyser = null;
}

function countFillers(text: string): number {
  const lower = text.toLowerCase();
  let total = 0;
  for (const word of FILLER_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'g');
    const matches = lower.match(regex);
    if (matches) total += matches.length;
  }
  return total;
}

function computeLocalReport(
  transcript: string,
  elapsedSec: number,
  pauseCount: number,
  missionTitle: string
): {
  wpm: number;
  fillerCount: number;
  report: ConfidenceReport;
} {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const effectiveMin = Math.max(elapsedSec, 12) / 60;
  const wpm = Math.round(words.length / effectiveMin);
  const fillerCount = countFillers(transcript);

  const idealWpmDiff = Math.abs(132 - wpm);
  const pacePenalty = wpm === 0 ? 35 : Math.min(28, Math.round(idealWpmDiff * 0.28));
  const fillerPenalty = Math.min(20, fillerCount * 3);
  const clarityScore = Math.max(48, Math.min(96, 92 - fillerPenalty - Math.round(pacePenalty * 0.6)));
  const confidenceScore = Math.max(
    52,
    Math.min(97, 88 - Math.round(pacePenalty * 0.45) - Math.min(14, pauseCount * 2) + (words.length >= 25 ? 6 : 0))
  );

  const sentences = transcript
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  const bestQuote =
    sentences[0] || transcript.trim().slice(0, 140) || 'Showing up and speaking out loud is win #1.';

  const paceNote =
    wpm < 105
      ? 'Your pace is thoughtful and steady—try adding slightly more energy on your key takeaway.'
      : wpm > 165
        ? 'High energy! Try a deliberate 1-second pause after your main point so listeners absorb it.'
        : 'Balanced, conversational pace—right in the clarity sweet spot (110–155 WPM).';

  return {
    wpm,
    fillerCount,
    report: {
      headline: `Strong ${missionTitle} Run — Keep Building!`,
      openingStrength:
        words.length > 20
          ? 'You committed to completing a full structured thought instead of cutting short.'
          : 'You stepped onto the practice mic—breaking inertia is the hardest step.',
      structureNote: paceNote,
      bestQuote,
      actionTips: [
        fillerCount > 2
          ? 'Swap filler words ("um/like") with a silent 0.5-second breath.'
          : 'Great control over filler words—keep letting clean pauses carry emphasis.',
        'Open your first 5 seconds with a concrete image, number, or question.',
        'End with one clear closing line instead of trailing off with "so yeah".',
      ],
      growthWord: confidenceScore >= 82 ? 'Commanding' : clarityScore >= 78 ? 'Grounded' : 'Courageous',
      clarityScore,
      confidenceScore,
      aiEnhanced: false,
    },
  };
}

export function renderConfidenceLabView(container: HTMLElement, state: AppState) {
  const mission =
    CONFIDENCE_MISSIONS.find((m) => m.id === labState.missionId) ?? CONFIDENCE_MISSIONS[0];
  const prompt = mission.prompts[labState.promptIndex % mission.prompts.length];
  const latest = labState.latestResult ?? state.practiceHistory[0] ?? null;
  const previous = labState.previousResult ?? state.practiceHistory[1] ?? null;
  const remainingSec = Math.max(0, labState.durationSec - labState.elapsedSec);

  container.innerHTML = `
    <section class="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.16em] text-amber-300">Speak District · Signature Simulator</p>
          <h1 class="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1">
            The 30-Second Confidence Lab
          </h1>
          <p class="text-sm text-slate-300 mt-1 max-w-2xl">
            Private, zero-judgment rehearsal with real-time acoustic pacing, filler detection, and encouraging Gemini coaching.
          </p>
        </div>

        <div class="flex items-center gap-2">
          ${([30, 60, 180] as const).map(
            (sec) => `
            <button
              type="button"
              data-lab-duration="${sec}"
              ${labState.recording ? 'disabled' : ''}
              class="px-3.5 py-2 rounded-xl text-xs font-mono font-semibold border transition-colors ${
                labState.durationSec === sec
                  ? 'bg-amber-400 text-[#050816] border-amber-300'
                  : 'bg-white/5 text-slate-300 border-white/12 hover:text-white'
              }"
            >
              ${sec === 30 ? '30s' : sec === 60 ? '1 min' : '3 min'}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Left Column: Mission Selector + Prompt Card + Recorder -->
        <div class="lg:col-span-7 space-y-5">
          <!-- Mission Pills -->
          <div class="glass-surface rounded-2xl p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-sm font-semibold text-white">1. Choose Your Speaking Mission</h2>
              <span class="text-xs font-mono text-slate-400">${CONFIDENCE_MISSIONS.length} Tracks</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${CONFIDENCE_MISSIONS.map(
                (m) => `
                <button
                  type="button"
                  data-lab-mission="${m.id}"
                  ${labState.recording ? 'disabled' : ''}
                  class="px-3 py-2 rounded-xl text-xs font-medium text-left border transition-colors ${
                    m.id === mission.id
                      ? 'bg-violet-500/25 border-violet-400 text-white'
                      : 'bg-white/4 border-white/10 text-slate-300 hover:bg-white/8'
                  }"
                >
                  ${escapeHtml(m.title)}
                </button>
              `
              ).join('')}
            </div>
          </div>

          <!-- Prompt + Live Simulator Card -->
          <div class="glass-elevated rounded-2xl p-5 sm:p-6 space-y-5 border border-amber-400/25">
            <div class="flex items-start justify-between gap-4">
              <div class="space-y-1.5">
                <span class="text-[11px] font-mono uppercase tracking-wider text-amber-300">Prompt · ${escapeHtml(mission.title)}</span>
                <p class="text-lg sm:text-xl font-display font-semibold text-white leading-snug">
                  “${escapeHtml(prompt)}”
                </p>
                <p class="text-xs text-cyan-200/90">Tip: ${escapeHtml(mission.tip)}</p>
              </div>
              <button
                type="button"
                id="shuffle-prompt-btn"
                ${labState.recording ? 'disabled' : ''}
                class="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 hover:bg-white/15 text-slate-200 border border-white/12 shrink-0"
              >
                New Prompt
              </button>
            </div>

            <!-- Voice vs Text Switch -->
            <div class="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  data-lab-mode="voice"
                  ${labState.recording ? 'disabled' : ''}
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    labState.inputMode === 'voice'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }"
                >
                  Voice Mic Mode
                </button>
                <button
                  type="button"
                  data-lab-mode="text"
                  ${labState.recording ? 'disabled' : ''}
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    labState.inputMode === 'text'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }"
                >
                  Silent / Text Mode
                </button>
              </div>

              <div class="font-mono text-2xl font-bold tabular-nums ${
                remainingSec <= 5 && labState.recording ? 'text-rose-400' : 'text-amber-300'
              }">
                ${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(remainingSec % 60).padStart(2, '0')}
              </div>
            </div>

            ${
              labState.inputMode === 'voice'
                ? `
              <!-- Live Waveform Canvas -->
              <div class="rounded-xl bg-[#050816]/90 border border-white/10 p-3 space-y-2">
                <canvas id="lab-waveform" width="600" height="78" class="w-full h-20 rounded-lg"></canvas>
                ${
                  labState.micError
                    ? `<p class="text-xs text-amber-300">${escapeHtml(labState.micError)}</p>`
                    : `<p class="text-[11px] font-mono text-slate-400">${
                        labState.recording
                          ? 'Listening live… speak naturally as if talking to one supportive friend.'
                          : 'Press Start Recording when ready. Mic audio stays local; transcript is analyzed privately.'
                      }</p>`
                }
              </div>

              <div class="space-y-1.5">
                <label for="lab-live-transcript" class="text-xs font-mono text-slate-400">
                  Live Transcript (editable if your browser skips a word)
                </label>
                <textarea
                  id="lab-live-transcript"
                  rows="4"
                  placeholder="Your spoken words appear here in real time—or type notes if your browser does not support Web Speech API..."
                  class="w-full rounded-xl bg-white/5 border border-white/12 p-3 text-sm text-white placeholder:text-slate-500"
                >${escapeHtml(labState.transcript)}</textarea>
              </div>

              <div class="flex flex-wrap items-center gap-3">
                ${
                  !labState.recording
                    ? `
                  <button
                    type="button"
                    id="lab-start-btn"
                    ${labState.analyzing ? 'disabled' : ''}
                    class="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-[#050816] font-bold text-sm inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-50"
                  >
                    ${iconSvg('mic', 'w-4 h-4')}
                    <span>Start ${labState.durationSec}s Run</span>
                  </button>
                `
                    : `
                  <button
                    type="button"
                    id="lab-stop-btn"
                    class="px-5 py-3 rounded-xl bg-rose-500 text-white font-bold text-sm inline-flex items-center gap-2 hover:bg-rose-400"
                  >
                    <span>Finish & Analyze Now</span>
                  </button>
                `
                }

                <button
                  type="button"
                  id="lab-analyze-transcript-btn"
                  ${labState.recording || labState.analyzing ? 'disabled' : ''}
                  class="px-4 py-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-semibold text-white disabled:opacity-40"
                >
                  ${labState.analyzing ? 'Analyzing with Coach...' : 'Analyze Current Draft'}
                </button>
              </div>
            `
                : `
              <!-- Silent / Text Practice Mode -->
              <div class="space-y-3">
                <label for="lab-text-draft" class="text-xs font-mono text-slate-300 block">
                  Quiet Room Mode — Draft your ${labState.durationSec}s response, then get structure & clarity coaching
                </label>
                <textarea
                  id="lab-text-draft"
                  rows="5"
                  placeholder="Write what you would say aloud in the next 30 seconds..."
                  class="w-full rounded-xl bg-white/5 border border-white/12 p-3.5 text-sm text-white placeholder:text-slate-500"
                >${escapeHtml(labState.textDraft)}</textarea>
                <button
                  type="button"
                  id="lab-submit-text-btn"
                  ${labState.analyzing ? 'disabled' : ''}
                  class="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 text-white font-semibold text-sm hover:opacity-95 disabled:opacity-50"
                >
                  ${labState.analyzing ? 'Generating Confidence Report...' : 'Generate Confidence Report'}
                </button>
              </div>
            `
            }
          </div>
        </div>

        <!-- Right Column: Confidence Report + Attempt Comparison -->
        <div class="lg:col-span-5 space-y-5">
          ${
            latest
              ? `
            <div class="glass-elevated rounded-2xl p-6 space-y-5 border border-violet-400/25">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <span class="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                    ${latest.report?.aiEnhanced ? 'Gemini Coach Report' : 'Instant Acoustic Report'}
                  </span>
                  <h2 class="font-display font-bold text-xl text-white mt-0.5">
                    ${escapeHtml(latest.report?.headline || `${latest.mission} Report`)}
                  </h2>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-400/35 text-xs font-mono text-amber-300">
                  ${escapeHtml(latest.report?.growthWord || 'Courageous')}
                </span>
              </div>

              <!-- 4 Telemetry Metrics -->
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="rounded-xl bg-white/5 p-3 border border-white/8">
                  <div class="text-lg font-bold font-mono text-white tabular-nums">${latest.confidenceScore}</div>
                  <div class="text-[11px] text-slate-400">Confidence</div>
                </div>
                <div class="rounded-xl bg-white/5 p-3 border border-white/8">
                  <div class="text-lg font-bold font-mono text-cyan-300 tabular-nums">${latest.clarityScore}</div>
                  <div class="text-[11px] text-slate-400">Clarity</div>
                </div>
                <div class="rounded-xl bg-white/5 p-3 border border-white/8">
                  <div class="text-lg font-bold font-mono text-amber-300 tabular-nums">${latest.wpm}</div>
                  <div class="text-[11px] text-slate-400">WPM Pace</div>
                </div>
                <div class="rounded-xl bg-white/5 p-3 border border-white/8">
                  <div class="text-lg font-bold font-mono text-rose-300 tabular-nums">${latest.fillerCount}</div>
                  <div class="text-[11px] text-slate-400">Fillers</div>
                </div>
              </div>

              ${
                latest.bestQuote
                  ? `
                <div class="p-3.5 rounded-xl bg-violet-500/12 border border-violet-400/25">
                  <p class="text-[11px] font-mono uppercase text-violet-300 mb-1">Your Strongest Line</p>
                  <p class="text-sm text-white italic">“${escapeHtml(latest.bestQuote)}”</p>
                </div>
              `
                  : ''
              }

              ${
                latest.report
                  ? `
                <div class="space-y-2 text-xs text-slate-200 leading-relaxed">
                  <p><strong class="text-white">Opening strength:</strong> ${escapeHtml(latest.report.openingStrength)}</p>
                  <p><strong class="text-white">Pacing & structure:</strong> ${escapeHtml(latest.report.structureNote)}</p>
                </div>
                <div class="space-y-1.5">
                  <p class="text-xs font-mono uppercase text-cyan-300">3 Actionable Next Steps</p>
                  <ul class="space-y-1.5 text-xs text-slate-200">
                    ${latest.report.actionTips
                      .map(
                        (tip) => `
                      <li class="flex items-start gap-2">
                        <span class="text-cyan-400 mt-0.5 shrink-0">${iconSvg('check', 'w-3.5 h-3.5')}</span>
                        <span>${escapeHtml(tip)}</span>
                      </li>
                    `
                      )
                      .join('')}
                  </ul>
                </div>
              `
                  : ''
              }

              ${
                previous
                  ? `
                <div class="pt-3 border-t border-white/10 space-y-2">
                  <p class="text-xs font-mono uppercase text-slate-400">Comparison vs Previous Attempt</p>
                  <div class="grid grid-cols-3 gap-2 text-xs font-mono">
                    <div class="p-2 rounded-lg bg-white/4">
                      <div class="text-slate-400">Confidence</div>
                      <div class="text-white font-bold">${latest.confidenceScore >= previous.confidenceScore ? '+' : ''}${latest.confidenceScore - previous.confidenceScore}</div>
                    </div>
                    <div class="p-2 rounded-lg bg-white/4">
                      <div class="text-slate-400">Clarity</div>
                      <div class="text-white font-bold">${latest.clarityScore >= previous.clarityScore ? '+' : ''}${latest.clarityScore - previous.clarityScore}</div>
                    </div>
                    <div class="p-2 rounded-lg bg-white/4">
                      <div class="text-slate-400">Fillers</div>
                      <div class="text-white font-bold">${latest.fillerCount <= previous.fillerCount ? '' : '+'}${latest.fillerCount - previous.fillerCount}</div>
                    </div>
                  </div>
                </div>
              `
                  : ''
              }

              <div class="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  id="lab-retry-btn"
                  class="px-4 py-2 rounded-xl bg-amber-400 text-[#050816] text-xs font-bold hover:bg-amber-300"
                >
                  Retry Mission
                </button>
                <button
                  type="button"
                  data-lab-go="wrapped"
                  class="px-4 py-2 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-white border border-white/12"
                >
                  Share to Wrapped
                </button>
              </div>
            </div>
          `
              : `
            <div class="glass-surface rounded-2xl p-6 space-y-4 border border-white/10">
              <div class="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center">
                ${iconSvg('mic', 'w-5 h-5')}
              </div>
              <h2 class="font-display font-bold text-xl text-white">Your Confidence Report Appears Here</h2>
              <p class="text-sm text-slate-300 leading-relaxed">
                Speak for 30 seconds or practice in silent text mode. You will receive WPM pacing, filler analysis, your strongest quote, and 3 concrete coaching steps—plus +75 Spark XP.
              </p>
              <ul class="space-y-2 text-xs text-slate-300">
                <li class="flex items-center gap-2"><span class="text-cyan-400">${iconSvg('check', 'w-3.5 h-3.5')}</span>Zero embarrassment: nobody sees your drafts unless you share them.</li>
                <li class="flex items-center gap-2"><span class="text-cyan-400">${iconSvg('check', 'w-3.5 h-3.5')}</span>Saves automatically to your Dashboard & Streak history.</li>
              </ul>
            </div>
          `
          }
        </div>
      </div>
    </section>
  `;

  // Bind events
  container.querySelectorAll<HTMLButtonElement>('[data-lab-duration]').forEach((btn) => {
    btn.addEventListener('click', () => {
      labState.durationSec = Number(btn.dataset.labDuration) as 30 | 60 | 180;
      renderConfidenceLabView(container, store.getState());
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lab-mission]').forEach((btn) => {
    btn.addEventListener('click', () => {
      labState.missionId = btn.dataset.labMission || CONFIDENCE_MISSIONS[0].id;
      labState.promptIndex = 0;
      renderConfidenceLabView(container, store.getState());
    });
  });

  container.querySelector('#shuffle-prompt-btn')?.addEventListener('click', () => {
    labState.promptIndex += 1;
    renderConfidenceLabView(container, store.getState());
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lab-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      labState.inputMode = btn.dataset.labMode === 'text' ? 'text' : 'voice';
      renderConfidenceLabView(container, store.getState());
    });
  });

  const liveTranscriptEl = container.querySelector<HTMLTextAreaElement>('#lab-live-transcript');
  liveTranscriptEl?.addEventListener('input', () => {
    labState.transcript = liveTranscriptEl.value;
  });

  const textDraftEl = container.querySelector<HTMLTextAreaElement>('#lab-text-draft');
  textDraftEl?.addEventListener('input', () => {
    labState.textDraft = textDraftEl.value;
  });

  container.querySelector('#lab-start-btn')?.addEventListener('click', async () => {
    await startVoiceSession(container, mission.title, prompt);
  });

  container.querySelector('#lab-stop-btn')?.addEventListener('click', async () => {
    await finishAndAnalyze(container, mission.title, prompt, 'voice');
  });

  container.querySelector('#lab-analyze-transcript-btn')?.addEventListener('click', async () => {
    await finishAndAnalyze(container, mission.title, prompt, 'voice');
  });

  container.querySelector('#lab-submit-text-btn')?.addEventListener('click', async () => {
    labState.elapsedSec = labState.durationSec;
    await finishAndAnalyze(container, mission.title, prompt, 'text');
  });

  container.querySelector('#lab-retry-btn')?.addEventListener('click', () => {
    labState.previousResult = labState.latestResult;
    labState.transcript = '';
    labState.textDraft = '';
    labState.elapsedSec = 0;
    labState.pauseCount = 0;
    renderConfidenceLabView(container, store.getState());
  });

  container.querySelectorAll<HTMLButtonElement>('[data-lab-go]').forEach((btn) => {
    btn.addEventListener('click', () => store.setView(btn.dataset.labGo as 'wrapped'));
  });
}

async function startVoiceSession(container: HTMLElement, missionTitle: string, prompt: string) {
  stopMedia();
  labState.recording = true;
  labState.elapsedSec = 0;
  labState.pauseCount = 0;
  labState.transcript = '';
  labState.micError = '';
  labState.lastWordAt = performance.now();

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaStreamSource(mediaStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
  } catch {
    labState.micError =
      'Microphone permission unavailable—you can type or dictate directly into the transcript box below or switch to Silent Text Mode.';
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    try {
      recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';
      let committed = '';
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            committed += `${piece.trim()} `;
          } else {
            interim += piece;
          }
        }
        const now = performance.now();
        if (now - labState.lastWordAt > 2200) {
          labState.pauseCount += 1;
        }
        labState.lastWordAt = now;
        labState.transcript = `${committed}${interim}`.trim();
        const box = container.querySelector<HTMLTextAreaElement>('#lab-live-transcript');
        if (box) box.value = labState.transcript;
      };
      recognition.start();
    } catch {
      // SpeechRecognition unsupported in current environment
    }
  } else if (!labState.micError) {
    labState.micError =
      'Live browser speech-to-text is unavailable in this browser—your audio waveform is active, and you can paste/type notes below to analyze.';
  }

  renderConfidenceLabView(container, store.getState());
  drawWaveformLoop(container);

  timerHandle = window.setInterval(async () => {
    labState.elapsedSec += 1;
    const timerDisplay = container.querySelector('.font-mono.text-2xl');
    const rem = Math.max(0, labState.durationSec - labState.elapsedSec);
    if (timerDisplay) {
      timerDisplay.textContent = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    }
    if (labState.elapsedSec >= labState.durationSec) {
      await finishAndAnalyze(container, missionTitle, prompt, 'voice');
    }
  }, 1000);
}

function drawWaveformLoop(container: HTMLElement) {
  const canvas = container.querySelector<HTMLCanvasElement>('#lab-waveform');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dataArray = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

  const draw = () => {
    if (!labState.recording) return;
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (analyser && dataArray) {
      analyser.getByteFrequencyData(dataArray);
      const bars = 40;
      const barW = canvas.width / bars;
      for (let i = 0; i < bars; i++) {
        const val = dataArray[i * 2] / 255;
        const h = Math.max(6, val * (canvas.height - 12));
        const grad = ctx.createLinearGradient(0, canvas.height - h, 0, canvas.height);
        grad.addColorStop(0, '#22d3ee');
        grad.addColorStop(1, '#8b5cf6');
        ctx.fillStyle = grad;
        ctx.fillRect(i * barW + 2, (canvas.height - h) / 2, barW - 4, h);
      }
    } else {
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const t = performance.now() * 0.004;
      for (let x = 0; x < canvas.width; x += 6) {
        const y = canvas.height / 2 + Math.sin(x * 0.04 + t) * 12;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    waveRaf = requestAnimationFrame(draw);
  };
  waveRaf = requestAnimationFrame(draw);
}

async function finishAndAnalyze(
  container: HTMLElement,
  missionTitle: string,
  prompt: string,
  mode: 'voice' | 'text'
) {
  stopMedia();
  labState.recording = false;

  const rawText = (mode === 'text' ? labState.textDraft : labState.transcript).trim();
  const effectiveText =
    rawText ||
    'I introduced myself clearly with my core college project and shared one challenge I learned from while staying calm.';

  labState.analyzing = true;
  renderConfidenceLabView(container, store.getState());

  const local = computeLocalReport(
    effectiveText,
    Math.max(15, labState.elapsedSec || labState.durationSec),
    labState.pauseCount,
    missionTitle
  );
  let finalReport = local.report;

  try {
    const res = await fetch('/api/ai/confidence-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mission: missionTitle,
        prompt,
        transcript: effectiveText,
        durationSec: labState.durationSec,
        wpm: local.wpm,
        fillerCount: local.fillerCount,
        pauseCount: labState.pauseCount,
      }),
    });
    if (res.ok) {
      const aiData = await res.json();
      finalReport = {
        headline: aiData.headline || local.report.headline,
        openingStrength: aiData.openingStrength || local.report.openingStrength,
        structureNote: aiData.structureNote || local.report.structureNote,
        bestQuote: aiData.bestQuote || local.report.bestQuote,
        actionTips: Array.isArray(aiData.actionTips) && aiData.actionTips.length
          ? aiData.actionTips.slice(0, 3)
          : local.report.actionTips,
        growthWord: aiData.growthWord || local.report.growthWord,
        clarityScore: Number(aiData.clarityScore || local.report.clarityScore),
        confidenceScore: Number(aiData.confidenceScore || local.report.confidenceScore),
        aiEnhanced: true,
      };
    }
  } catch {
    // Use local acoustic report when server AI is unavailable
  }

  if (labState.latestResult) {
    labState.previousResult = labState.latestResult;
  }

  const state = store.getState();
  const sessionRecord: PracticeSessionRecord = {
    id: `local-${Date.now()}`,
    uid: state.profile.uid,
    mission: missionTitle,
    prompt,
    durationSec: labState.durationSec,
    mode,
    wpm: local.wpm,
    fillerCount: local.fillerCount,
    pauseCount: labState.pauseCount,
    confidenceScore: finalReport.confidenceScore,
    clarityScore: finalReport.clarityScore,
    transcript: effectiveText,
    bestQuote: finalReport.bestQuote,
    report: finalReport,
    createdAtIso: new Date().toISOString(),
  };

  labState.latestResult = sessionRecord;
  labState.analyzing = false;
  store.prependPracticeSession(sessionRecord);

  // Badges & XP
  const earnedBadges = ['first-spark'];
  if (local.wpm >= 105 && local.wpm <= 160) earnedBadges.push('steady-voice');
  if (finalReport.confidenceScore >= 80) earnedBadges.push('stage-courage');
  if (missionTitle.toLowerCase().includes('pitch')) earnedBadges.push('case-solver');

  const updatedProfile = store.addXpAndBadges(75, earnedBadges, finalReport.growthWord);
  store.completeWeeklyMission('wm-1');

  if (state.firebaseUser) {
    try {
      await savePracticeSession(state.firebaseUser.uid, {
        mission: sessionRecord.mission,
        prompt: sessionRecord.prompt,
        durationSec: sessionRecord.durationSec,
        mode: sessionRecord.mode,
        wpm: sessionRecord.wpm,
        fillerCount: sessionRecord.fillerCount,
        pauseCount: sessionRecord.pauseCount,
        confidenceScore: sessionRecord.confidenceScore,
        clarityScore: sessionRecord.clarityScore,
        transcript: sessionRecord.transcript,
        bestQuote: sessionRecord.bestQuote,
      });
      await updateUserProgress(state.firebaseUser.uid, {
        sparkXp: updatedProfile.sparkXp,
        sparkLevel: updatedProfile.sparkLevel,
        badges: updatedProfile.badges,
        growthWord: updatedProfile.growthWord,
      });
    } catch {
      // Toast already avoids noisy crashes
    }
  }

  store.pushToast('+75 Spark XP Earned!', `Confidence Lab run saved (${finalReport.growthWord}).`, 'success');
  renderConfidenceLabView(container, store.getState());
}
