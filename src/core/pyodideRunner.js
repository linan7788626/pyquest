// ============================================================
// Lazy-Loaded Pyodide Web Worker Runner (0 KB bundled in dist/)
// - Never loads Pyodide at startup; only boots on demand when a student
//   clicks "Run & Verify" inside Boss Code Mode.
// - Supports optional scientific packages (e.g., ['numpy']) via py.loadPackage().
// - Supports structured per-test reporting (for Week 10 Vibe-Coding Bug-Hunt).
// - Enforces a strict execution timeout (terminates infinite loops).
// - Detects offline / CDN-blocked environments cleanly so UI falls back.
// ============================================================

export const PYODIDE_CDN_URLS = Object.freeze([
  'https://registry.npmmirror.com/pyodide/0.26.4/files/pyodide.js',
  'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js',
  'https://fastly.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js',
  'https://gcore.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js',
]);
const DEFAULT_PYODIDE_URL = PYODIDE_CDN_URLS[0];
const PASS_SENTINEL = '__PYQUEST_PASS__';
const CASE_PREFIX = '__PYQUEST_CASE__:';

/** Build deduplicated ordered list of Pyodide CDN mirrors for resilient loading. */
export function resolvePyodideMirrors(cdnUrl = DEFAULT_PYODIDE_URL, cdnUrls = PYODIDE_CDN_URLS) {
  const ordered = [];
  if (typeof cdnUrl === 'string' && cdnUrl.trim()) ordered.push(cdnUrl.trim());
  if (Array.isArray(cdnUrls)) {
    for (const u of cdnUrls) {
      if (typeof u === 'string' && u.trim() && !ordered.includes(u.trim())) {
        ordered.push(u.trim());
      }
    }
  }
  return ordered.length ? ordered : [...PYODIDE_CDN_URLS];
}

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

/** Combine student code with structured per-case assertions for live checklist feedback. */
export function buildStructuredVerificationScript(userCode, testCases = []) {
  const casesJson = JSON.stringify(testCases.map((c) => c.code));
  return [
    String(userCode || ''),
    '',
    'import json as _pq_json',
    `_pq_cases = _pq_json.loads(${JSON.stringify(casesJson)})`,
    '_pq_all_ok = True',
    'for _pq_i, _pq_src in enumerate(_pq_cases):',
    '    try:',
    '        exec(_pq_src, globals())',
    `        print(f"${CASE_PREFIX}{_pq_i}:PASS")`,
    '    except Exception as _pq_e:',
    '        _pq_all_ok = False',
    '        _pq_msg = f"{type(_pq_e).__name__}: {_pq_e}".replace("\\n", " ")',
    `        print(f"${CASE_PREFIX}{_pq_i}:FAIL:{_pq_msg}")`,
    'if _pq_all_ok:',
    `    print(${JSON.stringify(PASS_SENTINEL)})`,
    'else:',
    '    raise AssertionError("Some verification test cases failed — inspect the checklist above.")',
  ].join('\n');
}

/** Parse per-case PASS/FAIL lines from structured runner stdout. */
export function parseStructuredOutput(stdout) {
  const cases = {};
  const userLines = [];
  for (const line of String(stdout || '').split('\n')) {
    if (line.startsWith(CASE_PREFIX)) {
      const rest = line.slice(CASE_PREFIX.length);
      const firstColon = rest.indexOf(':');
      if (firstColon > 0) {
        const idx = Number(rest.slice(0, firstColon));
        const body = rest.slice(firstColon + 1);
        if (body === 'PASS') cases[idx] = { passed: true, message: '' };
        else if (body.startsWith('FAIL:')) cases[idx] = { passed: false, message: body.slice(5) };
      }
    } else if (line.trim() !== PASS_SENTINEL) {
      userLines.push(line);
    }
  }
  return { cases, cleanStdout: userLines.join('\n').trim() };
}

