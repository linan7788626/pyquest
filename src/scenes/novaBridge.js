import { cp, addCoins, updateHud } from '../core/state.js';
import { t } from '../core/i18n.js';
import { PYODIDE_CDN_URLS, runPythonInWorker } from '../core/pyodideRunner.js';
import { sfx } from '../audio/sfx.js';

// The five water cells lead west from the village bank to a submerged lens.
export function attachNovaBridge(scene) {
  const progress = cp(1);
  const y = 20.5 * 128;
  const bank = 11 * 128;
  const lensX = bank - 5.5 * 128;
  const cells = Array.from({ length: 6 }, (_, i) => {
    const x = bank - (i + 0.5) * 128;
    const wall = scene.tileBodies.find(tile => tile.x === x && tile.y === y);
    const slab = scene.add.rectangle(x, y, 126, 122, 0x21446a, 0.92)
      .setStrokeStyle(4, 0x91ffea).setDepth(y - 120).setVisible(false);
    const mark = scene.add.text(x, y, i === 5 ? '✦' : String(i), {
      fontFamily: 'Georgia', fontSize: '46px', color: '#ffea9e',
    }).setOrigin(0.5).setDepth(y - 119).setVisible(false);
    return { wall, slab, mark };
  });
  const label = scene.add.text(bank + 30, y - 110, '', {
    fontSize: '27px', color: '#ffedaa', backgroundColor: '#13263f', padding: { x: 14, y: 9 },
  }).setOrigin(0.5).setDepth(4000);
  const beacon = scene.add.text(lensX, y - 92, '✦', { fontSize: '72px', color: '#fff0a2' })
    .setOrigin(0.5).setDepth(4000).setVisible(!progress.lensFound);
  const show = i => {
    const { wall, slab, mark } = cells[i];
    wall.body.enable = false;
    slab.setVisible(true);
    mark.setVisible(true);
  };
  let built = progress.bridgeBuilt ? 5 : 0;
  if (built) cells.forEach((_, i) => show(i));
  const refresh = () => label.setText(progress.lensFound ? t('北门 · 数据地牢 ↑', 'North gate ↑')
    : built === 5 ? t('← 取回星镜', '← Recover lens') : t('E · 星桥终端', 'E · Starbridge'));
  refresh();
  document.addEventListener('pyquest:lang', refresh);
  let busy = false;
  let closed = false;
  let panel;
  const close = () => {
    panel?.remove();
    panel = null;
    scene.input.keyboard.enabled = true;
    scene._heldKeyCodes?.clear();
    scene.scene.resume();
  };
  function raise(count) {
    close();
    if (count <= built) {
      scene.floatText(bank, y - 150, t('试试更大的整数，目标是 5 块。', 'Try a larger integer. You need five tiles.'), '#ffe09a');
      return;
    }
    busy = true;
    for (let i = built; i < count; i++) {
      scene.time.delayedCall((i - built + 1) * 210, () => {
        show(i);
        const { slab, mark } = cells[i];
        scene.tweens.add({ targets: [slab, mark], y: { from: y + 32, to: y }, alpha: { from: 0, to: 1 }, duration: 200, ease: 'Cubic.easeOut' });
        sfx.pickup();
        if (i !== count - 1) return;
        built = count;
        busy = false;
        if (count === 5) {
          show(5);
          progress.bridgeBuilt = true;
          updateHud();
        } else {
          scene.floatText(bank, y - 150, t(`还差 ${5 - count} 块，再按 E 调整。`, `${5 - count} missing. Press E to adjust.`), '#ffe09a');
        }
        refresh();
      });
    }
  }
  function open() {
    scene.input.keyboard.enabled = false;
    scene.scene.pause();
    panel = document.createElement('dialog');
    panel.className = 'nova-terminal';
    panel.innerHTML = `<h2>${t('星桥 · 失落的镜片', 'Starbridge · The lost lens')}</h2>
      <p>${t('星镜落入池中。每次循环升起一块石板。试运行，再把步数改成可以跨越五格水面的整数。', 'The lens sank into the pond. Each loop raises one tile. Try running it, then change the count to cross five tiles.')}</p>
      <pre>steps = <input type="number" min="0" max="5" value="${built || 3}" aria-label="steps">\nfor i in range(steps):\n    illuminate(i)</pre>
      <p role="status"></p><button class="btn primary">${t('运行 Python', 'Run Python')}</button> <button class="btn">${t('手动架桥', 'Manual bridge')}</button> <button class="btn">${t('离开', 'Leave')}</button>`;
    panel.onkeydown = panel.onkeyup = e => e.stopPropagation();
    panel.setAttribute('aria-label', t('星桥', 'Starbridge'));
    document.body.append(panel);
    const current = panel;
    const [run, manual, leave] = panel.querySelectorAll('button');
    const input = panel.querySelector('input');
    const status = panel.querySelector('[role=status]');
    leave.onclick = close;
    panel.oncancel = e => { e.preventDefault(); close(); };
    manual.onclick = () => raise(5);
    run.onclick = async () => {
      const n = input.valueAsNumber;
      if (!Number.isInteger(n) || n < 0 || n > 5) {
        status.textContent = t('请输入 0 至 5 的整数。', 'Enter an integer from 0 to 5.');
        return;
      }
      input.disabled = run.disabled = true;
      status.textContent = t('正在加载 Python，可随时手动架桥。', 'Loading Python. Manual crossing is available.');
      const result = await runPythonInWorker(`tiles = []\nilluminate = tiles.append\nsteps = ${n}\nfor i in range(steps):\n    illuminate(i)\nprint(len(tiles))`, 'assert tiles == list(range(steps))', { cdnUrl: PYODIDE_CDN_URLS[1] });
      if (closed || panel !== current) return;
      if (result.ok) raise(Number(result.stdout));
      else {
        status.textContent = t('Python 暂不可用，请重试或手动架桥。', 'Python unavailable. Retry or use the manual bridge.');
        input.disabled = run.disabled = false;
      }
    };
    panel.showModal();
  }
  scene.events.once('shutdown', () => {
    closed = true;
    panel?.remove();
    document.removeEventListener('pyquest:lang', refresh);
  });
  return {
    interact() {
      if (built === 5 || Math.hypot(scene.player.x - bank, scene.player.y - y) > 196) return false;
      if (!busy && !panel) open();
      return true;
    },
    update() {
      if (built !== 5 || progress.lensFound || Math.hypot(scene.player.x - lensX, scene.player.y - y) > 80) return;
      progress.lensFound = true;
      beacon.destroy();
      addCoins(5);
      refresh();
      scene.dialogue.say({ name: t('星镜', 'The lens'), lines: [
        t('镜中只剩一颗暗星。北门下的史莱姆王吞掉了它的光。获得 5 枚星币！', 'One star is dark. The Slime King beneath the north gate swallowed its light. +5 coins!'),
        t('集齐五枚碎片打开北门。星镜会照亮地牢西侧的密道。', 'Gather five shards to open the north gate. The lens will reveal a western passage in the dungeon.'),
      ] });
    },
  };
}
