// node stills.mjs <file.json> <tag> [ids] : the busiest frame as one still (pro flash), then an 8-frame clip from it (animate v3), saved as raw/<id>-<tag>.{png,json}
import { readFileSync, appendFileSync } from 'node:fs'; import { post, job, balance, guard, log, save, b64 } from './plx.mjs';
import { decodePNG, encodePNG, createImage, blit } from '../../../tools/world-art/png.mjs';
const [file, tag, only] = process.argv.slice(2), W = JSON.parse(readFileSync(file, 'utf8')), seedArg = process.argv[5], ids = only && only !== "all" ? only.split(',') : Object.keys(W.fx), before = await guard(); if (seedArg) W.seed = +seedArg;
const out = await Promise.allSettled(ids.map(async (id) => { const S = W.fx[id];
  const a = await post('/create-image-pro-flash', { description: S.still + ' ' + W.house, image_size: { width: W.size || 64, height: W.size || 64 }, no_background: true, seed: W.seed || 7 }); appendFileSync('jobs.log', `${id} ${tag}-still ${a.background_job_id}\n`);
  const L = (await job(a.background_job_id)).last_response, im = (L.images || [L.image])[0]; save(`raw/${id}-${tag}-still.png`, Buffer.from(im.base64, 'base64'));
  const r = await post('/animate-with-text-v3', { first_frame: b64(`raw/${id}-${tag}-still.png`), action: S.move, frame_count: 8, no_background: true, seed: W.seed || 7 }); appendFileSync('jobs.log', `${id} ${tag}-clip ${r.background_job_id}\n`);
  const fr = (await job(r.background_job_id)).last_response.images.map((x) => decodePNG(Buffer.from(x.base64, 'base64'))), w = fr[0].width, h = fr[0].height, o = createImage(w * fr.length, h);
  fr.forEach((x, i) => blit(o, x, 0, 0, w, h, i * w, 0)); save(`raw/${id}-${tag}.png`, encodePNG(o)); save(`raw/${id}-${tag}.json`, JSON.stringify({ frames: fr.map((_, i) => ({ frame: { x: i * w, y: 0, w, h }, duration: 83 })) })); return id + ' ' + fr.length; }));
const after = await balance(); console.log(out.map((o) => o.value || String(o.reason).slice(0, 300)), before.usd, after.usd); log({ what: 'still+clip ' + tag, words: file, before, after, out: out.map((o) => o.value || String(o.reason).slice(0, 300)) });
