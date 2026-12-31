#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/clan-boss-news.mjs — THE CLAN HEARS OF ITS FIGHT (played as a clan of four, 2026-12-31).
//
//   node tests/clan-boss-news.mjs                          the rules
//   node tests/clan-boss-news.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Clan Boss news - members hear of the call, a Broken attack, the fall and the Spoils, and the hunt bar shows his shared Health
// ci-run: node tests/clan-boss-news.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-boss-news.mjs --mutate
//
// mutant-anchors: src/shell/clan-boss-news.js src/shell/alerts.js src/shell/widgets/hunt-topbar.js src/shell/windows/clan-iron.js src/shell/windows/clan-boss-pane.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   CN-NEWS    the call for a member not in the fight, a Broken attack for one who is, the fall, then the open Spoils; each told once, the older ones never after a newer
//   CN-QUIET   no call for a hero under the Level, for one in the fight, or once joining has closed; nothing with no fight
//   CN-CLAIM   a claim waits only while the Spoils are open, may be claimed, and no choice is made
//   CN-HEALTH  the hunt bar's shared Health stands in his room alone, never 0% while he stands nor 100% once hurt, then Defeated
//   CN-WIRED   the alert centre asks for the news, the hunt bar draws the Health and its press opens the Clan Boss tab, entering closes the window
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';
import { clanBoss, id } from './_social-scenes.mjs';

const GUARD = 'tests/clan-boss-news.mjs', NOW = '2026-12-31T06:00:00Z', F = 'clanboss:' + id(90) + ':';

async function pure(base) {
  const fails = [];
  const ok = (rule, yes, what) => { if (!yes) fails.push(rule + ' ' + what); };
  const { clanBossNews, clanFightLeft, spoilsToClaim } = await import(pathToFileURL(join(base, 'src/shell/clan-boss-news.js')).href);
  const src = (f) => readFileSync(join(base, f), 'utf8');
  /** A Level `level` hero whose section is scene `stand`, changed by `edit`. */
  const hero = (stand, edit = () => {}, level = 30) => { const e = { now: NOW, state: {}, level: { level, xp: 0, into: 0, need: 9 } }; clanBoss(stand)(e); edit(e.clan_boss); return { slot: 0, read: (k) => e[k] ?? null, serverNow: () => Date.parse(NOW) }; };
  const said = (cs, seen = []) => { const n = clanBossNews(cs, (x) => seen.includes(x)); return n && n.id.startsWith(F) ? n.id.slice(F.length) : n && n.id; };
  const out = (b) => { b.mine = null; }, noClaim = (b) => { b.mine.may_claim = false; }, free = (b) => { b.mine.piece = null; };

  ok('CN-NEWS', said(hero('live', out)) === 'called', 'a member not in the fight hears ' + said(hero('live', out)));
  ok('CN-NEWS', said(hero('live')) === 'drain_ambush' && /^Drain Ambush is Broken/.test(clanBossNews(hero('live'), () => false).text), 'a Broken attack is told as ' + said(hero('live')));
  ok('CN-NEWS', said(hero('live'), [F + 'drain_ambush']) === null, 'a Broken attack is told twice');
  ok('CN-NEWS', said(hero('open')) === 'fell', 'his fall is told as ' + said(hero('open')));
  ok('CN-NEWS', said(hero('fell', free)) === 'spoils' && said(hero('fell')) === null && clanBossNews(hero('fell', free), () => false).also.includes(F + 'fell'), 'the open Spoils are told as ' + said(hero('fell', free)) + ', or once claimed, or his fall after them');
  ok('CN-QUIET', said(hero('live', out, 9)) === null, 'a Level 9 hero is called to a Level 10 fight');
  ok('CN-QUIET', said(hero('live', (b) => { out(b); b.fight.join_until = '2026-12-31T05:00:00Z'; })) === null, 'a member is called once joining has closed');
  ok('CN-QUIET', said(hero('idle')) === null && said({ slot: 0, read: () => null }) === null, 'a week with no fight says a line');

  ok('CN-CLAIM', spoilsToClaim(hero('fell', (b) => { b.mine.piece = null; })), 'an open claim does not wait');
  for (const [what, cs] of [['a choice made', hero('fell')], ['a pass', hero('fell', (b) => { b.mine.piece = null; b.mine.passed = true; })], ['too few falls', hero('fell', (b) => { b.mine.piece = null; noClaim(b); })],
    ['claims over', hero('fell', (b) => { b.mine.piece = null; b.fight.claims_end = '2026-12-31T05:00:00Z'; })], ['Spoils not open yet', hero('open')], ['no fight', hero('idle')]]) ok('CN-CLAIM', !spoilsToClaim(cs), what + ' still waits');

  const room = { huntId: 'great_drain', ended: false }, left = (n) => clanFightLeft(hero('live', (b) => { b.fight.left = n; }), room);
  ok('CN-HEALTH', left(8610) === '41%' && left(21000) === '100%' && left(20990) === '99%' && left(1) === '1%', 'it reads ' + [8610, 21000, 20990, 1].map(left).join());
  ok('CN-HEALTH', clanFightLeft(hero('open'), room) === 'Defeated', 'once he fell it reads ' + clanFightLeft(hero('open'), room));
  ok('CN-HEALTH', clanFightLeft(hero('live'), { huntId: 'mill_cellar', ended: false }) === '' && clanFightLeft(hero('live'), { huntId: 'great_drain', ended: true }) === '' && clanFightLeft(hero('live'), null) === '', 'it stands outside his room');

  ok('CN-WIRED', /clanBossNews\(cs, \(id\) => account\.characters\(\)\.some/.test(src('src/shell/alerts.js')), 'the alert centre never asks for the news, or tells each hero of one account');
  const bar = src('src/shell/widgets/hunt-topbar.js');
  ok('CN-WIRED', /data-hs-act="clan-boss"/.test(bar) && /'\.ht-clan'\), train \? '' : clanFightLeft\(cs, h\)/.test(bar) && /action === 'clan-boss'\) \{ ctx\.wm\.openTab\('clan', 'boss'\)/.test(bar), 'the hunt bar leaves out his Health, or its press opens nothing');
  ok('CN-WIRED', /takeTab\('clan'\)/.test(src('src/shell/windows/clan-iron.js')), 'the Clan window ignores the tab a press asked for');
  ok('CN-WIRED', /'cb-enter'\) run\([^\n]*wm\.close\('clan'\)/.test(src('src/shell/windows/clan-boss-pane.js')), 'the Clan window stays over the fight');
  return fails;
}

