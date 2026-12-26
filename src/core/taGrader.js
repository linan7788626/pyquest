// ============================================================
// Zero-Backend TA Verifier & Class CSV Grader (?ta=1)
// - Parses & cryptographically checks ZH/EN P4A-XXXX-XXXX check-in lines
//   (Standard & ★ HARDCORE), catching tampered fields/tags/codes
// - Evaluates uploaded pyquest-save-v2.json backups without mutating G
// - Exports UTF-8 BOM + CSV-formula-safe UCAS Gradebook CSV
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { QUESTIONS } from '../data/quizBank.js';
import { computeCheckCode, buildCertificateData } from './certificate.js';
import { parseBossRushCheckInLine } from './bossRush.js';
import { isValidSavePayload } from './save.js';
import { summarizeGrowth } from './growth.js';

const CSV_HEADERS = [
  'Status', 'Source', 'StudentName', 'StudentID',
  'ChaptersCleared', 'TotalChapters', 'QuestionsMastered', 'TotalQuestions',
  'AccuracyPct', 'Hardcore',
  'W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11',
  'IssuedDate', 'CheckCode',
];

/** Detect TA Grader URL mode (?ta=1, ?ta=true, ?grader=1) */
export function isTaMode(search = '') {
  if (!search) return false;
  const params = new URLSearchParams(String(search));
  const ta = (params.get('ta') || '').trim().toLowerCase();
  const grader = (params.get('grader') || '').trim().toLowerCase();
  return ta === '1' || ta === 'true' || grader === '1' || grader === 'true';
}

/** Extract studentId + studentName from common homework upload filenames */
export function parseFilenameIdentity(filename = '') {
  const base = String(filename || '')
    .replace(/^.*[/\\]/, '')
    .replace(/\.json$/i, '')
    .trim();
  if (!base) return { studentId: 'SAVE-FILE', studentName: 'save' };

  // Pattern 1: 2026180099_李华 or 2026180099-李华-pyquest-save-v2
  let m = base.match(/^(\d{6,20})[\s_-]+(.+?)(?:[\s_-]*pyquest-save.*)?$/i);
  if (m) return { studentId: m[1].trim(), studentName: m[2].trim() };

  // Pattern 2: 李华-2026180099 or 李华_2026180099_pyquest-save-v2
  m = base.match(/^(.+?)[\s_-]+(\d{6,20})(?:[\s_-]*pyquest-save.*)?$/i);
  if (m) return { studentId: m[2].trim(), studentName: m[1].trim() };

  return { studentId: 'SAVE-FILE', studentName: base };
}

function makeInvalidRow({ source, status, studentName = '', studentId = '', raw = '', reason = '' }) {
  return {
    valid: false,
    status,
    source,
    studentName,
    studentId,
    doneCount: 0,
    totalChapters: CHAPTERS.length,
    solvedUnique: 0,
    totalQuestions: Object.keys(QUESTIONS).length,
    accuracyPct: 0,
    ranks: Array(CHAPTERS.length).fill(null),
    hardcore: false,
    issuedDate: '',
    checkCode: '',
    expectedCode: '',
    raw,
    reason,
  };
}

