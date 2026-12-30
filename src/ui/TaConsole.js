// ============================================================
// Zero-Backend TA Verifier & Class CSV Grader Modal (?ta=1)
// - Auto-opens when URL has ?ta=1 / ?ta=true / ?grader=1
// - Also reachable from Title Screen & Spellbook Study Report
// - Verifies ZH/EN P4A-XXXX-XXXX check-in lines & pyquest-save-v2.json
// - Exports UTF-8 BOM + formula-safe UCAS Gradebook CSV
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { QUESTIONS } from '../data/quizBank.js';
import { buildCertificateData } from '../core/certificate.js';
import { gradeBatchInputs, exportGradebookCsv } from '../core/taGrader.js';
import { getLang, t } from '../core/i18n.js';
import { isConfirmOpen } from './confirmModal.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let initialized = false;
let openFlag = false;
let uploadedFiles = []; // [{ name, content }]
let lastRows = [];

function getEls() {
  return {
    backdrop: document.getElementById('ta-backdrop'),
    title: document.getElementById('ta-title'),
    sub: document.getElementById('ta-sub'),
    paste: document.getElementById('ta-paste-input'),
    dropzone: document.getElementById('ta-dropzone'),
    dropLabel: document.getElementById('ta-drop-label'),
    fileList: document.getElementById('ta-file-list'),
    fileInput: document.getElementById('ta-file-input'),
    btnVerify: document.getElementById('ta-btn-verify'),
    btnSample: document.getElementById('ta-btn-sample'),
    btnCsv: document.getElementById('ta-btn-csv'),
    btnClear: document.getElementById('ta-btn-clear'),
    summary: document.getElementById('ta-summary'),
    results: document.getElementById('ta-results'),
    feedback: document.getElementById('ta-feedback'),
    btnClose: document.getElementById('ta-close'),
  };
}

export function isTaConsoleOpen() {
  return openFlag;
}

function buildSampleCheckInText() {
  const lang = getLang();
  const date = new Date().toISOString().slice(0, 10);
  const mkG = ({ hardcore, cleared, solved, ranks }) => {
    const progress = {};
    const chapterStats = {};
    for (const ch of CHAPTERS) {
      progress[ch.id] = { done: ch.id <= cleared, shards: ch.id <= cleared ? ch.shardsNeeded : 0, shardsNeeded: ch.shardsNeeded };
      chapterStats[ch.id] = {
        attempts: ch.id <= cleared ? 5 : 0,
        firstTry: ch.id <= cleared ? (ranks[ch.id - 1] === 'S' ? 5 : 4) : 0,
        damageTaken: ch.id <= cleared ? 1 : 0,
        bestRank: ranks[ch.id - 1] || null,
      };
    }
    return {
      startTime: Date.now() - 900_000,
      hardcore,
      qAnswered: new Set(Object.keys(QUESTIONS).slice(0, solved)),
      firstTrySolved: new Set(Object.keys(QUESTIONS).slice(0, Math.max(0, solved - 2))),
      mistakes: {},
      progress,
      chapterStats,
    };
  };

  const validStd = buildCertificateData(
    mkG({ hardcore: false, cleared: Math.min(5, CHAPTERS.length), solved: 38, ranks: ['S', 'S', 'A', 'S', 'A'] }),
    { studentName: lang === 'en' ? 'Lin Xing' : '林星河', studentId: '2026180001', chapters: CHAPTERS, questions: QUESTIONS, issuedDate: date, lang },
  );
  const validHc = buildCertificateData(
    mkG({ hardcore: true, cleared: CHAPTERS.length, solved: 96, ranks: CHAPTERS.map((_, i) => (i === 5 ? 'A' : 'S')) }),
    { studentName: lang === 'en' ? 'Su Nuo' : '苏诺瓦', studentId: '2026180002', chapters: CHAPTERS, questions: QUESTIONS, issuedDate: date, lang },
  );
  const forgedBase = buildCertificateData(
    mkG({ hardcore: false, cleared: 2, solved: 12, ranks: ['A', 'B'] }),
    { studentName: lang === 'en' ? 'Tampered Demo' : '篡改示例', studentId: '2026180099', chapters: CHAPTERS, questions: QUESTIONS, issuedDate: date, lang },
  );
  // Hand-tamper 2/N -> N/N so the TA Console immediately showcases crimson checksum rejection
  const tamperedLine = forgedBase.checkInLine
    .replace(`2/${CHAPTERS.length}`, `${CHAPTERS.length}/${CHAPTERS.length}`)
    .replace('W3:- W4:-', 'W3:S W4:S');

  return [validStd.checkInLine, validHc.checkInLine, tamperedLine].join('\n');
}

