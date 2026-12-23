// ════════════════════════════════════════════════════════════════════════
// src/app/iron/sound.js — NIGHT AT THE HEARTH, HEARD (?ui=iron): a low fire and its crackle, a little wind, crickets, made here from noise. Off until
// the player asks for it, silent in a hidden page and once the first screens are gone.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import '../../data/text/late/entry.js';
import { IK } from '../../render/iron-kit.js';
import { node } from './parts.js';

const BEAT_MS = 110;
/* each bed of noise: the filter, where it sits, how narrow, how loud, how slowly it swells and by how much */
const BEDS = Object.freeze([['lowpass', 170, 0.4, 0.9, 0.31, 0.22], ['bandpass', 520, 0.6, 0.35, 0.07, 0.2], ['bandpass', 1500, 1.2, 0.12, 0.11, 0.07]]);

function createNight(win, alive) {
  const x = new win.AudioContext(), out = x.createGain(), doc = win.document;
  out.gain.value = 0;
  out.connect(x.destination);
  const n = x.sampleRate * 4, noise = x.createBuffer(1, n, x.sampleRate), d = noise.getChannelData(0);
  let b = 0;
  for (let i = 0; i < n; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = b * 3.2; }
  for (let i = 0; i < 4000; i++) { const k = i / 4000; d[n - 4000 + i] = d[n - 4000 + i] * (1 - k) + d[i] * k; }   // the loop's seam
  for (const [type, f, q, loud, slow, by] of BEDS) {
    const s = x.createBufferSource(), filter = x.createBiquadFilter(), gain = x.createGain(), lfo = x.createOscillator(), depth = x.createGain();
    s.buffer = noise; s.loop = true;
    filter.type = /** @type {BiquadFilterType} */ (type); filter.frequency.value = Number(f); filter.Q.value = Number(q);
    gain.gain.value = Number(loud); lfo.frequency.value = Number(slow); depth.gain.value = Number(by);
    s.connect(filter).connect(gain).connect(out);
    lfo.connect(depth).connect(gain.gain);
    s.start(0, Math.random() * 3); lfo.start();
  }
  function crack() {
    const from = x.currentTime + 0.02;
    for (let k = Math.random() < 0.18 ? 5 : 1; k--;) {
      const s = x.createBufferSource(), filter = x.createBiquadFilter(), gain = x.createGain(), at = from + Math.random() * 0.16, len = 0.012 + Math.random() * 0.03;
      const snap = x.createBuffer(1, 900, x.sampleRate), p = snap.getChannelData(0);
      for (let i = 0; i < 900; i++) p[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / 900, 3);
      s.buffer = snap; filter.type = 'bandpass'; filter.frequency.value = 900 + Math.random() * 3200; filter.Q.value = 1.4;
      gain.gain.setValueAtTime(0.12 + Math.random() * 0.38, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + len + 0.02);
      s.connect(filter).connect(gain).connect(out);
      s.start(at);
    }
  }
  function chirp() {
    const from = x.currentTime + 0.05, f = 3900 + Math.random() * 250;
    for (let i = 0; i < 3; i++) {
      const w = x.createOscillator(), gain = x.createGain(), at = from + i * 0.062;
      w.frequency.value = f;
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(0.011, at + 0.012); gain.gain.linearRampToValueAtTime(0, at + 0.042);
      w.connect(gain).connect(out);
      w.start(at); w.stop(at + 0.05);
    }
  }
  let loud = 0;
  const heard = () => loud > 0 && !doc.hidden && alive();
  const level = () => out.gain.setTargetAtTime(heard() ? loud * 0.9 : 0, x.currentTime, 0.35);
  const beat = () => {
    if (!alive()) { x.close(); return; }
    if (heard()) { if (Math.random() < 0.42) crack(); if (Math.random() < 0.05) chirp(); }
    win.setTimeout(beat, BEAT_MS);
  };
  const seen = () => { if (alive()) level(); else doc.removeEventListener('visibilitychange', seen); };
  doc.addEventListener('visibilitychange', seen);
  beat();
  return { set(v) { loud = v; x.resume(); level(); }, closed: () => x.state === 'closed' };
}

/** The Sound press in the stage's corner, and its volume while it is on. */
export function soundButton(win, stage) {
  if (typeof win.AudioContext !== 'function') return null;
  let on = false, volume = 0.5, night = null;
  const box = node(stage.el.ownerDocument, '<div class="id-sound ik">' + IK.btn('', { attrs: { 'data-id-sound': '' } }) + '<input type="range" min="0" max="100" aria-label="' + t('entry.volume') + '" hidden></div>');
  const press = /** @type {HTMLElement} */ (box.firstChild), slide = /** @type {HTMLInputElement} */ (box.lastChild);
  press.innerHTML = '<i aria-hidden="true"></i><span></span>';
  const say = () => {
    const words = t(on ? 'entry.sound_on' : 'entry.sound_off');
    press.lastChild.textContent = words;
    press.setAttribute('aria-label', words);
    press.setAttribute('aria-pressed', String(on));
    slide.hidden = !on;
    slide.value = String(volume * 100);
    slide.style.setProperty('--v', slide.value);
  };
  const play = () => {
    if (on && (!night || night.closed())) night = createNight(win, () => stage.el.isConnected);
    if (night && !night.closed()) night.set(on ? volume : 0);
  };
  press.addEventListener('click', () => { on = !on; play(); say(); });
  slide.addEventListener('input', () => { volume = Number(slide.value) / 100; play(); say(); });
  say();
  stage.el.appendChild(box);
  return { wake: play };   // back from a game: the night takes up again if it was on
}
