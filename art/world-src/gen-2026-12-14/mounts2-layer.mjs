// mounts2-layer.mjs (0 gens): the layer test. One seated-knight sprite per facing (mounts2/knight_seated/rot, no animal) is laid on
// the bare trimmed pony's idle and walk frames, following the saddle point per frame (the pony's back bobs). Saddle point = centre of
// the blue saddle cloth, top of the saddle-and-cloth pixels there. Seat point = the knight's body centre, 58 % down his height.
// Layers: BACK = the pony; RIDER = the knight on top; FRONT = the pony's neck and head pixels redrawn over the rider in the facings
// where the head is nearer the viewer than the rider (s, se, sw: pixels above the saddle line and in front of it).
import { writeFileSync, mkdirSync } from 'node:fs'; import { frames, px, op, blit, bbox } from './ward3-fx-lib.mjs'; import { decodePNG } from './plx.mjs'; import { readFileSync } from 'node:fs';
const C = { s: 'c03', e: 'c00', n: 'c02', w: 'c01', se: 'c06', sw: 'c07', ne: 'c04', nw: 'c05' };
const FN = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const blue = (p) => op(p) && p[2] > p[0] + 25 && p[2] > 60; const leather = (p) => op(p) && p[0] > p[2] + 25 && p[0] < 180 && p[1] < 130;
export function saddle(im) { const B = []; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (blue(px(im, x, y))) B.push([x, y]); if (!B.length) return null;
  const cx = Math.round(B.reduce((s, p) => s + p[0], 0) / B.length); let top = Math.min(...B.map((p) => p[1])); const b0 = top; for (let y = b0 - 1; y >= b0 - 6; y--) { let hit = false; for (let x = cx - 3; x <= cx + 3; x++) if (leather(px(im, x, y))) hit = true; if (!hit) break; top = y; } return [cx, top]; }
export function seat(k, dy = 0) { const b = bbox(k); return [Math.round((b.x0 + b.x1) / 2), b.y0 + Math.round((b.y1 - b.y0) * 0.58) + dy]; }
export const TUNE = { s: [3, 0], sw: [-4, 0], se: [0, 0], e: [0, 0], w: [0, 0], n: [0, 3], ne: [0, 0], nw: [0, 0] }; // per-facing seat nudge for the pony, by eye
export function compose(pony, knight, f, opt = {}) { const tu = (opt.tune || TUNE)[f] || [0, 0]; opt = { dx: tu[0], dy: tu[1], ...opt }; const W = 96, out = { width: W, height: W, data: new Uint8Array(W * W * 4) }; const pb = bbox(pony), ox = 48 - Math.round((pb.x0 + pb.x1) / 2), oy = 90 - pb.y1;
  blit(out, pony, ox, oy); const sp0 = (opt.saddle || saddle)(pony); if (!sp0) return out; const sp = sp0.slice(); if (f === 's' || f === 'n') { const b3 = bbox(pony); let hs = 0, hn = 0; for (let y = b3.y0; y < b3.y0 + 12; y++) for (let x = 0; x < pony.width; x++) if (op(px(pony, x, y))) { hs += x; hn++; } if (hn) sp[0] = Math.round(hs / hn); } const st = seat(knight, opt.dy || 0); const kx = sp[0] + ox - st[0] + (opt.dx || 0), ky = sp[1] + oy - st[1]; blit(out, knight, kx, ky);
  if (['s', 'se', 'sw'].includes(f)) { const pb2 = bbox(pony); let hs = 0, hn = 0; for (let y = pb2.y0; y < pb2.y0 + 12; y++) for (let x = 0; x < pony.width; x++) if (op(px(pony, x, y))) { hs += x; hn++; } const hc = hn ? hs / hn : sp[0]; const front = { width: pony.width, height: pony.height, data: new Uint8Array(pony.data.length) }; for (let y = 0; y < pony.height; y++) for (let x = 0; x < pony.width; x++) { const p = px(pony, x, y); if (!op(p) || (opt.isCloth || blue)(p)) continue; const fwd = f === 's' ? Math.abs(x - hc) <= (opt.headHalf ?? 7) && y < sp[1] + (opt.headDrop ?? 12) : (f === 'se' ? x > sp[0] + 1 : x < sp[0] - 1) && y < sp[1] + (opt.sideDrop ?? 8); if (fwd) front.data.set(p, (y * pony.width + x) * 4); } blit(out, front, ox, oy); }
  return out; }
export const knightFor = (f) => decodePNG(readFileSync(`mounts2/knight_seated/rot/${C[f]}.png`));
export const ponyClip = (c, f) => frames(`mounts2/pony_trim/clean/${c}/${FN[f]}`);
