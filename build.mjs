import { cp, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { temples } from './public/temples.mjs';

for (const file of ['server.mjs', 'public/app.mjs', 'public/planner.mjs', 'public/speech.mjs']) {
  const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(1);
}
if (temples.length < 5 || temples.some(temple => !temple.sources.length)) {
  throw new Error('Each temple needs a source and the dataset needs at least five temples.');
}
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
console.log('Built Templore in dist/.');
