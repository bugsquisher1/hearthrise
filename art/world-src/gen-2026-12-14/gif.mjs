// gif.mjs: a minimal GIF89a encoder (global palette of at most 255 colours + 1 transparent, LZW, looping) for preview GIFs only.
export function encodeGIF(frames, delayCs = 12, scale = 1) {
  const W = frames[0].width * scale, H = frames[0].height * scale; const pal = new Map(); const idx = [];
  for (const f of frames) { const a = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (((y / scale) | 0) * f.width + ((x / scale) | 0)) * 4;
    if (f.data[s + 3] < 128) { a[y * W + x] = 0; continue; } const k = (f.data[s] << 16) | (f.data[s + 1] << 8) | f.data[s + 2];
    if (!pal.has(k)) { if (pal.size >= 255) { let best = 1, bd = 1e9; for (const [c, i] of pal) { const d = ((c >> 16) - f.data[s]) ** 2 + (((c >> 8) & 255) - f.data[s + 1]) ** 2 + ((c & 255) - f.data[s + 2]) ** 2; if (d < bd) { bd = d; best = i; } } a[y * W + x] = best; continue; } pal.set(k, pal.size + 1); }
    a[y * W + x] = pal.get(k); } idx.push(a); }
  const out = []; const w8 = (b) => out.push(b & 255), w16 = (v) => { w8(v); w8(v >> 8); };
  for (const c of 'GIF89a') w8(c.charCodeAt(0)); w16(W); w16(H); w8(0xf7); w8(0); w8(0);
  const P = [[0, 0, 0], ...[...pal.keys()].map((k) => [k >> 16, (k >> 8) & 255, k & 255])]; for (let i = 0; i < 256; i++) { const c = P[i] || [0, 0, 0]; w8(c[0]); w8(c[1]); w8(c[2]); }
  out.push(0x21, 0xff, 0x0b, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (const a of idx) {
    out.push(0x21, 0xf9, 4, 0x09, delayCs & 255, delayCs >> 8, 0, 0); w8(0x2c); w16(0); w16(0); w16(W); w16(H); w8(0); w8(8);
    // LZW, 8-bit codes
    const clear = 256, eoi = 257; let dict = new Map(), next = 258, size = 9; const bytes = []; let cur = 0, nbits = 0;
    const emit = (c) => { cur |= c << nbits; nbits += size; while (nbits >= 8) { bytes.push(cur & 255); cur >>= 8; nbits -= 8; } };
    emit(clear); let w = a[0];
    for (let i = 1; i < a.length; i++) { const k = a[i], key = w * 256 + k; if (dict.has(key)) { w = dict.get(key); continue; } emit(w);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; } else { emit(clear); dict = new Map(); next = 258; size = 9; } w = k; }
    emit(w); emit(eoi); if (nbits > 0) bytes.push(cur & 255);
    for (let i = 0; i < bytes.length; i += 255) { const ch = bytes.slice(i, i + 255); w8(ch.length); out.push(...ch); } w8(0);
  }
  w8(0x3b); return Buffer.from(out);
}
