#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// POST A RELEASE NOTE TO THE DISCORD CHANGELOG CHANNEL.
//
//   node tools/post-changelog.mjs <message-file> [--image <png>] [--dry-run]     the picture goes in the same post
//   node tools/post-changelog.mjs <message-file> --edit <message id> [--dry-run]     put these words in a post it made before
//
// A post prints its message id: keep it, a webhook can only edit a post whose id is known.
//
// The webhook URL lives at ~/.hearthrise/changelog-webhook and MUST NOT be
// committed — the repo's secret guard fails the build on a webhook URL in
// tracked files, and it is right to. This reads it at run time and never
// prints it.
//
// --dry-run renders exactly what would be sent and posts nothing. Use it
// first: a changelog post reaches real players and cannot be un-sent, only
// edited or deleted after the fact.
// ════════════════════════════════════════════════════════════════════════
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DISCORD_CONTENT_LIMIT = 2000;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const editAt = args.indexOf('--edit');
const editId = editAt >= 0 ? args[editAt + 1] : null;
if (editAt >= 0 && !/^\d{15,22}$/.test(editId || '')) {
  console.error('REFUSED: --edit needs the message id (the last number of its link).');
  process.exit(1);
}
const imageAt = args.indexOf('--image');
const image = imageAt >= 0 ? args[imageAt + 1] : null;
if (imageAt >= 0 && (!image || !/\.(png|jpe?g|webp|gif)$/i.test(image) || !fs.existsSync(image) || fs.statSync(image).size > 9.5e6)) {
  console.error('REFUSED: --image needs a picture on this PC under 9.5 MB.');
  process.exit(1);
}
const msgPath = args.find((a) => !a.startsWith('--') && a !== editId && a !== image);

if (!msgPath) {
  console.error('usage: node tools/post-changelog.mjs <message-file> [--edit <message id>] [--dry-run]');
  process.exit(1);
}

const content = fs.readFileSync(msgPath, 'utf8').trim();
if (!content) {
  console.error('REFUSED: the message file is empty.');
  process.exit(1);
}
if (content.length > DISCORD_CONTENT_LIMIT) {
  console.error(`REFUSED: ${content.length} chars exceeds Discord's ${DISCORD_CONTENT_LIMIT}-char limit.`);
  console.error('Split it, or switch to an embed (4096-char description).');
  process.exit(1);
}

console.log('─'.repeat(64));
console.log(content);
console.log('─'.repeat(64));
console.log(`${content.length} / ${DISCORD_CONTENT_LIMIT} chars`);

if (image) console.log(`picture: ${path.basename(image)}, ${Math.round(fs.statSync(image).size / 1024)} KB`);

if (dryRun) {
  console.log('\nDRY RUN — nothing was sent.');
  process.exit(0);
}

const hookPath = path.join(os.homedir(), '.hearthrise', 'changelog-webhook');
if (!fs.existsSync(hookPath)) {
  console.error(`\nNo webhook at ${hookPath} — cannot post.`);
  process.exit(1);
}
const webhook = fs.readFileSync(hookPath, 'utf8').trim();

function withImage() {
  const form = new FormData();
  form.append('payload_json', JSON.stringify({ content }));
  form.append('files[0]', new Blob([fs.readFileSync(image)]), path.basename(image));
  return form;
}

const res = await fetch(editId ? `${webhook}/messages/${editId}` : `${webhook}?wait=true`, {
  method: editId ? 'PATCH' : 'POST',
  ...(image ? { body: withImage() } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) }),
});

// Never echo the response body verbatim — a Discord error can quote the URL.
if (res.ok) {
  const id = editId || (await res.json().catch(() => ({}))).id;
  console.log(`\n${editId ? 'EDITED' : 'POSTED'} — HTTP ${res.status}, message id ${id || 'unknown'}`);
} else {
  console.error(`\nFAILED — HTTP ${res.status} ${res.statusText}`);
  process.exit(1);
}
