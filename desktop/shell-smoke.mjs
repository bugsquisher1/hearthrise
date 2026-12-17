#!/usr/bin/env node
// desktop/shell-smoke.mjs — the shell, headless, against the built site (../_site): exits with the shell's own verdict.
// Runs under xvfb-run when there is no display (Linux CI), else directly. See main.cjs note 5 for what is red.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const electron = createRequire(import.meta.url)('electron');   // the binary's path
if (!existsSync(join(HERE, '..', '_site', 'play.html')) && !process.env.HR_SITE_DIR) {
  console.error('smoke: no built site; run `npm run site` first');
  process.exit(1);
}
const args = [HERE, '--smoke'];
if (process.platform === 'linux') args.push('--no-sandbox');   // a root CI box: Chromium's own sandbox needs a user namespace
const headless = process.platform === 'linux' && !process.env.DISPLAY;
const cmd = headless ? 'xvfb-run' : electron;
const argv = headless ? ['-a', electron, ...args] : args;
const r = spawnSync(cmd, argv, { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: '' }, timeout: 90000 });
if (r.error) { console.error('smoke: ' + r.error.message); process.exit(1); }
process.exit(r.status === 0 ? 0 : 1);
