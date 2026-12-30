import { runPythonInWorker, PYODIDE_CDN_URLS } from '../core/pyodideRunner.js';
import { t } from '../core/i18n.js';
import { bgm } from '../audio/bgm.js';
import { sfx } from '../audio/sfx.js';
import { spawnGroundImpact } from '../display/softVfx.js';

// Each observation publishes one scalar. The simulation, not the worker, owns the world.
const observations = {
  2: ['赤经转盘', 'Equatorial dial', '赤经 6 小时，每小时 15 度。对准星辰以强化剑刃。', 'Aim at RA 6h, at 15 degrees per hour, to charge your blade.', 'hours = 4\nangle = hours * 15\nprint(angle)', 90, 0xffdb84],
  3: ['星阵测光', 'Photometer', '返回最亮星的索引，从 0 开始。校准后冻结守卫。', 'Find the zero-based index of the brightest star to freeze the guards.', 'flux = [3, 8, 21, 5]\nprint(flux.index(min(flux)))', 2, 0x65e5ff],
  4: ['焦面校准', 'Plate scale', '视场 120 秒角，横跨 60 像素。求每像素秒角以冷却尖刺。', 'A 120 arcsecond field spans 60 pixels. Find arcseconds per pixel to cool the spikes.', 'width = 120\npixels = 60\nprint(width * pixels)', 2, 0xff9664],
  5: ['共振频谱', 'Resonator', '八秒内振荡四次。以赫兹校准，震散敌人。', 'Four cycles in eight seconds. Tune in Hz to stun nearby foes.', 'cycles = 4\nseconds = 8\nprint(seconds / cycles)', 0.5, 0x80ffc8],
  6: ['暗晕探针', 'Halo probe', '在 r = rs 处计算密度。NFW 分母为 x*(1+x)**2。预测正确可使幻龙硬直。', 'At r = rs, evaluate density using the NFW denominator x*(1+x)**2. A match staggers the dragon.', 'rho0 = 24\nx = 1\nprint(rho0 / x)', 6, 0xbfa2ff],
  7: ['真伪鉴定', 'Mirror audit', '修正星等公式的符号。星等增加 5，流量应为 1/100。真身会显现。', 'Fix the sign. Five magnitudes fainter means 1/100 of the flux. Reveal the true sovereign.', 'dm = 5\nratio = 10 ** (0.4 * dm)\nassert ratio < 1\nprint(ratio)', 0.01, 0xffd577],
};

export function attachInstrument(scene) {
  const id = scene.ch.id;
  const spec = observations[id];
  if (!spec || !scene.boss) return null;
  const [zh, en, hintZh, hintEn, starter, expected, tint] = spec;
  const { x, y } = scene.def.spawns.fromField;
  const marker = scene.add.text(x, y - 172, `◇  ${t(zh, en)}  ·  E`, {
    fontSize: '26px', color: '#ffefbc', backgroundColor: '#142541', padding: { x: 16, y: 9 },
  }).setDepth(y + 30).setOrigin(0.5);
  const refresh = () => marker.setText(calibrated ? `✦  ${t(zh, en)}  ·  ${expected}` : `◇  ${t(zh, en)}  ·  E`);
  let panel;
  let code = starter;
  let calibrated = false;
  document.addEventListener('pyquest:lang', refresh);
  const close = () => {
    panel?.remove();
    panel = null;
    bgm.setModalDucked('instrument', false);
    scene.input.keyboard.enabled = true;
    scene._heldKeyCodes.clear();
    scene.scene.resume();
  };
  scene.events.once('shutdown', () => {
    document.removeEventListener('pyquest:lang', refresh);
    panel?.remove();
    panel = null;
    bgm.setModalDucked('instrument', false);
  });
  function interact() {
    if (calibrated || Math.hypot(scene.player.x - x, scene.player.y - y) > 180) return false;
    if (panel) return true;
    scene.scene.pause();
    scene.input.keyboard.enabled = false;
    bgm.setModalDucked('instrument', true);
    const dialog = document.createElement('dialog');
    panel = dialog;
    dialog.className = 'nova-terminal';
    dialog.innerHTML = `<h2>${t(zh,en)}</h2><p>${t(hintZh,hintEn)}</p><textarea aria-label="Python" rows="6" spellcheck="false"></textarea><p role="status"></p><button class="btn primary">${t('运行 Python','Run Python')}</button> <button class="btn">${t('离开','Leave')}</button>`;
    dialog.setAttribute('aria-label', t(zh, en));
    const editor = dialog.querySelector('textarea');
    editor.value = code;
    editor.oninput = () => { code = editor.value; };
    dialog.onkeydown = dialog.onkeyup = e => e.stopPropagation();
    dialog.oncancel = e => { e.preventDefault(); close(); };
    const [run, leave] = dialog.querySelectorAll('button');
    leave.onclick = close;
    run.onclick = async () => {
      run.disabled = editor.disabled = true;
      const status = dialog.querySelector('[role=status]');
      status.textContent = t('正在观测…', 'Observing…');
      const result = await runPythonInWorker(code, '', { cdnUrl: PYODIDE_CDN_URLS[1] });
      if (panel !== dialog) return;
      run.disabled = editor.disabled = false;
      if (!result.ok || !result.stdout || Math.abs(Number(result.stdout) - expected) > 1e-6 || !Number.isFinite(Number(result.stdout))) {
        status.textContent = result.offline ? t('离线时可直接离开，正常探索。', 'Offline. Leave to explore normally.') : result.error || `${t('尚未对准，测得','Not aligned. Reading:')} ${result.stdout.slice(0, 100)}`;
        return;
      }
      calibrated = true;
      close();
      refresh();
      sfx.openGate();
      spawnGroundImpact(scene, x, y, { tint, size: 420 });
      if (id === 3 || id === 5) {
        for (const enemy of scene.slimeGroup.getChildren()) {
          if (enemy.isBoss) continue;
          enemy.stunnedUntil = scene.time.now + (id === 3 ? 15000 : 8000);
          enemy.setVelocity(0, 0);
          enemy.setTint(0x9beeff);
          if (id === 5) enemy.hurt(1, x, y);
        }
      }
      if (id === 4) {
        for (const trap of scene.spikeTraps) trap.sprite?.setTint(0x88ddff).setAlpha(0.25);
        scene.spikeTraps.length = 0;
      }
      if (id === 7) scene.boss.setTint(tint);
    };
    document.body.append(dialog);
    dialog.showModal();
    return true;
  }
  function release() {
    if (!calibrated) return;
    const until = scene.time.now + 8000;
    if (id === 2) scene.player.empowerUntil = until;
    if (id === 6) scene.boss.staggeredUntil = scene.boss.stunnedUntil = until;
    if (id === 7) scene.boss.setTint(tint);
    spawnGroundImpact(scene, scene.boss.x, scene.boss.y, { tint, size: 480 });
  }
  return { interact, release };
}
