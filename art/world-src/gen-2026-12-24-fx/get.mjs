// The files of one finished /vfx job, saved as raw/<id>-<tag>.{png,json,gif}; its conversation (needed to change the clip) in conv/, not committed.
import { job, save } from './plx.mjs';
export async function take(id, tag, jobId) {
  const j = await job(jobId), L = j.last_response, got = [];
  for (const [name, u] of Object.entries(L.files)) { const ext = name.match(/\.(\w+)$/)?.[1]; if (!/^(png|json|gif)$/.test(ext) || got.includes(ext)) continue; const q = await fetch(u); if (!q.ok) throw new Error(id + ' ' + name + ' ' + q.status); save(`raw/${id}-${tag}.${ext}`, Buffer.from(await q.arrayBuffer())); got.push(ext); }
  save(`conv/${id}-${tag}.json`, JSON.stringify({ effect_id: L.effect_id, conversation: L.conversation }));
  return { id, job: jobId, effect: L.effect_id, canvas: L.canvas, frames: L.frames, fps: L.fps, anchor: L.anchor, message: L.message, got, usage: j.usage };
}
