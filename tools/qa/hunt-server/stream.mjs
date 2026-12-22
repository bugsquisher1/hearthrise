// What a watcher would be sent if the server pushed each 2 s step of a live world: the step's events, and the whole world, raw and gzipped.
import { party, openLive, stepLive, closeLive } from './kit.mjs'; import { gzipSync, deflateRawSync } from 'node:zlib';
for (const n of ['four_L24_glade', 'four_L50_ford', 'four_L90_krell', 'aoe_L95_muster_full']) { const p = party(n, { spanMs: 900000 }); let w = null, ev = 0, ez = 0, k = 0, W = 0, wz = 0, c = 0;
  while (p.inp) { const s = openLive(p.inp, w); for (let t = p.inp.window.fromMs + 2000; t <= p.inp.window.toMs; t += 2000) { const sim = stepLive(s, t); const j = JSON.stringify(sim.events || []); ev += j.length; ez += deflateRawSync(j).length; k++; }
    const o = closeLive(s); w = o.world ? s.world : null; if (o.world) { W += o.world.length; wz += gzipSync(o.world).length; c++; } p.give(o); }
  console.log(JSON.stringify({ n, stepsPerMin: 30, eventsKBPerMin: +(ev / k * 30 / 1024).toFixed(1), eventsGzKBPerMin: +(ez / k * 30 / 1024).toFixed(1), worldKB: +(W / c / 1024).toFixed(1), worldGzKB: +(wz / c / 1024).toFixed(1) })); }
