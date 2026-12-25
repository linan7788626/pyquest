// ============================================================
// Verifiable P4A@UCAS Course Completion Certificate (Zero Backend)
// - Pure deterministic checksum (`P4A-XXXX-XXXX`) for TA check-in verification
// - Renders a high-resolution 1200×800 Parchment Seal Certificate PNG on Canvas
// - Student name/ID cached separately in `pyquest:student` (never in save v2)
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { buildChapterReport } from './mastery.js';
import { computeIslandCompletion } from './islandCompletion.js';
import { loadBossRushBest, formatRushTime } from './bossRush.js';

const STUDENT_KEY = 'pyquest:student';

function fnv1a(str, seed = 0x811c9dc5) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function loadStudentProfile() {
  try {
    const raw = localStorage.getItem(STUDENT_KEY);
    if (!raw) return { name: '', id: '' };
    const p = JSON.parse(raw);
    return {
      name: typeof p?.name === 'string' ? p.name.slice(0, 40) : '',
      id: typeof p?.id === 'string' ? p.id.slice(0, 32) : '',
    };
  } catch {
    return { name: '', id: '' };
  }
}

export function saveStudentProfile({ name = '', id = '' } = {}) {
  try {
    localStorage.setItem(STUDENT_KEY, JSON.stringify({
      name: String(name).trim().slice(0, 40),
      id: String(id).trim().slice(0, 32),
    }));
  } catch { /* noop */ }
}

export function computeCheckCode(cert) {
  const ranksStr = (cert.ranks || []).map((r) => r || '-').join(',');
  const parts = [
    'P4A@UCAS-v1',
    String(cert.studentName || '').trim(),
    String(cert.studentId || '').trim(),
    String(cert.doneCount || 0),
    String(cert.totalChapters || CHAPTERS.length),
    String(cert.solvedUnique || 0),
    String(cert.accuracyPct || 0),
    ranksStr,
    String(cert.issuedDate || ''),
  ];
  if (cert.hardcore === true) parts.push('HARDCORE');
  const canonical = parts.join('|');
  const h1 = fnv1a(canonical, 0x811c9dc5).toString(36).toUpperCase().padStart(7, '0').slice(-4);
  const h2 = fnv1a(canonical + '#PYQUEST', 0x9e3779b1).toString(36).toUpperCase().padStart(7, '0').slice(-4);
  return `P4A-${h1}-${h2}`;
}

