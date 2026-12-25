#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/field-contrast.mjs — EVERY FIELD IN THE GAME CAN BE READ (QA pass 12 player B, P2: the Clan's search, name and tag and the Friends link drew a light ink
// on the browser's own white, because their rule set `color` and no ground).
//
//   node tests/field-contrast.mjs                          the rules
//   node tests/field-contrast.mjs --mutate [--only=<name>] every planted defect must turn a NAMED rule red (tests/_mutant-verdict.mjs)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-59 | Every input, textarea and select in the game reads at 4.5 to 1 over its ground (play.html)
// ci-run: node tests/field-contrast.mjs
// ci-run: node tools/mutant-gate.mjs node tests/field-contrast.mjs --mutate
//
// mutant-anchors: src/styles/
//
// The real play.html (tests/_alpha-windows.mjs). Every window with a launcher or a key is opened, and each of its tabs, behind a door or not.
//   FC-READ   each field on the page, on screen or folded away: its text and its placeholder over the ground it stands on, 4.5 to 1 at least (WCAG AA)
//   FC-ALL    a field the sources write that no opened window drew (a Game Master's, a sign-in's) is mounted from its own markup and judged the same
//   FC-SEEN   CONTROL: the Clan's three fields and the Friends link were drawn, and at least FLOOR fields in all
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pageRun, plain, mutate, wait } from './_alpha-windows.mjs';
import { ROOT, waitWin } from './_client-harness.mjs';

const AA = 4.5, FLOOR = 24;
const WANT = ['.hcl-q', '.hcl-fname', '.hcl-ftag', '.hcl-who', '.hf-link', '.hf-name', '.hc-field', '.st-search', '.rp-text', '.hw-q'];