function setFeedback(msg, kind = '') {
  const { feedback } = getEls();
  if (!feedback) return;
  feedback.textContent = msg;
  feedback.className = kind;
}

function renderChromeText() {
  const els = getEls();
  if (!els.backdrop) return;
  if (els.title) els.title.textContent = t('🎓 助教核验与班级成绩导出台 (免后端)', '🎓 TA Verifier & Class CSV Grader (Zero-Backend)');
  if (els.sub) {
    els.sub.textContent = t(
      '粘贴学生微信/Sakai 提交的 P4A-XXXX-XXXX 核验行，或拖入多份 pyquest-save-v2.json 存档，一键校验防篡改并导出 UCAS 成绩单 CSV。',
      'Paste student P4A-XXXX-XXXX check-in lines or drop multiple pyquest-save-v2.json backups to verify checksums & export a UCAS Gradebook CSV.',
    );
  }
  if (els.paste) {
    els.paste.placeholder = t(
      '在此粘贴一行或多行核验码（支持中文/英文及 ★ 极限观星认证）…',
      'Paste one or more ZH/EN check-in lines here (supports ★ HARDCORE)…',
    );
  }
  if (els.dropLabel) {
    els.dropLabel.textContent = t(
      '📂 点击选择或拖入学生存档 (.json，可多选；支持「学号_姓名.json」自动识别)',
      '📂 Click or drop student save files (.json, multi-file; auto-parses ID_Name.json)',
    );
  }
  if (els.btnVerify) els.btnVerify.textContent = t('🔍 批量核验', '🔍 Verify Batch');
  if (els.btnSample) els.btnSample.textContent = t('🧪 填入示例', '🧪 Load Sample');
  if (els.btnCsv) els.btnCsv.textContent = t('📥 导出成绩单 CSV', '📥 Download CSV');
  if (els.btnClear) els.btnClear.textContent = t('清空', 'Clear');
  if (els.btnClose) els.btnClose.textContent = t('关闭 (Esc)', 'Close (Esc)');
  renderFileChips();
}

function renderFileChips() {
  const { fileList } = getEls();
  if (!fileList) return;
  if (!uploadedFiles.length) {
    fileList.innerHTML = `<span class="ta-muted">${t('暂未载入 .json 存档', 'No .json files loaded')}</span>`;
    return;
  }
  fileList.innerHTML = uploadedFiles
    .map((f, i) => `<span class="ta-file-chip">${esc(f.name)}<button type="button" data-rm-file="${i}" aria-label="Remove">×</button></span>`)
    .join('');
  fileList.querySelectorAll('[data-rm-file]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(btn.dataset.rmFile);
      uploadedFiles.splice(idx, 1);
      renderFileChips();
      runVerify();
    });
  });
}

function statusBadgeHtml(r) {
  if (r.status === 'valid') return `<span class="ta-badge ta-badge--ok">✅ ${t('通过', 'Valid')}</span>`;
  if (r.status === 'tampered') return `<span class="ta-badge ta-badge--bad">❌ ${t('篡改', 'Tampered')}</span>`;
  if (r.status === 'invalid_save') return `<span class="ta-badge ta-badge--bad">❌ ${t('非法存档', 'Bad Save')}</span>`;
  return `<span class="ta-badge ta-badge--warn">⚠️ ${t('格式错', 'Malformed')}</span>`;
}

