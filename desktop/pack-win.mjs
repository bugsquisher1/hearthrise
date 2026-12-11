#!/usr/bin/env node
// desktop/pack-win.mjs — the Windows build for Steam: electron-builder's unpacked x64 folder (dist/win-unpacked), the form a
// Steam depot uploads (Steam installs the files itself; an installer would be a second installer). The app's version is
// the game's own (src/build-info.js BUILD.version), so this package.json never carries a second copy of it.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { BUILD } = await import(pathToFileURL(join(HERE, '..', 'src', 'build-info.js')).href);
const cli = join(dirname(createRequire(import.meta.url).resolve('electron-builder/package.json')), 'cli.js');
const r = spawnSync(process.execPath, [cli, '--win', '--x64', '-c.extraMetadata.version=' + BUILD.version, ...process.argv.slice(2)],
  { cwd: HERE, stdio: 'inherit' });
process.exit(r.status ?? 1);