export function buildCertificateData(G, {
  studentName = '',
  studentId = '',
  chapters = CHAPTERS,
  questions = {},
  issuedDate = new Date().toISOString().slice(0, 10),
  lang = 'zh',
  islandPct = null,
  bossRushLabel = null,
} = {}) {
  const rep = buildChapterReport(G, chapters, questions);
  const rushBest = loadBossRushBest();
  const comp = computeIslandCompletion(G, rushBest);
  const resolvedIslandPct = islandPct != null ? Number(islandPct) : comp.completionPct;
  let resolvedRushLabel = bossRushLabel != null ? String(bossRushLabel) : '';
  if (bossRushLabel == null && rushBest) {
    if (rushBest.hardcoreBestMs != null) {
      resolvedRushLabel = `★${rushBest.hardcoreBestRank || 'A'} (${formatRushTime(rushBest.hardcoreBestMs)})`;
    } else if (rushBest.bestMs != null) {
      resolvedRushLabel = `${rushBest.bestRank || 'A'} (${formatRushTime(rushBest.bestMs)})`;
    }
  }
  const ranks = rep.rows.map((r) => r.bestRank || null);
  const elapsedSec = Math.max(0, Math.round((Date.now() - (G.startTime || Date.now())) / 1000));
  const mm = Math.floor(elapsedSec / 60);
  const ss = String(elapsedSec % 60).padStart(2, '0');
  const cert = {
    studentName: String(studentName || '').trim() || (lang === 'en' ? 'UCAS Adventurer' : '国科大勇者'),
    studentId: String(studentId || '').trim() || 'P4A-STUDENT',
    doneCount: rep.doneCount,
    totalChapters: rep.totalChapters,
    solvedUnique: rep.solvedUnique,
    totalQuestions: rep.totalQuestions,
    accuracyPct: rep.accuracyPct,
    ranks,
    hardcore: !!G?.hardcore,
    timeLabel: `${mm}:${ss}`,
    issuedDate,
    islandPct: resolvedIslandPct,
    bossRushLabel: resolvedRushLabel,
  };
  cert.checkCode = computeCheckCode(cert);
  const rankCompact = ranks.map((r, i) => `W${i + 1}:${r || '-'}`).join(' ');
  const hcTagEn = cert.hardcore ? ' | ★ HARDCORE' : '';
  const hcTagZh = cert.hardcore ? ' ｜ ★ 极限观星认证' : '';
  cert.checkInLine = lang === 'en'
    ? `[PyQuest P4A@UCAS] ${cert.studentName} (${cert.studentId}) | ${cert.doneCount}/${cert.totalChapters} Chapters | ${cert.solvedUnique}/${cert.totalQuestions} Mastered | ${cert.accuracyPct}% 1st-Try | ${rankCompact}${hcTagEn} | Date: ${cert.issuedDate} | Code: ${cert.checkCode}`
    : `[PyQuest · P4A@UCAS] ${cert.studentName}（${cert.studentId}）｜ 通关 ${cert.doneCount}/${cert.totalChapters} 章 ｜ 掌握 ${cert.solvedUnique}/${cert.totalQuestions} 题 ｜ 首次正确率 ${cert.accuracyPct}% ｜ ${rankCompact}${hcTagZh} ｜ 日期 ${cert.issuedDate} ｜ 核验码 ${cert.checkCode}`;
  return cert;
}

export function verifyCertificateData(cert) {
  if (!cert || typeof cert.checkCode !== 'string') return false;
  return cert.checkCode === computeCheckCode(cert);
}