/* Every field the sources write, as its own opening tag ('' joins gone): [{ tag, cls }]. A checkbox, a radio and a slider hold no text. */
function written(dir = 'src', out = []) {
  for (const n of readdirSync(join(ROOT, dir)).sort()) {
    const p = dir + '/' + n;
    if (statSync(join(ROOT, p)).isDirectory()) { if (n !== 'data' && n !== 'core' && n !== 'vendor') written(p, out); continue; }
    if (!p.endsWith('.js')) continue;
    for (const m of readFileSync(join(ROOT, p), 'utf8').matchAll(/<(input|textarea|select)\b([^>]*?)(?:>|'\s*\+)/g)) {
      const type = (/type="([a-z]+)"/.exec(m[2]) || [, 'text'])[1];
      if (/^(checkbox|radio|range)$/.test(type)) continue;
      out.push({ file: p, tag: m[1], cls: ((/class="([^"']*)/.exec(m[2]) || [, ''])[1]).trim(), type });
    }
  }
  return out;
}

/* In the page: every text field's contrast, its words and its placeholder, over the first ground under it that is painted. */
const READ = (root) => {
  const rgb = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const over = (top, under) => top.c.map((v, i) => v * top.a + under[i] * (1 - top.a));
  const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const groundOf = (el) => {
    const chain = [];
    for (let e = el; e; e = e.parentElement) { const g = rgb(getComputedStyle(e).backgroundColor); if (g && g.a > 0) { chain.push(g); if (g.a === 1) break; } }
    return chain.reverse().reduce((under, g) => over(g, under), [255, 255, 255]);   // nothing painted under it: the browser's white
  };
  return [...(root || document).querySelectorAll('input, textarea, select')].filter((e) => !/^(checkbox|radio|range|file|hidden)$/.test(e.type)).map((e) => {
    const ground = groundOf(e), ink = rgb(getComputedStyle(e).color), hint = e.placeholder ? rgb(getComputedStyle(e, '::placeholder').color) : null;
    const win = e.closest('[data-hs-win]');
    return { name: (win ? win.getAttribute('data-hs-win') + ' ' : '') + e.tagName.toLowerCase() + '.' + e.className.trim().split(/\s+/).join('.'), cls: e.className,
      text: Math.round(ratio(over(ink, ground), ground) * 100) / 100, hint: hint ? Math.round(ratio(over(hint, ground), ground) * 100) / 100 : null };
  });
};

async function checks(overrides, shots, opts = {}) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot }) => {
    const { ctx, page, errors, up } = await open({ mutateEnv: (e) => { e.premium = Object.assign({}, e.premium, { active: true }); } });
    if (!up) { fails.push('FC-SEEN CONTROL: the page did not mount'); await ctx.close(); return; }
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**/hr_clan_roster*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, clan: null, invites: [], price: 100000 }) }));
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**/hr_clan_browser*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, clans: [] }) }));
    const seen = new Map();
    const take = (rowsOf) => { for (const r of rowsOf) if (!seen.has(r.name)) seen.set(r.name, r); };
    const read = async () => take(await page.evaluate(READ, null));
    await read();
    const { SHELL_WINDOWS } = await import('../src/data/shell-windows.js');
    const tabs = async (id) => {
      const n = await page.evaluate((w) => document.querySelectorAll('[data-hs-win="' + w + '"] [role="tab"]:not([hidden])').length, id);
      for (let i = 0; i < n; i++) {
        await page.evaluate(([w, k]) => { const b = document.querySelectorAll('[data-hs-win="' + w + '"] [role="tab"]:not([hidden])')[k]; if (b) b.click(); }, [id, i]);
        await page.waitForTimeout(120);
        await read();
      }
    };
    for (const w of SHELL_WINDOWS) {
      for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('Escape'); await page.waitForTimeout(90); }
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      /* its group's menu is drawn as the group opens */
      if (w.group) await page.evaluate((g) => { const b = document.querySelector('[data-hs-group="' + g + '"]'); if (b && !document.querySelector('[data-hs-group-box="' + g + '"].is-menu')) b.click(); }, w.group);
      const pressed = await page.evaluate((id) => { const b = document.querySelector('[data-hs-open="' + id + '"]'); if (b) b.click(); return !!b; }, w.id);
      if (!pressed && w.key) await page.keyboard.press(w.key.length === 1 ? w.key : w.key === 'enter' ? 'Enter' : 'Escape');
      else if (!pressed) continue;
      if (!(await waitWin(page, w.id, 5500))) continue;
      /* a window behind a door is drawn once its code has come */
      await wait(page, (id) => !document.querySelector('[data-hs-win="' + id + '"] [data-hs-door], [data-hs-win="' + id + '"] [data-farm-door]:not([data-farm-built])'), w.id, 4000);
      await read();
      await tabs(w.id);
      if (w.id === 'clan') { await page.fill('.hcl-fname', 'The Wardens').catch(() => null); await shot(page, 'clan'); }
    }
    for (const q of WANT) if (![...seen.values()].some((r) => (' ' + r.cls + ' ').includes(' ' + q.slice(1) + ' '))) fails.push('FC-SEEN CONTROL: no window drew ' + q + ' (seen: ' + seen.size + ')');
    if (seen.size < FLOOR) fails.push('FC-SEEN CONTROL: only ' + seen.size + ' fields were drawn');
    /* what no window drew, from its own markup, on a window's plate (a Game Master's, a piece's, a rune's) */
    const drawn = (f) => [...seen.values()].some((r) => f.cls && f.cls.split(/\s+/).every((c) => (' ' + r.cls + ' ').includes(' ' + c + ' ')));
    const rest = written().filter((f) => !drawn(f));
    /* the Game Master window's own sheet comes with the window, so it is asked for here as the window asks for it */
    await page.addStyleTag({ url: '/src/styles/game-master.css' });
    take(await page.evaluate(([list, fn]) => {
      const host = document.createElement('div');
      host.className = 'hs-win';
      host.innerHTML = list.map((f) => '<' + f.tag + ' class="' + f.cls + '" data-from="' + f.file + '"' + (f.tag === 'input' ? ' type="' + f.type + '" placeholder="Words">' : '></' + f.tag + '>')).join('');
      document.body.append(host);
      const out = new Function('return ' + fn)()(host).map((r, i) => Object.assign(r, { name: list[i].file + ' ' + r.name }));
      host.remove();
      return out;
    }, [rest, READ.toString()]));
    for (const r of seen.values()) {
      const rule = /^src\//.test(r.name) ? 'FC-ALL ' : 'FC-READ ';
      if (r.text < AA) fails.push(rule + r.name + ': its text is ' + r.text + ' to 1 over its ground, want ' + AA);
      if (r.hint !== null && r.hint < AA) fails.push(rule + r.name + ': its placeholder is ' + r.hint + ' to 1 over its ground, want ' + AA);
    }
    if (process.argv.includes('--list')) for (const r of seen.values()) console.log('    ' + r.text + (r.hint === null ? '' : ' / ' + r.hint) + '  ' + r.name);
    if (errors.length) fails.push('FC-READ console errors: ' + errors.join(' | ').slice(0, 300));
    await ctx.close();
  });
}

const BASE = ":where(input:not([type=\"checkbox\"], [type=\"radio\"], [type=\"range\"]), textarea, select) { background: var(--bg-0); color: var(--ink); }";
const MUTANTS = [
  ['FC-READ the base rule goes', 'src/styles/shell.css', BASE, ''],
  ['FC-READ the Clan\'s fields stand on white', 'src/styles/windows.css', '.hcl-field { flex: 1;', '.hcl-field { background: white !important; flex: 1;'],
  ['FC-READ the friend link is faint', 'src/styles/windows.css', '.hf-link { flex: 1; min-width: 0; min-height: 30px; padding: 0 8px; color: var(--ink-2);', '.hf-link { flex: 1; min-width: 0; min-height: 30px; padding: 0 8px; color: var(--line-soft);'],
  ['FC-READ a placeholder reads as its ground', 'src/styles/shell.css', ':where(input, textarea)::placeholder { color: var(--ink-3); }', ':where(input, textarea)::placeholder { color: var(--bg-2); }'],
  ['FC-ALL a field nobody opened keeps no ink', 'src/styles/game-master.css', '.gm-field { flex: 1 1 8em;', '.gm-field { color: var(--bg-1) !important; flex: 1 1 8em;'],
];
const G = { guard: 'tests/field-contrast.mjs', green: 'every field in the game reads at ' + AA + ' to 1', checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
