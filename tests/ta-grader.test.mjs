import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { G, resetState } from '../src/core/state.js';
import { buildCertificateData } from '../src/core/certificate.js';
import { CHAPTERS } from '../src/data/chapters.js';
import { QUESTIONS } from '../src/data/quizBank.js';
import {
  isTaMode,
  parseFilenameIdentity,
  parseCheckInLine,
  evaluateSaveJsonForTa,
  gradeBatchInputs,
  exportGradebookCsv,
} from '../src/core/taGrader.js';

function makeSampleState({ hardcore = false, cleared = 3 } = {}) {
  resetState({ hardcore });
  G.qAnswered = new Set(['v1_a', 'v2_a', 'v3_a', 'f1_a']);
  G.firstTrySolved = new Set(['v1_a', 'v2_a', 'v3_a']);
  for (let i = 1; i <= cleared; i++) {
    G.progress[i].done = true;
    G.progress[i].shards = CHAPTERS[i - 1].shardsNeeded;
    G.chapterStats[i].attempts = 4;
    G.chapterStats[i].firstTry = i === 1 ? 4 : 3;
    G.chapterStats[i].bestRank = i === 1 ? 'S' : 'A';
  }
  return G;
}

describe('taGrader: isTaMode URL detection', () => {
  it('activates for ?ta=1, ?ta=true, ?grader=1, and combined params', () => {
    assert.equal(isTaMode('?ta=1'), true);
    assert.equal(isTaMode('?ta=true'), true);
    assert.equal(isTaMode('?week=3&ta=1'), true);
    assert.equal(isTaMode('?grader=1'), true);
  });

  it('stays false for empty, ?ta=0, or unrelated params', () => {
    assert.equal(isTaMode(''), false);
    assert.equal(isTaMode('?ta=0'), false);
    assert.equal(isTaMode('?week=5'), false);
  });
});

describe('taGrader: parseCheckInLine verification & tamper detection', () => {
  it('verifies valid ZH check-in line', () => {
    const state = makeSampleState({ hardcore: false, cleared: 3 });
    const cert = buildCertificateData(state, {
      studentName: '王小明',
      studentId: '2026180001',
      chapters: CHAPTERS,
      questions: QUESTIONS,
      issuedDate: '2026-12-17',
      lang: 'zh',
    });
    const res = parseCheckInLine(cert.checkInLine);
    assert.equal(res.valid, true);
    assert.equal(res.status, 'valid');
    assert.equal(res.source, 'checkin');
    assert.equal(res.studentName, '王小明');
    assert.equal(res.studentId, '2026180001');
    assert.equal(res.doneCount, 3);
    assert.equal(res.totalChapters, CHAPTERS.length);
    assert.equal(res.solvedUnique, 4);
    assert.equal(res.hardcore, false);
    assert.equal(res.issuedDate, '2026-12-17');
    assert.equal(res.checkCode, cert.checkCode);
    assert.deepEqual(res.ranks.slice(0, 4), ['S', 'A', 'A', null]);
  });

  it('verifies valid EN + HARDCORE lines, leading list prefixes, and parenthesized names', () => {
    const state = makeSampleState({ hardcore: true, cleared: 5 });
    const certEn = buildCertificateData(state, {
      studentName: 'Zhang San (Astro)',
      studentId: '2026180002',
      chapters: CHAPTERS,
      questions: QUESTIONS,
      issuedDate: '2026-12-17',
      lang: 'en',
    });
    const resEn = parseCheckInLine(`  1. ${certEn.checkInLine}  `);
    assert.equal(resEn.valid, true);
    assert.equal(resEn.status, 'valid');
    assert.equal(resEn.hardcore, true);
    assert.equal(resEn.studentName, 'Zhang San (Astro)');
    assert.equal(resEn.studentId, '2026180002');

    const certZh = buildCertificateData(state, {
      studentName: '张三 (天文系)',
      studentId: '2026180003',
      chapters: CHAPTERS,
      questions: QUESTIONS,
      issuedDate: '2026-12-17',
      lang: 'zh',
    });
    // Also tolerate ASCII pipe normalization from WeChat/Sakai copy-paste
    const resZh = parseCheckInLine(certZh.checkInLine.replaceAll('｜', '|'));
    assert.equal(resZh.valid, true);
    assert.equal(resZh.hardcore, true);
    assert.equal(resZh.studentName, '张三 (天文系)');
    assert.equal(resZh.studentId, '2026180003');
  });

  it('flags tampered fields, forged HARDCORE tag, or modified code as tampered', () => {
    const state = makeSampleState({ hardcore: false, cleared: 3 });
    const cert = buildCertificateData(state, {
      studentName: '王小明',
      studentId: '2026180001',
      chapters: CHAPTERS,
      questions: QUESTIONS,
      issuedDate: '2026-12-17',
      lang: 'en',
    });
    // Tamper 3/N -> N/N
    const editedChapters = cert.checkInLine.replace(`3/${CHAPTERS.length} Chapters`, `${CHAPTERS.length}/${CHAPTERS.length} Chapters`);
    const r1 = parseCheckInLine(editedChapters);
    assert.equal(r1.valid, false);
    assert.equal(r1.status, 'tampered');
    assert.equal(r1.doneCount, CHAPTERS.length);
    assert.notEqual(r1.checkCode, r1.expectedCode);

    // Forge HARDCORE tag
    const forgedHc = cert.checkInLine.replace(' | Date:', ' | ★ HARDCORE | Date:');
    const r2 = parseCheckInLine(forgedHc);
    assert.equal(r2.valid, false);
    assert.equal(r2.status, 'tampered');
    assert.equal(r2.hardcore, true);

    // Wrong code
    const badCode = cert.checkInLine.replace(cert.checkCode, 'P4A-0000-ZZZZ');
    const r3 = parseCheckInLine(badCode);
    assert.equal(r3.valid, false);
    assert.equal(r3.status, 'tampered');
    assert.equal(r3.checkCode, 'P4A-0000-ZZZZ');
    assert.equal(r3.expectedCode, cert.checkCode);
  });

  it('flags malformed garbage lines cleanly', () => {
    const res = parseCheckInLine('hello world not a pyquest line');
    assert.equal(res.valid, false);
    assert.equal(res.status, 'malformed');
  });
});

