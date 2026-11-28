// node gen-cw9.mjs [source] [only]  -> cw9.mjs beside this file: character-window.mjs with only one CW-n block live (default 9),
// RATE (cpu throttle) and LOAD_MS (hr_load delay from the refusal on) knobs, and a timeline of calls and of the message line (TIMELINE=1).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const WT = process.cwd();
const only = process.argv[3] || '9';
let s = readFileSync(process.argv[2] || join(WT, 'tests/character-window.mjs'), 'utf8').replace(/\r\n/g, '\n');
const put = (from, to) => { if (!s.includes(from)) throw new Error('anchor gone: ' + from); s = s.replace(from, () => to); };
const u = (p) => pathToFileURL(join(WT, p)).href;
s = s.replace(/from '\.\/([^']+)'/g, (_, f) => `from '${u('tests/' + f)}'`).replace(/from '\.\.\/([^']+)'/g, (_, f) => `from '${u(f)}'`);
put("import { chromium } from 'playwright';", `import { createRequire } from 'node:module';\nconst { chromium } = createRequire('${WT}/tests/x.mjs')('playwright');`);
s = s.replace(new RegExp(`\\n    \\{ // CW-(?!${only}\\b)`, 'g'), () => '\n    if (0) { // CW-');
put('    const page = await ctx.newPage();\n    page.setDefaultTimeout(6000);', `    const page = await ctx.newPage();
    page.setDefaultTimeout(Number(process.env.RATE || 1) > 1 ? 60000 : 6000);
    if (process.env.RATE) { const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.RATE) }); }
    if (process.env.TIMELINE) await page.addInitScript(() => {
      window.__m = []; let was = null;
      setInterval(() => { const e = document.querySelector('[data-hs-win="character"] .hw-cs-titles .hh-intent-msg'); const t = e ? e.textContent : null; if (t !== was) { was = t; window.__m.push([Date.now(), t]); } }, 5);
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 80) window.__m.push([Math.round(performance.timeOrigin + e.startTime), 'LONG ' + Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
    });`);
put("    if (name === 'hr_load') return json(", "    if (name === 'hr_load' && process.env.LOAD_MS && s.slowNow) await new Promise((ok) => setTimeout(ok, Number(process.env.LOAD_MS)));\n    if (name === 'hr_load') return json(");
s = s.replace("        s.titleAnswer = () => ({ ok: false,", () => "        s.slowNow = true;\n        s.titleAnswer = () => ({ ok: false,");
put('const fails = overrides ? [] : await pure();', 'const fails = [];');
put('    s.calls.push({ name, body });', '    s.calls.push({ name, body, at: Date.now() });');
put("      if (errors.length) fails.push('CW-9 console errors", `      if (process.env.TIMELINE) {
        const m = await page.evaluate(() => window.__m);
        const all = m.map(([t, x]) => [t, 'MSG ' + x]).concat(s.calls.map((c) => [c.at, 'CALL ' + c.name + ' ' + (c.body.verb || '')])).sort((a, b) => a[0] - b[0]);
        const t0 = all.length ? all[0][0] : 0;
        for (const [t, x] of all.slice(-70)) console.log(t - t0, x);
      }
      if (errors.length) fails.push('CW-9 console errors`);
writeFileSync(join(here, 'cw9.mjs'), s);
console.log('blocks off:', (s.match(/if \(0\) \{ \/\/ CW-/g) || []).length);
