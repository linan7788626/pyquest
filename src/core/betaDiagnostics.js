// ============================================================
// Public Beta Diagnostics, FPS Comfort Monitor & Issue Builder
// Pure, Node-testable helpers with zero PII / zero backend.
// ============================================================

export const PYQUEST_VERSION = '0.9.0-beta';
export const PYQUEST_REPO_ISSUES_URL = 'https://github.com/linan7788626/pyquest/issues/new';

/**
 * Rolling FPS comfort monitor.
 * Prompts at most once per session when sustained FPS stays below threshold
 * while Diorama FX is enabled.
 */
export function createFpsComfortMonitor({
  thresholdFps = 28,
  windowSamples = 6,
  minSampleSpanMs = 4500,
} = {}) {
  let samples = [];
  let prompted = false;

  return {
    pushSample(fps, nowMs = Date.now(), fxEnabled = true) {
      if (!fxEnabled) {
        samples = [];
        return { shouldPrompt: false, avgFps: null };
      }
      const val = Number(fps);
      if (!Number.isFinite(val) || val <= 1) {
        return { shouldPrompt: false, avgFps: null };
      }
      if (val >= thresholdFps + 4) {
        samples = [];
        return { shouldPrompt: false, avgFps: Math.round(val) };
      }
      const ts = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
      samples.push({ fps: val, ts });
      if (samples.length > windowSamples) {
        samples = samples.slice(samples.length - windowSamples);
      }
      const avg = samples.reduce((sum, s) => sum + s.fps, 0) / samples.length;
      const span = samples.length >= 2 ? samples[samples.length - 1].ts - samples[0].ts : 0;
      if (!prompted && samples.length >= windowSamples && span >= minSampleSpanMs && avg < thresholdFps) {
        prompted = true;
        return { shouldPrompt: true, avgFps: Math.round(avg) };
      }
      return { shouldPrompt: false, avgFps: Math.round(avg) };
    },
    dismiss() {
      prompted = true;
      samples = [];
    },
    markPrompted() {
      prompted = true;
    },
    isPrompted() {
      return prompted;
    },
    reset() {
      samples = [];
      prompted = false;
    },
  };
}

/**
 * Sanitize and append a runtime error into a bounded ring buffer (zero PII).
 */
export function captureRuntimeError(buffer, entry, maxEntries = 8) {
  if (!Array.isArray(buffer)) return [];
  const rawMsg = typeof entry === 'string'
    ? entry
    : (entry?.message || entry?.reason?.message || String(entry?.reason || entry || 'Unknown error'));
  const sanitized = String(rawMsg)
    .replace(/file:\/\/\/\S+/gi, '[local-file]')
    .replace(/\/Users\/[^\s:/]+/g, '/[user]')
    .replace(/[A-Za-z]:\\Users\\[^\s\\]+/g, '[user]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  const record = {
    ts: Number.isFinite(Number(entry?.ts)) ? Number(entry.ts) : Date.now(),
    kind: String(entry?.kind || 'error').slice(0, 32),
    message: sanitized || 'Unknown error',
  };
  buffer.push(record);
  if (buffer.length > maxEntries) {
    buffer.splice(0, buffer.length - maxEntries);
  }
  return buffer;
}

/**
 * Build a zero-PII diagnostic snapshot for clipboard sharing or GitHub Issues.
 */