describe('taGrader: evaluateSaveJsonForTa (no global G mutation)', () => {
  it('parses homework filenames cleanly', () => {
    assert.deepEqual(parseFilenameIdentity('2026180099_李华.json'), { studentId: '2026180099', studentName: '李华' });
    assert.deepEqual(parseFilenameIdentity('李华-2026180099-pyquest-save-v2.json'), { studentId: '2026180099', studentName: '李华' });
    assert.deepEqual(parseFilenameIdentity('pyquest-save-v2.json'), { studentId: 'SAVE-FILE', studentName: 'pyquest-save-v2' });
  });

  it('evaluates valid v2 save JSON (Standard & Hardcore) without mutating global G', () => {
    resetState({ hardcore: false });
    G.current = 1;
    G.hearts = 6;
    const beforeCurrent = G.current;
    const beforeHardcore = G.hardcore;
    const beforeAnsweredSize = G.qAnswered.size;

    const payload = {
      v: 2,
      savedAt: Date.UTC(2026, 11, 17),
      startTime: Date.UTC(2026, 11, 17) - 600_000,
      hearts: 4,
      maxHearts: 4,
      hardcore: true,
      current: 4,
      answered: ['v1', 'v2'],
      qAnswered: ['v1_a', 'v2_a', 'f1_a'],
      runeRolls: {},
      mistakes: { f2_a: 1 },
      firstTrySolved: ['v1_a', 'v2_a'],
      chapterStats: {
        1: { attempts: 2, firstTry: 2, damageTaken: 0, bestRank: 'S' },
        2: { attempts: 2, firstTry: 1, damageTaken: 1, bestRank: 'A' },
      },
      chestsOpened: [],
      unlockedCloaks: ['classic'],
      activeCloak: 'classic',
      bounties: [],
      progress: {
        1: { shards: 5, gateOpen: true, bossShielded: false, bossDefeated: true, done: true },
        2: { shards: 5, gateOpen: true, bossShielded: false, bossDefeated: true, done: true },
      },
    };

    const res = evaluateSaveJsonForTa(JSON.stringify(payload), '2026180099_李华.json');
    assert.equal(res.valid, true);
    assert.equal(res.status, 'valid');
    assert.equal(res.source, 'save');
    assert.equal(res.studentId, '2026180099');
    assert.equal(res.studentName, '李华');
    assert.equal(res.doneCount, 2);
    assert.equal(res.solvedUnique, 3);
    assert.equal(res.accuracyPct, 75);
    assert.equal(res.hardcore, true);
    assert.equal(res.issuedDate, '2026-12-17');
    assert.match(res.checkCode, /^P4A-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    assert.deepEqual(res.ranks.slice(0, 3), ['S', 'A', null]);

    // Global G must remain completely untouched
    assert.equal(G.current, beforeCurrent);
    assert.equal(G.hardcore, beforeHardcore);
    assert.equal(G.qAnswered.size, beforeAnsweredSize);
  });

  it('rejects invalid JSON, v1/v3 versions, and schema violations', () => {
    assert.equal(evaluateSaveJsonForTa('{bad json', 'broken.json').status, 'invalid_save');
    assert.equal(evaluateSaveJsonForTa(JSON.stringify({ v: 1, hearts: 6 }), 'old.json').status, 'invalid_save');
    assert.equal(evaluateSaveJsonForTa(JSON.stringify({ v: 3, hearts: 6 }), 'future.json').status, 'invalid_save');
    assert.equal(evaluateSaveJsonForTa(JSON.stringify({ v: 2, hearts: 10, maxHearts: 6 }), 'cheat.json').status, 'invalid_save');
    assert.equal(evaluateSaveJsonForTa(JSON.stringify({ v: 2, activeCloak: 'hacked' }), 'cloak.json').status, 'invalid_save');
  });
});

describe('taGrader: gradeBatchInputs & exportGradebookCsv', () => {
  it('combines pasted lines and JSON files, counts summary, and outputs formula-safe UTF-8 BOM CSV', () => {
    const state = makeSampleState({ hardcore: true, cleared: 2 });
    const cert = buildCertificateData(state, {
      studentName: '=HYPERLINK("http://evil"), "Alice"',
      studentId: '+2026180010',
      chapters: CHAPTERS,
      questions: QUESTIONS,
      issuedDate: '2026-12-17',
      lang: 'en',
    });
    const tampered = cert.checkInLine.replace(`2/${CHAPTERS.length} Chapters`, `${CHAPTERS.length}/${CHAPTERS.length} Chapters`);

    const savePayload = JSON.stringify({
      v: 2,
      savedAt: Date.UTC(2026, 11, 17),
      hearts: 6,
      maxHearts: 6,
      hardcore: false,
      current: 2,
      qAnswered: ['v1_a'],
      chapterStats: { 1: { attempts: 1, firstTry: 1, damageTaken: 0, bestRank: 'S' } },
      progress: { 1: { shards: 5, gateOpen: true, bossShielded: false, bossDefeated: true, done: true } },
    });

    const batch = gradeBatchInputs({
      text: `\n${cert.checkInLine}\n\n${tampered}\n`,
      files: [{ name: '2026180011_Bob.json', content: savePayload }],
    });

    assert.equal(batch.rows.length, 3);
    assert.deepEqual(batch.summary, {
      total: 3,
      validCount: 2,
      invalidCount: 1,
      hardcoreCount: 1,
    });

    const csv = exportGradebookCsv(batch.rows);
    assert.equal(csv.startsWith('\uFEFF'), true);
    const lines = csv.slice(1).split('\r\n');
    assert.equal(
      lines[0],
      'Status,Source,StudentName,StudentID,ChaptersCleared,TotalChapters,QuestionsMastered,TotalQuestions,AccuracyPct,Hardcore,W1,W2,W3,W4,W5,W6,W7,W8,W9,W10,W11,IssuedDate,CheckCode',
    );
    // Formula injection neutralized & quotes escaped
    assert.ok(lines[1].includes(`"'=HYPERLINK(""http://evil""), ""Alice"""`), `unexpected CSV row: ${lines[1]}`);
    assert.ok(lines[1].includes(`'+2026180010`), `unexpected ID cell: ${lines[1]}`);
    // Unranked week placeholder '-' stays clean without leading apostrophe
    assert.ok(lines[1].includes(',S,A,-,-,-,-,-,-,-,-,-,'), `unranked '-' should remain unprefixed: ${lines[1]}`);
    const weekly = exportGradebookCsv([
      { totalChapters: 7, ranks: ['S', 'A', 'B', 'A', 'S', 'B', 'A'] },
      { totalChapters: 11, ranks: ['S', 'A', 'B', 'A', 'B', 'S', 'B', 'A', 'S', 'B', 'S'] },
    ]).split('\r\n');
    assert.equal(weekly[1].split(',').slice(10, 21).join(''), 'SABAASSBBAA');
    assert.equal(weekly[2].split(',').slice(10, 21).join(''), 'SABABSBASBS');
    // Negative formula like -2+3 is still guarded
    const csvNeg = exportGradebookCsv([{
      ...batch.rows[0],
      studentName: '-2+3',
      studentId: '@SUM(A1:A2)',
    }]);
    assert.ok(csvNeg.includes("'-2+3"));
    assert.ok(csvNeg.includes("'@SUM(A1:A2)"));
  });
});
