// ============================================================
// StarpathPanel: Octopath Traveler–Inspired Growth UI (Step 10A)
// Rendered inside Spellbook's "✦ 星途成长 / Starpath" tab.
// Zero HUD clutter — full Sub-Job switcher, free-order JP skill
// board, and 4 Cross-Job Support Skill slots live cleanly here.
// ============================================================
import { G, updateHud } from '../core/state.js';
import { saveGame } from '../core/save.js';
import { sfx } from '../audio/sfx.js';
import { t } from '../core/i18n.js';
import {
  MAX_LEVEL,
  MAX_BP,
  MAX_SUPPORT_SLOTS,
  HEART_MILESTONE_LEVELS,
  SUB_JOBS,
  SUB_JOB_MAP,
  SUPPORT_SKILL_MAP,
  ensureGrowth,
  syncUnlockedJobs,
  xpProgressInfo,
  nextJobSkillCost,
  switchActiveJob,
  unlockJobSkill,
  listUnlockedSupportIds,
  equipSupportSkill,
  unequipSupportSkill,
} from '../core/growth.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Render & bind the complete Octopath Starpath board inside `container`.
 * `inspectJobId` controls which job's skill tree is currently expanded.
 */
export function renderStarpathPanel(container, { inspectJobId, onInspectChange, onChanged } = {}) {
  if (!container) return;
  const g = ensureGrowth(G);
  syncUnlockedJobs(G);

  const selectedJobId = (inspectJobId && SUB_JOB_MAP[inspectJobId]) ? inspectJobId : g.activeJob;
  const activeJob = SUB_JOB_MAP[g.activeJob] || SUB_JOBS[0];
  const inspectedJob = SUB_JOB_MAP[selectedJobId] || activeJob;
  const xp = xpProgressInfo(g.xp);
  const unlockedJobSet = new Set(g.unlockedJobs || ['swordsman']);
  const unlockedSupportIds = listUnlockedSupportIds(g);
  const unlockedSupportSet = new Set(unlockedSupportIds);
  const equippedSupports = g.equippedSupports || [];

  const nextHeartLv = HEART_MILESTONE_LEVELS.find((lv) => lv > xp.level);
  const milestoneNote = nextHeartLv
    ? t(`下一心之容器：Lv.${nextHeartLv} (+1 ❤)`, `Next Heart Container: Lv.${nextHeartLv} (+1 ❤)`)
    : t('已获全部成长心之容器 (+3 ❤)', 'All growth Heart Containers earned (+3 ❤)');

  // 1. Hero Overview Banner (Level, XP bar, JP balance, BP pips)
  const bpPipsHtml = Array.from({ length: MAX_BP }, (_, i) => {
    const lit = i < (g.bp || 0);
    return `<span class="sp-bp-pip${lit ? ' lit' : ''}"></span>`;
  }).join('');

  // 2. 5 Sub-Job Switcher Cards
  const jobCardsHtml = SUB_JOBS.map((job) => {
    const isUnlocked = unlockedJobSet.has(job.id);
    const isActive = g.activeJob === job.id;
    const isInspecting = inspectedJob.id === job.id;
    const learnedCount = (g.jobSkills?.[job.id] || []).length;
    const lockTag = !isUnlocked
      ? `<span class="sp-job-lock">🔒 ${t(`通关第 ${job.unlockChapter} 章解锁`, `Clear Ch.${job.unlockChapter}`)}</span>`
      : isActive
        ? `<span class="sp-job-eq">✦ ${t('当前副职', 'ACTIVE')}</span>`
        : `<button type="button" class="btn sp-equip-job-btn" data-equip-job="${job.id}">${t('切换职业', 'Switch')}</button>`;
    return `
      <div class="sp-job-card${isActive ? ' active' : ''}${isInspecting ? ' inspecting' : ''}${isUnlocked ? '' : ' locked'}"
           data-inspect-job="${job.id}" style="--job-col:${job.colorHex}">
        <div class="sp-job-top">
          <span class="sp-job-ic">${job.icon}</span>
          <div class="sp-job-meta">
            <b>${esc(t(job.nameZh, job.nameEn))}</b>
            <small>${esc(t(job.courseZh, job.courseEn))}</small>
          </div>
          <span class="sp-job-prog">${learnedCount}/4</span>
        </div>
        <div class="sp-job-foot">${lockTag}</div>
      </div>`;
  }).join('');

  // 3. Free-Order JP Skill Tree for `inspectedJob`
  const learnedSet = new Set(g.jobSkills?.[inspectedJob.id] || []);
  const nextCost = nextJobSkillCost(g, inspectedJob.id);
  const jobUnlocked = unlockedJobSet.has(inspectedJob.id);
  const skillsHtml = inspectedJob.skills.map((sk) => {
    const learned = learnedSet.has(sk.id);
    const canBuy = jobUnlocked && !learned && nextCost != null && (g.jp || 0) >= nextCost;
    const actionHtml = learned
      ? `<span class="sp-sk-done">✓ ${t('已习得', 'Learned')}</span>`
      : !jobUnlocked
        ? `<span class="sp-sk-lock">🔒</span>`
        : `<button type="button" class="btn${canBuy ? ' primary' : ''} sp-learn-btn" data-job="${inspectedJob.id}" data-skill="${sk.id}"${canBuy ? '' : ' disabled'}>✦ ${nextCost} JP</button>`;
    return `
      <div class="sp-skill-card${learned ? ' learned' : ''}">
        <div class="sp-sk-head">
          <b>${esc(t(sk.nameZh, sk.nameEn))}</b>
          ${actionHtml}
        </div>
        <div class="sp-sk-desc">${esc(t(sk.descZh, sk.descEn))}</div>
      </div>`;
  }).join('');

  const jobSupportsPreviewHtml = inspectedJob.supports.map((sp) => {
    const hasIt = unlockedSupportSet.has(sp.id);
    const equipped = equippedSupports.includes(sp.id);
    return `
      <div class="sp-sup-chip${hasIt ? ' unlocked' : ''}${equipped ? ' equipped' : ''}"
           data-toggle-support="${sp.id}" title="${esc(t(sp.descZh, sp.descEn))}">
        <span class="sp-sup-req">${hasIt ? (equipped ? '★' : '✓') : `${sp.atSkills}/4`}</span>
        <span>${esc(t(sp.nameZh, sp.nameEn))}</span>
      </div>`;
  }).join('');

  // 4. 4 Cross-Job Support Skill Slots + All Unlocked Support Pool
  const slotsHtml = Array.from({ length: MAX_SUPPORT_SLOTS }, (_, idx) => {
    const sid = equippedSupports[idx];
    const sp = sid ? SUPPORT_SKILL_MAP[sid] : null;
    if (!sp) {
      return `<div class="sp-slot empty"><span>${t(`辅助槽 ${idx + 1} · 空`, `Slot ${idx + 1} · Empty`)}</span></div>`;
    }
    return `
      <button type="button" class="sp-slot filled" data-unequip-support="${sp.id}" style="--job-col:${sp.jobColor}"
              title="${esc(t(`${sp.descZh}（点击卸下）`, `${sp.descEn} (click to remove)`))}">
        <span class="sp-slot-ic">${sp.jobIcon}</span>
        <span class="sp-slot-txt"><b>${esc(t(sp.nameZh, sp.nameEn))}</b><small>${esc(t(sp.descZh, sp.descEn))}</small></span>
        <span class="sp-slot-rm">×</span>
      </button>`;
  }).join('');

  const allSupportsHtml = !unlockedSupportIds.length
    ? `<div class="sp-empty-sup">${t(
      '在任意职业自由习得 2 个 JP 技能后，即可解锁永久跨职业辅助技能！',
      'Learn any 2 JP skills in a Sub-Job to unlock permanent Cross-Job Support Skills!',
    )}</div>`
    : unlockedSupportIds.map((sid) => {
      const sp = SUPPORT_SKILL_MAP[sid];
      const equipped = equippedSupports.includes(sid);
      const disabled = !equipped && equippedSupports.length >= MAX_SUPPORT_SLOTS;
      return `
        <button type="button" class="sp-pool-btn${equipped ? ' equipped' : ''}" data-toggle-support="${sid}"
                style="--job-col:${sp.jobColor}"${disabled ? ' disabled' : ''}>
          <span>${sp.jobIcon} <b>${esc(t(sp.nameZh, sp.nameEn))}</b></span>
          <small>${esc(t(sp.descZh, sp.descEn))}</small>
        </button>`;
    }).join('');

  container.innerHTML = `
    <div class="sp-root" id="starpath-panel">
      <div class="sp-hero-banner" style="--job-col:${activeJob.colorHex}">
        <div class="sp-hero-left">
          <div class="sp-lv-badge">Lv.${xp.level}</div>
          <div>
            <div class="sp-hero-job">${activeJob.icon} <b>${esc(t(activeJob.nameZh, activeJob.nameEn))}</b></div>
            <div class="sp-xp-row">
              <div class="sp-xp-bar"><div class="sp-xp-fill" style="width:${xp.pct}%"></div></div>
              <span>${xp.isMax ? `MAX (Lv.${MAX_LEVEL})` : `${xp.currentInLevel} / ${xp.neededInLevel} XP`}</span>
            </div>
            <div class="sp-milestone">${esc(milestoneNote)}</div>
          </div>
        </div>
        <div class="sp-hero-right">
          <div class="sp-jp-pill">✦ <b>${g.jp || 0}</b> JP</div>
          <div class="sp-bp-pill" title="${t('按 R 键蓄力 BP 增幅挥剑或 Q 技能', 'Press R in combat to arm Boost Points')}">
            <span>BP</span>${bpPipsHtml}
          </div>
        </div>
      </div>

      <div class="sp-sec-title">
        <span>🌌 ${t('五大天文副职业（点击查看 · 解锁后随时切换）', '5 Astronomy Sub-Jobs (Click to inspect · Switch anytime)')}</span>
        <small>${t('85% XP/JP 来自答题、实操与首领，拒绝刷怪', '85% XP/JP from quizzes, Live Code & bosses — zero grinding')}</small>
      </div>
      <div class="sp-jobs-grid">${jobCardsHtml}</div>

      <div class="sp-tree-box" style="--job-col:${inspectedJob.colorHex}">
        <div class="sp-tree-head">
          <span>${inspectedJob.icon} <b>${esc(t(inspectedJob.nameZh, inspectedJob.nameEn))}</b> · ${t('自由顺序 JP 技能板', 'Free-Order JP Skill Board')}</span>
          <span class="sp-cost-note">${nextCost != null ? t(`下一技能消耗：${nextCost} JP`, `Next skill: ${nextCost} JP`) : t('✨ 本职业全部精通！', '✨ Job Mastered!')}</span>
        </div>
        <div class="sp-skills-grid">${skillsHtml}</div>
        <div class="sp-tree-sups">
          <span class="sp-tree-sups-lbl">${t('习得 2/3/4 技解锁永久辅助技：', 'Permanent Supports (at 2/3/4 skills):')}</span>
          ${jobSupportsPreviewHtml}
        </div>
      </div>

      <div class="sp-sec-title">
        <span>⭐ ${t(`跨职业辅助技能槽 (${equippedSupports.length}/${MAX_SUPPORT_SLOTS})`, `Cross-Job Support Slots (${equippedSupports.length}/${MAX_SUPPORT_SLOTS})`)}</span>
        <small>${t('切换副职业后永久保留，自由混搭任意职业被动', 'Keep unlocked passives across all Sub-Jobs')}</small>
      </div>
      <div class="sp-slots-grid">${slotsHtml}</div>
      <div class="sp-pool-grid">${allSupportsHtml}</div>
    </div>`;

  // Event bindings
  container.querySelectorAll('[data-inspect-job]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-equip-job]')) return;
      const jid = card.dataset.inspectJob;
      if (jid && onInspectChange) onInspectChange(jid);
      renderStarpathPanel(container, { inspectJobId: jid, onInspectChange, onChanged });
    });
  });

  container.querySelectorAll('[data-equip-job]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const jid = btn.dataset.equipJob;
      if (switchActiveJob(G, jid)) {
        saveGame();
        updateHud();
        sfx.pickup?.();
        if (onInspectChange) onInspectChange(jid);
        if (onChanged) onChanged();
        renderStarpathPanel(container, { inspectJobId: jid, onInspectChange, onChanged });
      }
    });
  });

  container.querySelectorAll('.sp-learn-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const jid = btn.dataset.job;
      const sid = btn.dataset.skill;
      const res = unlockJobSkill(G, jid, sid);
      if (res.ok) {
        saveGame();
        updateHud();
        sfx.correct?.();
        if (onChanged) onChanged();
        renderStarpathPanel(container, { inspectJobId: jid, onInspectChange, onChanged });
      }
    });
  });

  container.querySelectorAll('[data-unequip-support]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (unequipSupportSkill(G, btn.dataset.unequipSupport)) {
        saveGame();
        updateHud();
        sfx.talk?.();
        if (onChanged) onChanged();
        renderStarpathPanel(container, { inspectJobId: inspectedJob.id, onInspectChange, onChanged });
      }
    });
  });

  container.querySelectorAll('[data-toggle-support]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.toggleSupport;
      if (!unlockedSupportSet.has(sid)) return;
      const isEq = (g.equippedSupports || []).includes(sid);
      const changed = isEq ? unequipSupportSkill(G, sid) : equipSupportSkill(G, sid).ok;
      if (changed) {
        saveGame();
        updateHud();
        sfx.talk?.();
        if (onChanged) onChanged();
        renderStarpathPanel(container, { inspectJobId: inspectedJob.id, onInspectChange, onChanged });
      }
    });
  });
}