/** Render a 1200×800 Parchment Seal Course Certificate PNG data URL */
export function renderCertificatePng(cert, lang = 'zh') {
  const W = 1200, H = 800;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const isEn = lang === 'en';

  // Parchment background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(1, '#f3e3c2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer & inner ornate borders
  ctx.strokeStyle = '#7c5527';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = '#d4a13c';
  ctx.lineWidth = 3;
  ctx.strokeRect(40, 40, W - 80, H - 80);

  // Header royal ribbon
  const rib = ctx.createLinearGradient(0, 56, W, 56);
  rib.addColorStop(0, '#463168');
  rib.addColorStop(0.5, '#5c3f87');
  rib.addColorStop(1, '#463168');
  ctx.fillStyle = rib;
  ctx.fillRect(54, 56, W - 108, 114);

  ctx.fillStyle = '#ffd966';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(isEn ? 'PyQuest · P4A@UCAS Certificate of Mastery' : 'PyQuest · 国科大天文 Python 冒险结业证书', W / 2, 112);
  ctx.fillStyle = '#e7dcf7';
  ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(isEn ? 'Python for Astronomy · 11-Chapter Interactive Course Record' : 'Python for Astronomy（64 学时 · 十一章两部课程学习记录）', W / 2, 148);

  // Student info
  ctx.fillStyle = '#4a3323';
  ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${cert.studentName}`, W / 2, 238);
  ctx.fillStyle = '#7a5c38';
  ctx.font = '20px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(`ID: ${cert.studentId}   ·   ${cert.issuedDate}`, W / 2, 272);

  // 4 KPI Seals
  const kpis = [
    [isEn ? 'Chapters' : '通关章节', `${cert.doneCount} / ${cert.totalChapters}`],
    [isEn ? 'Mastered' : '题库掌握', `${cert.solvedUnique} / ${cert.totalQuestions}`],
    [isEn ? '1st-Try Acc' : '首次答对率', `${cert.accuracyPct}%`],
    [isEn ? 'Time Spent' : '冒险用时', cert.timeLabel],
  ];
  const cardW = 228, gap = 28, startX = (W - (cardW * 4 + gap * 3)) / 2;
  kpis.forEach(([lbl, val], i) => {
    const x = startX + i * (cardW + gap), y = 308;
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = '#c9a05d';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, 102, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4519';
    ctx.font = 'bold 32px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(val, x + cardW / 2, y + 54);
    ctx.fillStyle = '#8d704a';
    ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(lbl, x + cardW / 2, y + 84);
  });

  // Chapter Rank Medallions (centered dynamically for 7-ch or legacy 11-ch records)
  const rankCount = Math.max(1, (cert.ranks || []).length);
  ctx.fillStyle = '#6e4e26';
  ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(isEn ? `${rankCount}-Chapter Course Ranks (W1–W11)` : `${rankCount} 章课程评级总览（覆盖 11 周）`, W / 2, 462);

  const badgeW = rankCount <= 7 ? 114 : 86;
  const badgeGap = rankCount <= 7 ? 18 : 12;
  const rowStart = (W - (badgeW * rankCount + badgeGap * (rankCount - 1))) / 2;
  const rankBg = { S: '#ffd257', A: '#dbe6f5', B: '#e8c49e' };
  const rankFg = { S: '#593300', A: '#273c57', B: '#593112' };
  (cert.ranks || []).slice(0, rankCount).forEach((rk, i) => {
    const x = rowStart + i * (badgeW + badgeGap), y = 482;
    ctx.fillStyle = rk ? (rankBg[rk] || '#f0e2c6') : '#efe4ce';
    ctx.strokeStyle = rk ? '#b9822b' : '#ccb792';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, badgeW, 88, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b4d2a';
    ctx.font = 'bold 15px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(rankCount <= 7 ? `Ch.${i + 1}` : `W${i + 1}`, x + badgeW / 2, y + 26);
    ctx.fillStyle = rk ? (rankFg[rk] || '#4a3323') : '#ab977a';
    ctx.font = 'bold 34px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(rk || '—', x + badgeW / 2, y + 68);
  });

  // Hardcore Crimson-Gold Ribbon Seal (bottom-center open band, clear of code & wax seal)
  if (cert.hardcore) {
    ctx.save();
    ctx.fillStyle = '#8b1e2d';
    ctx.strokeStyle = '#ffd257';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(560, 636, 390, 56, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.textAlign = 'center';
    ctx.font = 'bold 21px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(isEn ? '★ HARDCORE ASTRONOMER SEAL' : '★ 极限观星挑战认证', 755, 672);
    ctx.restore();
  }

  // Golden Wax Seal Emblem (bottom-right)
  const sx = W - 150, sy = 668;
  ctx.beginPath(); ctx.arc(sx, sy, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#e5a933'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#9c6412'; ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy, 40, 0, Math.PI * 2);
  ctx.lineWidth = 2; ctx.strokeStyle = '#fff0b3'; ctx.stroke();
  ctx.fillStyle = '#fff9df';
  ctx.font = 'bold 24px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(cert.doneCount >= cert.totalChapters ? 'CLEAR' : `${cert.doneCount}/${cert.totalChapters}`, sx, sy + 9);

  // Verification footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5e4322';
  ctx.font = 'bold 20px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(`${isEn ? 'Verification Code' : '核验码'}: ${cert.checkCode}`, 78, 660);
  ctx.fillStyle = '#8b6f4a';
  ctx.font = '15px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('https://linan7788626.github.io/pyquest/  ·  Generated locally in browser', 78, 694);
  if (Number.isFinite(cert.islandPct)) {
    const rushExtra = cert.bossRushLabel
      ? (isEn ? `  ·  🏆 7-Stage Pantheon: ${cert.bossRushLabel}` : `  ·  🏆 7 连殿堂车轮战：${cert.bossRushLabel}`)
      : '';
    ctx.fillStyle = '#7a5218';
    ctx.font = 'bold 15px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `${isEn ? `🌟 Koholint Island Explorer: ${cert.islandPct}%` : `🌟 星海孤岛探索完成度：${cert.islandPct}%`}${rushExtra}`,
      78,
      724,
    );
  }

  return c.toDataURL('image/png');
}