export function runVerify() {
  const els = getEls();
  if (!els.backdrop) return { rows: [], summary: { total: 0, validCount: 0, invalidCount: 0, hardcoreCount: 0 } };
  const batch = gradeBatchInputs({
    text: els.paste?.value || '',
    files: uploadedFiles,
    chapters: CHAPTERS,
    questions: QUESTIONS,
  });
  lastRows = batch.rows;

  if (els.summary) {
    const s = batch.summary;
    els.summary.innerHTML = `
      <span class="ta-pill">${t('总计', 'Total')}: <b>${s.total}</b></span>
      <span class="ta-pill ta-pill--ok">✅ ${t('通过', 'Valid')}: <b>${s.validCount}</b></span>
      <span class="ta-pill ta-pill--bad">❌ ${t('异常', 'Invalid')}: <b>${s.invalidCount}</b></span>
      <span class="ta-pill ta-pill--hc">★ ${t('极限', 'Hardcore')}: <b>${s.hardcoreCount}</b></span>
    `;
  }
  if (els.btnCsv) els.btnCsv.disabled = batch.rows.length === 0;

  if (!els.results) return batch;
  if (!batch.rows.length) {
    els.results.innerHTML = `<div class="ta-empty">${t(
      '粘贴核验行或拖入学生 .json 存档后点击「批量核验」，也可点「填入示例」体验防篡改检测。',
      'Paste check-in lines or drop .json saves, then click Verify Batch (or click Load Sample to preview tamper detection).',
    )}</div>`;
    return batch;
  }

  const bodyRows = batch.rows.map((r) => {
    const rankStr = r.source === 'bossrush'
      ? `<span class="mn-rank mn-rank--${esc(r.rank || 'B')}">⚔️ ${esc(r.timeLabel || '')} · ${esc(r.rank || 'B')} (${r.hits ?? 0} hits)</span>`
      : ((r.ranks || []).map((rk, i) => (
        rk ? `<span class="mn-rank mn-rank--${rk}">Ch.${i + 1}:${rk}</span>` : ''
      )).filter(Boolean).join(' ') || '<span class="ta-muted">—</span>');
    const hcBadge = r.hardcore ? `<span class="ta-hc-tag">★ HC</span>` : '';
    const codeHtml = r.status === 'tampered'
      ? `<span class="ta-code-bad" title="Expected ${esc(r.expectedCode)}">${esc(r.checkCode)}</span>`
      : `<code>${esc(r.checkCode || '—')}</code>`;
    const growthBadge = r.growth
      ? `<div class="ta-id">✦ Lv.${r.growth.level} · ${esc(t(r.growth.jobNameZh, r.growth.jobNameEn))} · ${r.growth.jpTotal} JP · ${r.growth.skillsMastered}/${r.growth.totalSkills}</div>`
      : '';
    const who = r.studentName
      ? `<b>${esc(r.studentName)}</b> ${hcBadge}<div class="ta-id">${esc(r.studentId)}</div>${growthBadge}`
      : `<span class="ta-muted">${esc(r.raw?.slice(0, 38) || '—')}</span>`;
    return `
      <tr class="ta-row--${esc(r.status)}">
        <td>${statusBadgeHtml(r)}</td>
        <td>${who}</td>
        <td class="ta-num">${r.doneCount}/${r.totalChapters}</td>
        <td class="ta-num">${r.solvedUnique}/${r.totalQuestions}</td>
        <td class="ta-num">${r.accuracyPct}%</td>
        <td class="ta-ranks">${rankStr}</td>
        <td>${codeHtml}</td>
      </tr>`;
  }).join('');

  els.results.innerHTML = `
    <table class="ta-table">
      <thead>
        <tr>
          <th>${t('状态', 'Status')}</th>
          <th>${t('学生 / 学号', 'Student')}</th>
          <th>${t('章节', 'Ch.')}</th>
          <th>${t('题库', 'Bank')}</th>
          <th>${t('首答', '1st%')}</th>
          <th>${t('章节评级', 'Ranks')}</th>
          <th>${t('核验码', 'Check Code')}</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>`;
  return batch;
}

