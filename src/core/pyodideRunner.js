// ============================================================
// Lazy-Loaded Pyodide Web Worker Runner (0 KB bundled in dist/)
// - Never loads Pyodide at startup; only boots on demand when a student
//   clicks "Run & Verify" inside Boss Code Mode.
// - Enforces a strict execution timeout (terminates infinite loops).
// - Detects offline / CDN-blocked environments cleanly so UI falls back.
// ============================================================

const DEFAULT_PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
const PASS_SENTINEL = '__PYQUEST_PASS__';

/** Combine student code and deterministic hidden assertions into one script. */
export function buildVerificationScript(userCode, testCode) {
  return [
    String(userCode || ''),
    '',
    '# --- PyQuest Verification Tests ---',
    String(testCode || ''),
    `print(${JSON.stringify(PASS_SENTINEL)})`,
  ].join('\n');
}

function makeWorkerSource(cdnUrl) {
  return `
    let pyodideReady = null;
    async function ensurePyodide() {
      if (!pyodideReady) {
        pyodideReady = (async () => {
          importScripts(${JSON.stringify(cdnUrl)});
          return await loadPyodide();
        })();
      }
      return await pyodideReady;
    }
    self.onmessage = async (e) => {
      const { id, script } = e.data;
      try {
        const py = await ensurePyodide();
        let stdout = '';
        py.setStdout({ batched: (line) => { stdout += line + '\\n'; } });
        py.setStderr({ batched: (line) => { stdout += line + '\\n'; } });
        await py.runPythonAsync(script);
        self.postMessage({ id, ok: true, stdout });
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        const offline = /importScripts|NetworkError|Failed to fetch|loadPyodide/i.test(msg);
        self.postMessage({ id, ok: false, error: msg, offline });
      }
    };
  `;
}

let worker = null;
let workerReady = false;
let reqSeq = 0;

function resetWorker() {
  if (worker) {
    try { worker.terminate(); } catch { /* noop */ }
    worker = null;
  }
  workerReady = false;
}

function getWorker(cdnUrl) {
  if (worker) return worker;
  const blob = new Blob([makeWorkerSource(cdnUrl)], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  worker = new Worker(url);
  URL.revokeObjectURL(url);
  return worker;
}

/**
 * Execute Python code + verification assertions in an isolated Web Worker.
 * First run allows up to `bootTimeoutMs` (15s) to download Pyodide from CDN;
 * subsequent runs enforce `timeoutMs` (5s) to catch infinite loops cleanly.
 */
export function runPythonInWorker(userCode, testCode, {
  timeoutMs = 5000,
  bootTimeoutMs = 15000,
  cdnUrl = DEFAULT_PYODIDE_URL,
} = {}) {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
    return Promise.resolve({
      ok: false,
      stdout: '',
      error: 'Web Worker unavailable in this environment.',
      offline: true,
    });
  }

  const script = buildVerificationScript(userCode, testCode);
  const id = ++reqSeq;
  const w = getWorker(cdnUrl);
  const limit = workerReady ? timeoutMs : bootTimeoutMs;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      w.removeEventListener('message', onMsg);
      w.removeEventListener('error', onErr);
      resolve(result);
    };

    const timer = setTimeout(() => {
      const wasReady = workerReady;
      resetWorker();
      finish({
        ok: false,
        stdout: '',
        error: wasReady
          ? `Execution timed out after ${Math.round(timeoutMs / 1000)}s (check for infinite loops).`
          : 'Timed out loading Python runtime (offline or CDN blocked).',
        offline: !wasReady,
      });
    }, limit);

    const onMsg = (e) => {
      if (!e.data || e.data.id !== id) return;
      if (e.data.offline) {
        resetWorker();
        finish({ ok: false, stdout: '', error: e.data.error || 'Offline', offline: true });
        return;
      }
      workerReady = true;
      const stdout = String(e.data.stdout || '');
      const passed = !!e.data.ok && stdout.includes(PASS_SENTINEL);
      const cleanOut = stdout.replace(PASS_SENTINEL, '').trim();
      finish({
        ok: passed,
        stdout: cleanOut,
        error: passed ? '' : (e.data.error || 'Verification failed'),
        offline: false,
      });
    };

    const onErr = (err) => {
      resetWorker();
      finish({
        ok: false,
        stdout: '',
        error: String(err?.message || 'Worker failed to load Python runtime'),
        offline: true,
      });
    };

    w.addEventListener('message', onMsg);
    w.addEventListener('error', onErr);
    w.postMessage({ id, script });
  });
}
