// ============================================================
// 3D Toy-Diorama Bootstrapping (Three.js + Blender hero.glb)
// Shares 100% of src/data/*, src/core/*, src/ui/*, src/audio/*
// ============================================================
import { DioramaEngine } from './world3d.js';
import { preloadHeroModel } from './toyKit.js';
import { preloadVfxTextures } from './vfx3d.js';
import { initTitle } from '../ui/modal.js';
import { furthestChapter } from '../core/state.js';
import { getChapter } from '../data/chapters.js';
import { loadGame, beginNewGame } from '../core/save.js';

export function boot3D(parentEl) {
  const engine = new DioramaEngine(parentEl);
  const bootSettings = { key: 'Boot', status: 0 };
  const bootStub = {
    sys: { settings: bootSettings },
    scene: {
      key: 'Boot',
      settings: bootSettings,
      start: (key, data) => engine.startScene(key, data),
      isActive: () => !engine.activeScene,
      isPaused: () => false,
    },
  };

  // Preload sculpted Blender hero.glb & painterly VFX textures, then activate Title Screen
  preloadVfxTextures();
  preloadHeroModel().finally(() => {
    bootStub.sys.settings.status = 5;
    initTitle({
      onNew: () => {
        beginNewGame();
        engine.startScene('Village', { spawn: 'start' });
      },
      onContinue: () => {
        if (!loadGame()) {
          window.alert('存档暂时无法读取，原始数据已保留。');
          document.getElementById('title')?.classList.remove('hidden');
          return;
        }
        const ch = getChapter(furthestChapter());
        const spawn = ch.id === 1 ? 'start' : 'fromPrev';
        engine.startScene(ch.fieldKey, { spawn });
      },
    });
  });

  // Phaser-compatible game handle for src/core/seam.js
  return {
    mode: '3d',
    engine,
    scale: null,
    scene: {
      getScene: (key) => (key === 'Boot' ? bootStub : engine.getScene(key)),
    },
  };
}
