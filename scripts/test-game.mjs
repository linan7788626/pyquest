import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { CHAPTERS } from '../src/data/chapters.js';
import { regression } from './regression.mjs';

const server = await createServer({ server: { host: '127.0.0.1', port: 0, watch: null } });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;

async function runChapter({ id }) {
  const tutorial = id === CHAPTERS[0].id;
  const args = tutorial ? ['scripts/e2e.mjs'] : ['scripts/e2e/lib/runner.mjs', String(id)];
  const name = tutorial ? 'e2e.mjs' : `e2e-ch${id}.mjs`;
  const child = spawn(process.execPath, args, { env: { ...process.env, BASE_URL: base }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', data => { log += data; });
  child.stderr.on('data', data => { log += data; });
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  await writeFile(`test-results/${name}.log`, log);
  if (code !== 0) throw new Error(`Chapter ${id} failed\n${log.slice(-4000)}`);
  console.log(`Chapter ${id} passed`);
}

try {
  await mkdir('test-results', { recursive: true });
  await regression(base);
  if (!process.argv.includes('--regression-only')) {
    for (const ch of CHAPTERS) await runChapter(ch);
  }
} finally {
  await server.close();
}