/** Parse and verify a single ZH or EN check-in line (Campaign OR Boss Rush leaderboard) */
export function parseCheckInLine(rawLine) {
  const raw = String(rawLine || '').trim();
  if (/\[PyQuest(?:\s*·)?\s*(?:BossRush|车轮战)\]/.test(raw)) {
    return parseBossRushCheckInLine(raw);
  }
  const idx = raw.indexOf('[PyQuest');
  if (idx < 0) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', raw, reason: 'missing_header' });
  }
  const normalized = raw.slice(idx).trim();
  const segments = normalized.split(/\s*[|｜]\s*/);
  if (segments.length !== 7 && segments.length !== 8) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', raw, reason: 'segment_count' });
  }

  // Segment 0: [PyQuest · P4A@UCAS] Name（ID） or [PyQuest P4A@UCAS] Name (ID)
  // Greedy (.+) captures names containing parentheses before the final (ID)
  const headM = segments[0].match(/^\[PyQuest(?:\s*·)?\s*P4A@UCAS\]\s*(.+)\s*[（(]([^）)]+)[）)]$/);
  if (!headM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', raw, reason: 'header_format' });
  }
  const studentName = headM[1].trim();
  const studentId = headM[2].trim();

  // Segment 1: 通关 3/7 章 or 3/7 Chapters
  const chM = segments[1].match(/^(?:通关\s*)?(\d+)\s*\/\s*(\d+)\s*(?:章|Chapters)$/);
  if (!chM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'chapters_format' });
  }
  const doneCount = Number(chM[1]);
  const totalChapters = Number(chM[2]);

  // Segment 2: 掌握 4/276 题 or 4/276 Mastered
  const qM = segments[2].match(/^(?:掌握\s*)?(\d+)\s*\/\s*(\d+)\s*(?:题|Mastered)$/);
  if (!qM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'questions_format' });
  }
  const solvedUnique = Number(qM[1]);
  const totalQuestions = Number(qM[2]);

  // Segment 3: 首次正确率 88% or 88% 1st-Try
  const accM = segments[3].match(/^(?:首次正确率\s*)?(\d+)%(?:\s*1st-Try)?$/);
  if (!accM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'accuracy_format' });
  }
  const accuracyPct = Number(accM[1]);

  // Segment 4: W1:S W2:A ... (one rank per chapter; W is the legacy wire prefix)
  const rankTokens = segments[4].trim().split(/\s+/);
  if (rankTokens.length !== totalChapters) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'ranks_length' });
  }
  const ranks = [];
  for (let i = 0; i < rankTokens.length; i++) {
    const rm = rankTokens[i].match(/^W(\d+):([SAB-])$/);
    if (!rm || Number(rm[1]) !== i + 1) {
      return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'ranks_format' });
    }
    ranks.push(rm[2] === '-' ? null : rm[2]);
  }

  let hardcore = false;
  let offset = 5;
  if (segments.length === 8) {
    if (!/^★\s*(?:HARDCORE|极限观星认证)$/.test(segments[5].trim())) {
      return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'hardcore_tag' });
    }
    hardcore = true;
    offset = 6;
  }

  const dateM = segments[offset].match(/^(?:Date:|日期)\s*(\d{4}-\d{2}-\d{2})$/);
  if (!dateM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'date_format' });
  }
  const issuedDate = dateM[1];

  const codeM = segments[offset + 1].match(/^(?:Code:|核验码)\s*(P4A-[A-Z0-9]{4}-[A-Z0-9]{4})$/);
  if (!codeM) {
    return makeInvalidRow({ source: 'checkin', status: 'malformed', studentName, studentId, raw, reason: 'code_format' });
  }
  const checkCode = codeM[1];

  const expectedCode = computeCheckCode({
    studentName,
    studentId,
    doneCount,
    totalChapters,
    solvedUnique,
    accuracyPct,
    ranks,
    issuedDate,
    hardcore,
  });

  const valid = checkCode === expectedCode;
  return {
    valid,
    status: valid ? 'valid' : 'tampered',
    source: 'checkin',
    studentName,
    studentId,
    doneCount,
    totalChapters,
    solvedUnique,
    totalQuestions,
    accuracyPct,
    ranks,
    hardcore,
    issuedDate,
    checkCode,
    expectedCode,
    raw,
    reason: valid ? '' : 'checksum_mismatch',
  };
}

