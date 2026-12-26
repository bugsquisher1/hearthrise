// tools/audio/birdless.mjs: one looped recording with the birdsong taken out of it (tools/audio/make-ambience.mjs lays the loops). PURE ESM.
const TAU = 2 * Math.PI;

/* The Fourier transform in place, its length a power of two; `back` undoes it. */
function fft(re, im, back = false) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) {
    const w = (back ? TAU : -TAU) / len, h = len >> 1;
    for (let k = 0; k < h; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k);
      for (let i = k; i < N; i += len) { const j = i + h, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
    }
  }
  if (back) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}

/* A recording made outdoors with its BIRDS TAKEN OUT (owner 2026-12-26: birdsong in the Sewer, out of the stream's own recording). A note is a few
   narrow bins standing over the sound around them; water and leaves fill the whole band. So above `from` Hz a bin is held to its neighbours' level
   and to its own usual one over the lap: the note sinks into the water and the splashes stay. Round the circle, so the seam holds. */
export function withoutBirds(x, rate, from = 900) {
  const n = x.length, N = 1024, H = N / 4, M = Math.round(n / H), half = N / 2, lo = Math.ceil(from * N / rate), y = new Float32Array(n), re = new Float64Array(N), im = new Float64Array(N);
  const win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + 0.5) / N) ** 2), at = (m) => Math.round(m * n / M), frames = [];
  for (let m = 0; m < M; m++) {
    for (let i = 0; i < N; i++) { re[i] = x[(at(m) + i) % n] * win[i]; im[i] = 0; }
    fft(re, im); frames.push([Float64Array.from(re.subarray(0, half + 1)), Float64Array.from(im.subarray(0, half + 1))]);
  }
  const mags = frames.map(([a, b]) => a.map((v, k) => Math.hypot(v, b[k]))), mid = (v, q) => v.sort((a, b) => a - b)[Math.floor(v.length * q)];
  const usual = Array.from({ length: half + 1 }, (_, k) => (k < lo ? 0 : mid(mags.map((g) => g[k]), 0.35)));
  for (let m = 0; m < M; m++) {
    const [a, b] = frames[m], g = mags[m];
    /* how much louder than usual the whole band is right now: a splash lifts all of it, a bird does not */
    const lift = mid(g.slice(lo).map((v, k) => v / (usual[k + lo] || 1e-9)), 0.4);
    re.fill(0); im.fill(0);
    for (let k = 0; k <= half; k++) {
      const most = k < lo ? Infinity : 1.7 * Math.min(usual[k] * Math.max(1, lift), mid(g.slice(Math.max(lo, k - 24), k + 25), 0.35)), hold = g[k] > most ? most / g[k] : 1;
      re[k] = a[k] * hold; im[k] = b[k] * hold;
      if (k && k < half) { re[N - k] = re[k]; im[N - k] = -im[k]; }
    }
    fft(re, im, true);
    for (let i = 0; i < N; i++) y[(at(m) + i) % n] += re[i] * win[i] / 1.5;
  }
  return y;
}
