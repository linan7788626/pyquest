// ============================================================
// Classroom Quick-Jump Helpers (for UCAS Lecture Demos & Late Joiners)
// Supports URL parameter `?week=1..11` (all 11 P4A@UCAS lecture weeks)
// mapped cleanly onto the 7 consolidated hand-built chapters!
// ============================================================
import { CHAPTERS } from '../data/chapters.js';
import { syncUnlockedJobs } from './growth.js';
import { syncDungeonGearFromProgress } from './dungeonGear.js';

export const COURSE_WEEKS = 11;

/** Map a P4A@UCAS course week (1..11) to its owning hand-built Chapter ID (1..7). */
export function weekToChapterId(week) {
  const w = Math.max(1, Math.min(COURSE_WEEKS, Math.floor(Number(week) || 1)));
  for (const ch of CHAPTERS) {
    if (Array.isArray(ch.weeks) && ch.weeks.includes(w)) return ch.id;
    if (ch.week === w) return ch.id;
  }
  return Math.max(1, Math.min(CHAPTERS.length, w));
}

/** Parse `?week=N` from a query string; returns integer 1..11 or null. */
export function parseClassroomWeek(search) {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const raw = params.get('week') ?? params.get('ch');
  if (raw == null || !/^\d+$/.test(raw.trim())) return null;
  const n = parseInt(raw.trim(), 10);
  if (n < 1 || n > COURSE_WEEKS) return null;
  return n;
}

/** Unlock chapters prior to the target lecture week (1..11) and sync Sub-Jobs & Dungeon Gear. */
export function applyClassroomWeekUnlock(G, week) {
  const targetCh = weekToChapterId(week);
  for (const ch of CHAPTERS) {
    if (ch.id >= targetCh) break;
    const p = G.progress[ch.id];
    if (!p) continue;
    p.shards = p.shardsNeeded;
    p.gateOpen = true;
    p.bossShielded = false;
    p.bossDefeated = true;
    p.done = true;
  }
  G.current = targetCh;
  syncUnlockedJobs(G);
  syncDungeonGearFromProgress(G);
  return targetCh;
}