function makeWorkerSource(cdnUrls) {
  const mirrors = Array.isArray(cdnUrls) && cdnUrls.length ? cdnUrls : [...PYODIDE_CDN_URLS];
  return `
    let pyodideReady = null;
    const loadedPackages = new Set();
    const PYODIDE_MIRRORS = ${JSON.stringify(mirrors)};
    async function ensurePyodide(packages) {
      if (!pyodideReady) {
        pyodideReady = (async () => {
          let lastErr = null;
          for (const url of PYODIDE_MIRRORS) {
            try {
              importScripts(url);
              const indexURL = url.replace(/pyodide\\.js(?:\\?.*)?$/, '');
              return await loadPyodide({ indexURL });
            } catch (err) {
              lastErr = err;
            }
          }
          throw lastErr || new Error('Failed to load Pyodide from all CDN mirrors');
        })();
      }
      const py = await pyodideReady;
      const needed = (packages || []).filter((p) => !loadedPackages.has(p));
      if (needed.length) {
        await py.loadPackage(needed);
        for (const p of needed) loadedPackages.add(p);
      }
      return py;
    }
    self.onmessage = async (e) => {
      const { id, script, packages } = e.data;
      let stdout = '';
      try {
        const py = await ensurePyodide(packages);
        py.setStdout({ batched: (line) => { stdout += line + '\\n'; } });
        py.setStderr({ batched: (line) => { stdout += line + '\\n'; } });
        await py.runPythonAsync(script);
        self.postMessage({ id, ok: true, stdout });
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        const offline = /importScripts|NetworkError|Failed to fetch|loadPyodide|loadPackage|CDN mirrors/i.test(msg);
        self.postMessage({ id, ok: false, stdout, error: msg, offline });
      }
    };
  `;
}

let worker = null;
let workerReady = false;
const cachedPackages = new Set();
let reqSeq = 0;

function resetWorker() {
  if (worker) {
    try { worker.terminate(); } catch { /* noop */ }
    worker = null;
  }
  workerReady = false;
  cachedPackages.clear();
}

function getWorker(cdnUrls) {
  if (worker) return worker;
  const blob = new Blob([makeWorkerSource(cdnUrls)], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  worker = new Worker(url);
  URL.revokeObjectURL(url);
  return worker;
}

/**
 * Execute Python code + verification assertions in an isolated Web Worker.
 * Supports optional Pyodide packages (e.g. `['numpy']`) and structured `testCases`.
 */
export function runPythonInWorker(userCode, testCode, {
  packages = [],
  testCases = null,
  timeoutMs = 5000,
  bootTimeoutMs = 25000,
  cdnUrl = DEFAULT_PYODIDE_URL,
  cdnUrls = PYODIDE_CDN_URLS,
} = {}) {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
    return Promise.resolve({
      ok: false,
      stdout: '',
      cases: {},
      error: 'Web Worker unavailable in this environment.',
      offline: true,
    });
  }

  const script = Array.isArray(testCases) && testCases.length
    ? buildStructuredVerificationScript(userCode, testCases)
    : buildVerificationScript(userCode, testCode);
  const id = ++reqSeq;
  const mirrors = resolvePyodideMirrors(cdnUrl, cdnUrls);
  const w = getWorker(mirrors);
  const needsDownload = !workerReady || packages.some((p) => !cachedPackages.has(p));
  const limit = needsDownload ? bootTimeoutMs : timeoutMs;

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
      const wasReady = !needsDownload;
      resetWorker();
      finish({
        ok: false,
        stdout: '',
        cases: {},
        error: wasReady
          ? `Execution timed out after ${Math.round(timeoutMs / 1000)}s (check for infinite loops).`
          : 'Timed out loading Python / NumPy runtime (offline or CDN blocked).',
        offline: !wasReady,
      });
    }, limit);

    const onMsg = (e) => {
      if (!e.data || e.data.id !== id) return;
      if (e.data.offline) {
        resetWorker();
        finish({ ok: false, stdout: '', cases: {}, error: e.data.error || 'Offline', offline: true });
        return;
      }
      workerReady = true;
      for (const p of packages) cachedPackages.add(p);
      const rawOut = String(e.data.stdout || '');
      const parsed = parseStructuredOutput(rawOut);
      const passed = !!e.data.ok && rawOut.includes(PASS_SENTINEL);
      finish({
        ok: passed,
        stdout: parsed.cleanStdout,
        cases: parsed.cases,
        error: passed ? '' : (e.data.error || 'Verification failed'),
        offline: false,
      });
    };

    const onErr = (err) => {
      resetWorker();
      finish({
        ok: false,
        stdout: '',
        cases: {},
        error: String(err?.message || 'Worker failed to load Python runtime'),
        offline: true,
      });
    };

    w.addEventListener('message', onMsg);
    w.addEventListener('error', onErr);
    w.postMessage({ id, script, packages });
  });
}
