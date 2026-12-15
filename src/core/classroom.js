// ============================================================
// Classroom Quick-Jump Helpers (for UCAS Lecture Demos & Late Joiners)
// Supports URL parameter `?week=N` (1..11) and Title Screen Week Picker.
// Pure functions — zero DOM/Phaser dependencies.
// ============================================================
import { CHAPTERS } from '../data/chapters.js';

/** Parse `?week=N` from a query string; returns integer 1..11 or null. */
export function parseClassroomWeek(search) {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const raw = params.get('week') ?? params.get('ch');
  if (raw == null || !/^\d+$/.test(raw.trim())) return null;
  const n = parseInt(raw.trim(), 10);
  if (n < 1 || n > CHAPTERS.length) return null;
  return n;
}

/** Unlock chapters 1..(week-1) so a class session can start directly on Week N. */
export function applyClassroomWeekUnlock(G, week) {
  const target = Math.max(1, Math.min(CHAPTERS.length, Math.floor(week || 1)));
  for (const ch of CHAPTERS) {
    if (ch.id >= target) break;
    const p = G.progress[ch.id];
    if (!p) continue;
    p.shards = p.shardsNeeded;
    p.gateOpen = true;
    p.bossShielded = false;
    p.bossDefeated = true;
    p.done = true;
  }
  G.current = target;
  return target;
}