/** Validate and summarize a pyquest-save-v2.json string without mutating global G */
export function evaluateSaveJsonForTa(rawJson, filename = 'save.json', {
  chapters = CHAPTERS,
  questions = QUESTIONS,
  issuedDate = null,
} = {}) {
  const { studentId, studentName } = parseFilenameIdentity(filename);
  let d;
  try {
    d = JSON.parse(String(rawJson || ''));
  } catch {
    return makeInvalidRow({ source: 'save', status: 'invalid_save', studentName, studentId, raw: filename, reason: 'json_parse' });
  }
  if (!isValidSavePayload(d) || d.v !== 2) {
    return makeInvalidRow({ source: 'save', status: 'invalid_save', studentName, studentId, raw: filename, reason: 'schema_invalid' });
  }

  const progress = {};
  const chapterStats = {};
  for (const ch of chapters) {
    const saved = d.progress?.[ch.id];
    progress[ch.id] = {
      shards: saved?.shards ?? 0,
      shardsNeeded: ch.shardsNeeded,
      gateOpen: !!saved?.gateOpen,
      bossShielded: saved?.bossShielded !== false,
      bossDefeated: !!saved?.bossDefeated,
      done: !!saved?.done,
    };
    const st = d.chapterStats?.[ch.id];
    chapterStats[ch.id] = {
      attempts: st?.attempts ?? 0,
      firstTry: st?.firstTry ?? 0,
      damageTaken: st?.damageTaken ?? 0,
      bestRank: st?.bestRank ?? null,
    };
  }

  const snapG = {
    startTime: d.startTime || Date.now(),
    hardcore: !!d.hardcore,
    qAnswered: new Set(d.qAnswered || []),
    firstTrySolved: new Set(d.firstTrySolved || []),
    mistakes: { ...(d.mistakes || {}) },
    progress,
    chapterStats,
  };

  const resolvedDate = issuedDate || (
    Number.isFinite(d.savedAt) && d.savedAt > 0
      ? new Date(d.savedAt).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10)
  );

  const cert = buildCertificateData(snapG, {
    studentName,
    studentId,
    chapters,
    questions,
    issuedDate: resolvedDate,
    lang: 'zh',
  });

  return {
    valid: true,
    status: 'valid',
    source: 'save',
    studentName: cert.studentName,
    studentId: cert.studentId,
    doneCount: cert.doneCount,
    totalChapters: cert.totalChapters,
    solvedUnique: cert.solvedUnique,
    totalQuestions: cert.totalQuestions,
    accuracyPct: cert.accuracyPct,
    ranks: cert.ranks,
    hardcore: cert.hardcore,
    issuedDate: cert.issuedDate,
    checkCode: cert.checkCode,
    expectedCode: cert.checkCode,
    growth: summarizeGrowth(d.growth),
    raw: filename,
    reason: '',
  };
}

/** Grade a mixed batch of pasted check-in lines and JSON save files */
export function gradeBatchInputs({
  text = '',
  files = [],
  chapters = CHAPTERS,
  questions = QUESTIONS,
} = {}) {
  const rows = [];
  const lines = String(text || '').split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    rows.push(parseCheckInLine(line));
  }
  for (const file of (files || [])) {
    rows.push(evaluateSaveJsonForTa(file?.content, file?.name || 'save.json', { chapters, questions }));
  }
  const validCount = rows.filter((r) => r.valid).length;
  const invalidCount = rows.length - validCount;
  const hardcoreCount = rows.filter((r) => r.valid && r.hardcore).length;
  return {
    rows,
    summary: {
      total: rows.length,
      validCount,
      invalidCount,
      hardcoreCount,
    },
  };
}

function csvCell(val) {
  let s = val == null ? '' : String(val);
  // Neutralize spreadsheet formula injection while keeping unranked '-' placeholder clean
  if (/^[=+@\t\r]|^-.+/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

/** Export graded rows as UTF-8 BOM RFC-4180 CSV for Excel / UCAS Gradebook */
export function exportGradebookCsv(rows = []) {
  const out = [CSV_HEADERS.join(',')];
  for (const r of (rows || [])) {
    // The gradebook has one column per week; paired weeks share a campaign rank.
    const ranks = CHAPTERS.flatMap((ch, i) => ch.weeks.map(week => {
      const index = r.totalChapters === CHAPTERS.length ? i : week - 1;
      return r.ranks?.[index] || '-';
    }));
    const cols = [
      r.status || (r.valid ? 'valid' : 'invalid'),
      r.source || 'checkin',
      r.studentName || '',
      r.studentId || '',
      r.doneCount ?? 0,
      r.totalChapters ?? CHAPTERS.length,
      r.solvedUnique ?? 0,
      r.totalQuestions ?? Object.keys(QUESTIONS).length,
      r.accuracyPct ?? 0,
      r.hardcore ? 'HARDCORE' : 'STANDARD',
      ...ranks,
      r.issuedDate || '',
      r.checkCode || '',
    ];
    out.push(cols.map(csvCell).join(','));
  }
  return `\uFEFF${out.join('\r\n')}`;
}