const N = 'src/shell/clan-boss-news.js';
const MUTANTS = [
  ['CN-NEWS a member never hears the call', N, 'f.live && !b.mine && f.joinMs', 'f.live && b.mine && f.joinMs'],
  ['CN-NEWS a Broken attack told for ever', N, 'x && !told(x.id)', 'x'],
  ['CN-NEWS the fall told after the Spoils', N, "t('shell.clan_boss_spoils'), ['fell'])", "t('shell.clan_boss_spoils'))"],
  ['CN-QUIET the Level is not read', N, 'lv.level >= b.minLevel', 'lv.level >= 1'],
  ['CN-QUIET called after joining closed', N, ' && f.joinMs > now', ''],
  ['CN-CLAIM a choice made still waits', N, ' && me.piece === null', ''],
  ['CN-CLAIM closed claims still wait', N, ' && f.claimsMs > nowOf(cs)', ''],
  ['CN-HEALTH in every room', N, ' || h.huntId !== CLAN_BOSS.hunt', ''],
  ['CN-HEALTH 100% on a hurt boss', N, 'f.left < f.size ? 0.99 : 1', '1'],
  ['CN-WIRED told by nobody', 'src/shell/alerts.js', 'clanBossNews(cs, (id) =>', 'null && clanBossNews(null, (id) =>'],
  ['CN-WIRED the press opens nothing', 'src/shell/widgets/hunt-topbar.js', "ctx.wm.openTab('clan', 'boss')", 'void 0'],
  ['CN-WIRED the tab is dropped', 'src/shell/windows/clan-iron.js', "ctx.wm.takeTab('clan')", 'null'],
  ['CN-WIRED the window stays up', 'src/shell/windows/clan-boss-pane.js', "ctx.wm.close('clan');", ''],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'the call, a Broken attack, the fall and the Spoils are told once; his shared Health stands in his room alone',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