async function ingestFiles(fileListObj) {
  const files = [...(fileListObj || [])];
  if (!files.length) return;
  for (const f of files) {
    try {
      const content = await f.text();
      uploadedFiles.push({ name: f.name || 'save.json', content });
    } catch {
      uploadedFiles.push({ name: f.name || 'save.json', content: '' });
    }
  }
  renderFileChips();
  runVerify();
  setFeedback(t(`✓ 已载入 ${files.length} 份存档文件`, `✓ Loaded ${files.length} save file(s)`), 'ok');
}

function downloadCsv() {
  if (!lastRows.length) return;
  const csv = exportGradebookCsv(lastRows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `pyquest-ucas-gradebook-${today}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setFeedback(t(`✓ 已导出 ${lastRows.length} 条记录至 CSV`, `✓ Exported ${lastRows.length} row(s) to CSV`), 'ok');
}

export function openTaConsole({ prefillText = '' } = {}) {
  initTaConsole();
  const els = getEls();
  if (!els.backdrop) return;
  openFlag = true;
  els.backdrop.classList.add('show');
  renderChromeText();
  if (prefillText && els.paste) {
    const existing = els.paste.value.trim();
    if (!existing.includes(prefillText.trim())) {
      els.paste.value = existing ? `${existing}\n${prefillText}` : prefillText;
    }
  }
  runVerify();
}

export function closeTaConsole() {
  const els = getEls();
  openFlag = false;
  els.backdrop?.classList.remove('show');
}

export function initTaConsole() {
  if (initialized || typeof document === 'undefined') return;
  const els = getEls();
  if (!els.backdrop) return;
  initialized = true;

  renderChromeText();

  // Capture-phase key guard: Esc closes ONLY TaConsole; typing never leaks to Phaser/Spellbook
  document.addEventListener('keydown', (e) => {
    if (!openFlag || isConfirmOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeTaConsole();
      return;
    }
    if (els.backdrop.contains(e.target) || e.target === document.body) {
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('pyquest:lang', () => {
    if (openFlag) {
      renderChromeText();
      runVerify();
    }
  });

  els.btnVerify?.addEventListener('click', () => {
    const batch = runVerify();
    setFeedback(
      t(
        `核验完成：共 ${batch.summary.total} 条（通过 ${batch.summary.validCount}，异常 ${batch.summary.invalidCount}）`,
        `Verified ${batch.summary.total} row(s): ${batch.summary.validCount} valid, ${batch.summary.invalidCount} invalid`,
      ),
      batch.summary.invalidCount > 0 ? 'warn' : 'ok',
    );
  });

  els.btnSample?.addEventListener('click', () => {
    if (els.paste) els.paste.value = buildSampleCheckInText();
    runVerify();
    setFeedback(t('已填入 3 条示例（含 1 条篡改检测演示）', 'Loaded 3 sample lines (including 1 tamper demo)'), 'ok');
  });

  els.btnCsv?.addEventListener('click', downloadCsv);

  els.btnClear?.addEventListener('click', () => {
    if (els.paste) els.paste.value = '';
    uploadedFiles = [];
    lastRows = [];
    if (els.fileInput) els.fileInput.value = '';
    renderFileChips();
    runVerify();
    setFeedback('');
  });

  els.btnClose?.addEventListener('click', closeTaConsole);
  els.backdrop.addEventListener('click', (e) => {
    if (e.target === els.backdrop) closeTaConsole();
  });

  els.fileInput?.addEventListener('change', async (e) => {
    await ingestFiles(e.target.files);
    e.target.value = '';
  });

  if (els.dropzone) {
    els.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      els.dropzone.classList.add('dragover');
    });
    els.dropzone.addEventListener('dragleave', () => els.dropzone.classList.remove('dragover'));
    els.dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      els.dropzone.classList.remove('dragover');
      await ingestFiles(e.dataTransfer?.files);
    });
  }
}
