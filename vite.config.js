import { defineConfig } from 'vite';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  publicDir: 'public', // 运行时素材（/nli-preview/... 由 public/nli-preview 提供；浏览器 URL 不变）
  plugins: [
    {
      name: 'prune-sdk-preview-pack',
      closeBundle() {
        const dup = resolve(import.meta.dirname, 'dist', 'assets', 'diorama');
        if (existsSync(dup)) rmSync(dup, { recursive: true, force: true });
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
  },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
        },
      },
    },
  },
});
