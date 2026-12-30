import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DOJO_STORAGE_KEY,
  DOJO_STEPS,
  createDojoState,
  recordDojoAction,
  dojoStepToast,
  buildDojoSignLines,
} from '../src/core/trainingDojo.js';

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;

describe('trainingDojo: state & progression', () => {
  it('initializes clean default state with 3 drills', () => {
    assert.equal(DOJO_STORAGE_KEY, 'pyquest:dojo:v1');
    assert.deepEqual(DOJO_STEPS, ['combo3', 'dash', 'spellbook']);
    assert.deepEqual(createDojoState(), {
      combo3: false,
      dash: false,
      spellbook: false,
      rewarded: false,
    });
  });

  it('tracks combo3, dash, spellbook idempotently and fires justFinishedAll exactly once', () => {
    const st = createDojoState();

    const r1 = recordDojoAction(st, 'combo3');
    assert.deepEqual(r1, { changed: true, doneCount: 1, total: 3, allDone: false, justFinishedAll: false });
    assert.equal(st.combo3, true);

    // Repeating same action is idempotent
    const r1Dup = recordDojoAction(st, 'combo3');
    assert.deepEqual(r1Dup, { changed: false, doneCount: 1, total: 3, allDone: false, justFinishedAll: false });

    // Unknown action is ignored safely
    const rUnknown = recordDojoAction(st, 'jump');
    assert.deepEqual(rUnknown, { changed: false, doneCount: 1, total: 3, allDone: false, justFinishedAll: false });

    const r2 = recordDojoAction(st, 'dash');
    assert.deepEqual(r2, { changed: true, doneCount: 2, total: 3, allDone: false, justFinishedAll: false });

    const r3 = recordDojoAction(st, 'spellbook');
    assert.deepEqual(r3, { changed: true, doneCount: 3, total: 3, allDone: true, justFinishedAll: true });
    assert.equal(st.rewarded, true);

    // Further calls never re-trigger justFinishedAll
    const r3Dup = recordDojoAction(st, 'spellbook');
    assert.deepEqual(r3Dup, { changed: false, doneCount: 3, total: 3, allDone: true, justFinishedAll: false });
  });

  it('produces clean bilingual signpost lines & step toasts without CJK leakage in EN', () => {
    const st = createDojoState({ combo3: true, dash: false, spellbook: false, rewarded: false });
    const zhLines = buildDojoSignLines(st, 'zh');
    const enLines = buildDojoSignLines(st, 'en');

    assert.equal(zhLines.length, 3);
    assert.equal(enLines.length, 3);
    assert.ok(zhLines[0].includes('✅') && zhLines[0].includes('⬜') && zhLines[0].includes('1/3'));
    assert.ok(enLines[0].includes('✅') && enLines[0].includes('⬜') && enLines[0].includes('1/3'));
    for (const line of enLines) {
      assert.equal(CJK.test(line), false, `EN signpost leaked CJK: ${line}`);
    }

    const doneSt = createDojoState({ combo3: true, dash: true, spellbook: true, rewarded: true });
    const enDone = buildDojoSignLines(doneSt, 'en');
    assert.equal(enDone[0].includes('⬜'), false);
    assert.ok(enDone[0].includes('3/3'));

    for (const step of DOJO_STEPS) {
      const toastEn = dojoStepToast(step, 2, 'en');
      const toastZh = dojoStepToast(step, 2, 'zh');
      assert.ok(toastEn.includes('(2/3)'));
      assert.ok(toastZh.includes('(2/3)'));
      assert.equal(CJK.test(toastEn), false, `EN toast leaked CJK: ${toastEn}`);
    }
  });
});