export function buildDiagnosticReport({
  version = PYQUEST_VERSION,
  lang = 'zh',
  sceneKey = 'Title',
  chapterId = 1,
  hearts = 5,
  maxHearts = 5,
  shards = '0/0',
  completionPct = 0,
  activeQuizId = null,
  quizMode = null,
  rendererType = 'WebGL',
  fxEnabled = true,
  todMode = 'auto',
  viewport = '0x0',
  dpr = 1,
  touchActive = false,
  recentErrors = [],
} = {}) {
  const safeErrors = Array.isArray(recentErrors)
    ? recentErrors.slice(-5).map((e) => ({
      kind: String(e?.kind || 'error'),
      message: String(e?.message || '').slice(0, 160),
    }))
    : [];

  const payload = {
    version: String(version || PYQUEST_VERSION),
    lang: lang === 'en' ? 'en' : 'zh',
    scene: String(sceneKey || 'Title'),
    chapter: Number(chapterId) || 1,
    hearts: `${Number(hearts) || 0}/${Number(maxHearts) || 5}`,
    shards: String(shards || '0/0'),
    completionPct: Math.max(0, Math.min(100, Math.round(Number(completionPct) || 0))),
    ...(activeQuizId ? { activeQuizId: String(activeQuizId), quizMode: String(quizMode || 'quiz') } : {}),
    renderer: String(rendererType || 'WebGL'),
    dioramaFx: Boolean(fxEnabled),
    tod: String(todMode || 'auto'),
    viewport: String(viewport || '0x0'),
    dpr: Number(Number(dpr || 1).toFixed(2)),
    touch: Boolean(touchActive),
    errors: safeErrors,
  };

  const summaryLine = activeQuizId
    ? `PyQuest ${payload.version} · Q#${payload.activeQuizId} (${payload.quizMode}) · Ch.${payload.chapter} ${payload.scene}`
    : `PyQuest ${payload.version} · Ch.${payload.chapter} ${payload.scene} · ${payload.completionPct}% · ${payload.renderer}`;

  const lines = [
    `### PyQuest Beta Diagnostics (${payload.version})`,
    `- **Summary:** ${summaryLine}`,
    `- **Environment:** ${payload.viewport} @${payload.dpr}x · ${payload.renderer} · FX=${payload.dioramaFx ? 'ON' : 'OFF'} · Light=${payload.tod} · Touch=${payload.touch ? 'ON' : 'OFF'} · Lang=${payload.lang}`,
    `- **Progress:** Ch.${payload.chapter} (${payload.scene}) · Hearts ${payload.hearts} · Shards ${payload.shards} · Completion ${payload.completionPct}%`,
  ];
  if (payload.activeQuizId) {
    lines.push(`- **Flagged Question:** \`${payload.activeQuizId}\` (mode: \`${payload.quizMode}\`)`);
  }
  if (safeErrors.length) {
    lines.push(`- **Recent Warnings (${safeErrors.length}):** ${safeErrors.map((e) => `[${e.kind}] ${e.message}`).join(' | ')}`);
  } else {
    lines.push('- **Recent Warnings:** none');
  }
  lines.push('', '```json', JSON.stringify(payload, null, 2), '```');

  return {
    summaryLine,
    markdown: lines.join('\n'),
    payload,
  };
}

/**
 * Build a pre-filled GitHub Issue URL safely capped under 1,800 characters.
 */
export function buildGithubIssueUrl(report, { baseUrl = PYQUEST_REPO_ISSUES_URL } = {}) {
  const rep = report && typeof report === 'object' ? report : buildDiagnosticReport();
  const qid = rep.payload?.activeQuizId;
  const title = qid
    ? `[Beta Quiz #${qid}] Question feedback (${rep.payload?.version || PYQUEST_VERSION})`
    : `[Beta Feedback] ${rep.summaryLine || PYQUEST_VERSION}`;
  const intro = qid
    ? '<!-- Please describe what seemed unclear or incorrect in this question -->\n\n'
    : '<!-- Please describe what happened and how to reproduce it -->\n\n';
  let body = `${intro}${rep.markdown || ''}`;

  const MAX_URL_LEN = 1780;
  const prefix = `${baseUrl}?labels=beta-feedback&title=${encodeURIComponent(title)}&body=`;
  let encodedBody = encodeURIComponent(body);
  if (prefix.length + encodedBody.length > MAX_URL_LEN) {
    const budget = Math.max(120, MAX_URL_LEN - prefix.length - 48);
    // Trim raw body until encoded version fits cleanly under MAX_URL_LEN
    let lo = 0;
    let hi = body.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (encodeURIComponent(`${body.slice(0, mid)}\n…(truncated)`).length <= budget) lo = mid;
      else hi = mid - 1;
    }
    encodedBody = encodeURIComponent(`${body.slice(0, lo)}\n…(truncated)`);
  }
  return `${prefix}${encodedBody}`;
}
