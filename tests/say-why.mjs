#!/usr/bin/env node
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ════════════════════════════════════════════════════════════════════════
// tests/say-why.mjs — IF THE PLAYER TRIES SOMETHING AND CAN'T, THE GAME SAYS WHY.
//
// Tyler 10-25: "clicking 'cook all' when I don't have the skill doesn't tell me
// why it's not cooking it. This needs to be a theme across the game." The item
// menu's Cook all was greyed with no words (the bag's own pre-check knew the
// reason and only the main button said it). The class has two halves:
//
//   SW-1 EVERY INTENT SITE SPEAKS (static). Every call in src/shell/** and
//        src/app/** to an intent (a CharacterSession method that asks the server,
//        or an export of src/session/*-intents.js) has a speaker beside it
//        (runIntent, runQuick which is runIntent, refusalText, refusalWords, or a same-file wrapper of one), or
//        hands its answer up to a function whose callers do. A site that drops the
//        refusal is red BY NAME.
//   SW-2 EVERY CONTROL THAT IS OFF FOR A RULE SAYS SO (static). Every `disabled`
//        whose condition is more than "a press is in flight" is listed in REASONS
//        with the visible words that say why (not a title: phones have no hover),
//        and those words must still be in its file. A new rule-disabled control
//        with no entry is red; deleting its words is red.
//   SW-3 THE WORDS ARE THE SERVER'S NUMBERS (pure). The engine's activity_locked on a
//        spawn-gated hunt reads its own words, never the fallback. (Its fuel arms, Big
//        Bones above the old Inner Flame skill, left with the Hearth's fuel runs:
//        lane/cloud-retire-flame-skill, 2026-12-05.)
//   SW-5 TRADING OFF IS SAID IN THE BAG (pure; blind playthrough 2026-12-13, C2-F3): while the server's last market answer says trading
//        is off (windows/market-door.js tradingShut; the window's reads or the page's market watch, noteTradingRules), the item menu's List
//        on market is ONE off line, "Trading opens with the Market"
//   SW-6 MOSSBACK'S ENTER NAMES WHO HOLDS IT UP (pure): the hero at a job, the hero in training, the party still out, the leader, the Level
//   SW-4 ON SCREEN (play.html, stubbed server): the item menu offers no Burn all (no
//        fuel run is left); the loot plan's Sell on a starting-kit item is off WITH its
//        visible line; a Shop buy short of gold says how much more.
//        `--shots <dir>` saves each at
//        1440×900 and 844×390.
//
//   node tests/say-why.mjs                   the rules
//   node tests/say-why.mjs --shots <dir>     the rules + screenshots
//   node tests/say-why.mjs --mutate          every planted defect must turn a NAMED rule RED; a throw, a plant that does not parse or a
//                                            line with no SW id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/shell/windows/shop.js src/shell/windows/inventory/actions.js src/shell/windows/inventory/menu.js src/shell/windows/inventory/bury.js src/session/refusal.js src/shell/intent-words.js src/shell/windows/services.js src/shell/windows/work-jobs.js src/styles/windows.css
// ════════════════════════════════════════════════════════════════════════
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB, waitWin, signIn } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { harnessFail, judge, judgePlanted, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { SHELL_TEXT } from '../src/data/text/shell.js';

const ARGS = process.argv.slice(2);
const SHOTS = ARGS.includes('--shots') ? ARGS[ARGS.indexOf('--shots') + 1] : null;
const clone = (o) => JSON.parse(JSON.stringify(o));

async function walk(dir) {
  const out = [];
  for (const e of await readdir(join(ROOT, dir), { withFileTypes: true })) {
    const p = dir + '/' + e.name;
    if (e.isDirectory()) out.push(...await walk(p));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

/** Every file the guard reads, as text (a mutant replaces one). */
async function sources(over) {
  const files = {};
  for (const f of [...await walk('src/shell'), ...await walk('src/app'), ...await walk('src/session')]) {
    files[f] = over && over[f] !== undefined ? over[f] : (await readFile(join(ROOT, f), 'utf8')).replace(/\r\n/g, '\n');
  }
  return files;
}

/* ── SW-1 ─────────────────────────────────────────────────────────────── */
/* gmRefusal (game-master-parts.js) is refusalText with the Game Master's own refusals before it */
const SPEAK = ['runIntent', 'runQuick', 'refusalText', 'refusalWords', 'gmRefusal'];
/* Calls that are not a player's action (nothing to refuse to a press), each with why. */
const QUIET = Object.freeze({
  settleTownActivity: 'a best-effort collect before a start; the start itself is the intent that answers',
  "edgeIntent('sheet'": 'the Character window asks for its sheet on opening; a read, never a press',
  'r = await marketMine(cs); } catch': 'the sale notices\' background read (market-watch.js); a refusal leaves nothing new to tell, and the next read tries again',
  'try { await readOffers(account, cs); } catch': 'the trade offers\' background read (offer-watch.js, on an inbox nudge or a hero opening); a refusal leaves the lines as they are, and the next nudge, (re)join or open reads again',
  'r = await carryOnPlan(ctx.account, cs, null); } catch': 'the return card\'s plan read (carry-on.js readPlan), never a press: a refused read offers no Carry on, each hero keeps its own press, and the next hunt start or end reads it again',
  'Promise.resolve(c.noticeSeen(n))': 'a line about a returned item or new scrolls, put away: it is gone from the page at once, and a refused close brings it back with the next answer',
  'm.readRoster(account)': 'the clan invites\' background read (social-watch.js, once a page while the Clan door is shut); a refusal leaves the door as it is',
  'm.clanWaits(r)': 'no ask: the roster that read brought, turned into alerts (clan-intents.js clanWaits, pure); a refused read makes none',
  /* THE FIRST MINUTE (src/app/first-entry.js): sent once for a hero just made, not for a press of these verbs */
  'const r = await takeTask(account, cs, FIRST_TASK': 'the first minute\'s courtesy take of Tamsin\'s rat task: the game opens without it, and her card in town offers the task again with its own Take, which speaks',
  'wearPlan(account, cs, Object.fromEntries(': 'the pieces a hunt\'s end came before, put on in town (town-news.js putOnAtHome): the press was made in the hunt, and a refusal raises the "Not equipped on …" alert, which names them',
  'm.equipAcross(ctx)': 'the rest of the Hunt Report\'s Equip (company-chores.js companyPress), after each hero\'s own pieces, whose refusal speaks: what could not be handed over keeps its "Upgrade for …" in the list',
  askSales: 'All Heroes\' Recent Sales read (buyback.js readSales) on opening and after a sale, never a press: a refusal leaves the list unshown, and Buy Back itself speaks',
  /* Wanted demand (market-demand.js, lane/market-wanted-client): the bag's and Storage's one read per opening, never a press */
  askDemand: 'the bag\'s and Storage\'s demand read on opening (market-demand.js): a refusal leaves the tips on the shop\'s value, waits five minutes, and the next opening asks again',
});
const RESERVED = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return']);

/** The CharacterSession methods that ask the server, and every export of src/session/*-intents.js. */
function intentNames(files) {
  const names = new Set();
  const cs = files['src/session/character-session.js'];
  const heads = [...cs.matchAll(/^ {2}(?:async )?([a-zA-Z]\w*)\([^)]*\) \{/gm)];
  heads.forEach((m, i) => {
    const body = cs.slice(m.index, i + 1 < heads.length ? heads[i + 1].index : cs.length);
    if (!RESERVED.has(m[1]) && /this\._ask\(|this\.intents\.track\(|this\._server\.rpc\(/.test(body)) names.add(m[1]);
  });
  names.add('edgeIntent');
  for (const [f, t] of Object.entries(files)) {
    if (!/^src\/session\/[\w-]+-intents\.js$/.test(f)) continue;
    for (const m of t.matchAll(/^export (?:async )?function (\w+)/gm)) names.add(m[1]);
  }
  for (const q of ['load', 'hello', 'connect', 'flushResidue']) names.delete(q);
  return names;
}

/* The top-level declaration a line belongs to: its name, or null. */
function ownerOf(lines, i) {
  for (let j = i; j >= 0; j--) {
    const m = /^(?:export )?(?:async )?function (\w+)|^(?:export )?const (\w+) = |^([\w.]+) = (?:async )?function/.exec(lines[j]);
    if (m) return m[1] || m[2] || m[3];
  }
  return null;
}

/** SW-1: [{ at, why }] for every intent call whose refusal reaches no words. */
export function silentSites(files) {
  const names = intentNames(files);
  const out = [];
  const callers = Object.entries(files).filter(([f]) => f.startsWith('src/shell/') || f.startsWith('src/app/'));
  /* Same-file wrappers of a speaker speak too (actions.js send, alerts.js settle), to a fixed point. */
  const speakersOf = (t) => {
    const lines = t.split('\n');
    const sp = new Set(SPEAK);
    for (let grew = true; grew;) {
      grew = false;
      lines.forEach((l, i) => {
        const re = new RegExp('\\b(' + [...sp].join('|') + ')\\(');
        if (!re.test(l) || /^\s*(\/\/|\/\*|\*)/.test(l)) return;
        const o = ownerOf(lines, i);
        if (o && !o.includes('.') && !sp.has(o)) { sp.add(o); grew = true; }
        /* a local wrapper: `const send = (fn, busy, done) => runIntent(sc, repaint, fn, busy, done);` */
        const local = /\bconst (\w+) = (?:async )?\([^)]*\) => /.exec(l);
        if (local && !sp.has(local[1])) { sp.add(local[1]); grew = true; }
      });
    }
    return sp;
  };
  const passed = new Set(names);
  const work = [...names];
  const seen = new Set();
  while (work.length) {
    const name = work.shift();
    for (const [f, t] of callers) {
      const lines = t.split('\n');
      const sp = speakersOf(t);
      /* a speaker called, or handed in as the call's own sender (`stopWork(cs, send)`) */
      const speakRe = new RegExp('\\b(' + [...sp].join('|') + ')(\\(|\\s*[,)])');
      const callRe = new RegExp('(?:\\.|\\b)' + name + '\\(', 'g');
      lines.forEach((l, i) => {
        if (/^\s*(\/\/|\/\*|\*)/.test(l) || /^(?:export )?(?:async )?function /.test(l) || /^import /.test(l)) return;
        for (const m of l.matchAll(callRe)) {
          const pre = l.slice(0, m.index).replace(/[\w$.]+$/, '');   // without the receiver (`cs`, `st.cs`, `target`)
          if (name !== 'edgeIntent' && !names.has(name) && /function\s*$/.test(pre)) continue;
          const key = f + ':' + (i + 1) + ':' + name;
          if (seen.has(key)) continue;
          seen.add(key);
          if (Object.entries(QUIET).some(([k]) => (k === name) || l.includes(k))) continue;
          const near = lines.slice(Math.max(0, i - 2), i + 7).join('\n');
          if (speakRe.test(near)) continue;
          /* The answer handed up: its owner is an intent for ITS callers. */
          /* handed up = returned itself (`return cs.x(…)`, `=> cs.x(…)`), or held in a name that is returned
             (`const a = await cs.x(…); if (!a.ok) return a;`) */
          const after = lines.slice(i, i + 4).join('\n');
          const held = /(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?$/.exec(pre);
          const owner = ownerOf(lines, i);
          if (/\breturn\s+(?:await\s+)?$/.test(pre) || /=>\s*(?:await\s+)?$/.test(pre)
            || (held && new RegExp('\\breturn\\b[^;\\n]*\\b' + held[1] + '\\b').test(after))) {
            if (owner && !owner.includes('.') && !passed.has(owner)) { passed.add(owner); work.push(owner); continue; }
            if (owner && passed.has(owner)) continue;
          }
          out.push({ at: f + ':' + (i + 1), why: name + '() answers a refusal nobody shows (no runIntent/refusalText/refusalWords beside it)' });
        }
      });
    }
  }
  /* Never blind: the shell sends ~50 intents from ~25 files (2026-10-25). */
  if (seen.size < 40) out.push({ at: 'src/shell', why: 'only ' + seen.size + ' intent call sites found: the scan is blind' });
  /* A function the answer was handed up to must have a caller that speaks or hands it on (else it is dropped there). */
  for (const name of passed) {
    if (names.has(name)) continue;
    const called = callers.some(([, t]) => new RegExp('(?:\\.|\\b)' + name + '\\((?!.*\\{\\s*$)').test(t.replace(new RegExp('function ' + name + '\\(', 'g'), '')));
    if (!called) out.push({ at: name, why: 'hands a refusal up but nothing calls it' });
  }
  return out;
}

/* ── SW-2 ─────────────────────────────────────────────────────────────── */
/* A condition that only says "a press is in flight" (its own busy line says so). */
const BUSY = /!?\(?\b(?:st\.|sc\.|s\.|o\.|a\.|party\.|st\.sc\.)*(?:pending|sending|confirm|leaving|over)\b\)?|\b\w+\([\w.]*\)\.pending\b|PENDING\.has\(\w+\)|RENAMING\.has\(\w+\)|\bv\.off\b|\boff\b(?!\()/g;

/**
 * Every control that is off for a RULE, by file: the condition's text (a substring) and the words on screen that say
 * why, which must be in the file. `where` names where they show. The report's table is this list.
 */
export const REASONS = Object.freeze({
  /* the daily reward (2026-12-29): a claim in flight, and a claim with no reward chosen yet */
  'src/shell/windows/daily.js': [
    { cond: 'SC.pending || !d.ready', words: "SC.pick ? null : t('daily.choose')", where: 'Light the Fire with no reward chosen: its tooltip says to choose one; a claimed day hides it' },
    { cond: 'SC.pending', words: "text(root.querySelector('.hh-intent-msg'), SC.msg)", where: 'the three rewards while the server answers a claim: the line below says a refusal' },
  ],
  /* Quests (2026-12-31): a reward that is one of several waits for the pick, and the press says so */
  'src/shell/windows/quests.js': [
    { cond: 'sc.pending || unpicked', words: "t(unpicked ? 'quests.choose_one'", where: 'Claim with no hero\'s piece chosen: the press itself reads Choose One' },
  ],
  /* Your First Rare (2026-12-30): off while the server answers; it opens only with a hero who can wear the piece, so with none it is on its way shut */
  'src/shell/windows/your-first-rare.js': [
    { cond: 'up.busy || !mine', words: "text($('footer > p'), up.msg ||", where: 'Equip while the server answers: the line under it says a refusal' },
  ],
  /* the arena (2026-12-26): off while the server plays the fight, without four heroes, and once the day's ranked fights are spent */
  'src/shell/windows/arena.js': [
    { cond: 'p.pending || !p.heroes || (ranked', words: "!p.heroes ? t('arena.need_four') : p.msg", where: 'Fight: the line beside it says four heroes are needed; with none left today the ranked rows read Fights Left 0; while the server plays it, it reads its own busy word' },
    { cond: 'p.pending', words: "t(p.pending ? 'arena.fighting' : 'arena.fight')", where: 'a hero\'s square while the server plays the fight: the Fight button says so' },
  ],
  /* the first win's card (2026-12-27): its title press is in flight, not refused; a refusal is the line under it */
  'src/shell/windows/boss-card.js': [
    { cond: 'PRESS.pending', words: "text($('.hh-intent-msg'), PRESS.msg)", where: 'Claim Title or Set as Title while the server answers: the line below says what it answered' },
  ],
  'src/shell/windows/first-rare.js': [
    { cond: 'PRESS.pending || !!step.why', words: ': PRESS.msg || step.why)', where: 'Equip on the first Rare: the line under it says the rule that holds it, or what the server answered; while the server answers, the press is in flight' },
  ],
  'src/shell/death-replay-view.js': [
    { cond: 'at >= film.length', words: "at >= film.length ? 'early.watch_again'", where: 'Skip once a fight\'s film is over: the end stands on screen, and Play reads Watch Again' },
  ],
  /* the new phone look's row (2026-12-26): what stands there is a picture and a line, not an action refused */
  'src/shell/widgets/phone-strip.js': [
    { cond: 'going', words: "text(q('.ph-said'), going ? leavingLine(", where: 'Leave Hunt while the hero is on the way out: the line beside it is the countdown' },
  ],
  'src/shell/widgets/phone-hud.js': [
    { cond: '!own', words: "attr(b, 'aria-label', f.name)", where: 'a friend\'s hero in the row of faces: its name and Health are the whole of it, and no sheet of yours stands behind it' },
    { cond: '!away', words: "name: t('door.to", where: 'the line over the World in town: it only names the place; on a hunt it opens the hunt\'s sheet' },
  ],
  /* the clicking pass (2026-12-24): the bar's Loadout menu, a hero's card and Preparation's press for everybody */
  'src/shell/widgets/iron-loadouts.js': [
    { cond: 'held || l.off', words: "l.off && l.why ? l.name + ' · ' + l.why", where: 'a loadout in the bar\'s menu during a hunt: its own line names the weapon type it needs; while the server answers, the bar\'s line says Equipping' },
  ],
  /* Combat Effects' Custom: never picked, it is what the box reads once a setting under it was moved by hand, and its own word says so */
  'src/shell/windows/settings.js': [
    { cond: 'o.off', words: "' disabled' : '') + '>' + esc(o.label)", where: 'Custom in the Combat Effects box of the older Settings window: the same state' },
  ],
  /* Hunt Preparation: a loadout, a place in the party */
  'src/shell/windows/hunt-ready-hero.js': [
    { cond: 'v.off && x[0] !== \'party-invite\'', words: "text(el.querySelector('p'), t('hunts.strip_open'))", where: 'Bring in an open spot while a press is out: the foot\'s own line says which press' },
    { cond: '!!off', words: "' · ' + off.why", where: 'a loadout of another weapon type during a hunt: its own line in the list says what it needs' },
    { cond: 'v.off || list.length < 2', words: "loadoutName(p.name)", where: 'Loadout: with one saved the box reads its name, there is nothing to change to; while a press is out the foot\'s line says which' },
  ],
  'src/shell/windows/hunt-iron-acts.js': [
    { cond: "id === 'remove' && sc.pending", words: "t('widgets.removing')", where: 'Remove from Party in a hero\'s menu while the Hunts window\'s own press is on its way: the window\'s line says which' },
  ],
  'src/shell/windows/report-stage.js': [
    { cond: 'hold', words: "text(el.querySelector('.rr-msg'), st.msg || (hold ? t('details.why_equip'", where: 'Equip on an opened Rare: the line under the presses says "Equip: Available in Town" or the hunt\'s own rule, as Item Details does, and data-off-why and the title say it on a press' },
  ],
  'src/shell/windows/report-sell.js': [
    { cond: 'st.pending || !!why', words: "why || gold(p.sell)", where: 'Sell on an opened Rare: the press\'s own second line says "Item Locked" or "Shop Limit Reached" in the price\'s place' },
    { cond: 'st.pending || !!why', words: "why || partsText(yieldOf(cs, [p]))", where: 'Salvage beside it: "Item Locked" in the parts\' place' },
  ],
  /* upgrades put on during a hunt (hunt-upgrades.js): the next press waits for the pieces on their way, and says so itself */
  'src/shell/needs-you.js': [
    { cond: 'd.off', words: "pending && st && st.armed && d.go === 'regear' ? st.armed : d.label", where: 'Equip upgrades on the return card while pieces are on their way: the press itself reads "Equipping…" (gear-choice.js)' },
  ],
  /* Why did we die? (why-died.js): the line beside the press reads "Reading the hunt…" while the server answers */
  'src/shell/why-died.js': [
    { cond: "!!st && st.state === 'busy'", words: "st.state === 'busy' ? t('early.why_busy')", where: 'Why did we die? on the report while its answer is on the way: the line beside it says so' },
  ],
  'src/shell/windows/report-gear.js': [
    { cond: 'p.off', words: "t(p.off ? 'bag.equipping'", where: 'Equip Upgrades on Welcome Back while pieces are on their way: the press itself reads "Equipping…"' },
  ],
  /* the slain heroes in Your Heroes (H15): the portrait shows a hero, Rejoin brings one back */
  'src/shell/widgets/iron-fallen.js': [
    { cond: 'way.full', words: "(way.full ? refusalWords('party_full') : '')", where: 'Rejoin Party on the plate in town while no seat is left: the line under the plate says the party is full' },
    { cond: 'shown', words: "cls(li, 'is-self', shown)", where: 'the portrait of the hero already shown: the card wears the shown hero\'s frame and there is nobody else to show' },
    { cond: 'v.pending || !x.back', words: "text(li.querySelector('.hp-fell-full'), x.back ? '' : refusalWords('party_full'))", where: 'Rejoin while the party has no seat: the line on the card says the party is full; pending is the press already on its way' },
    { cond: 'v.pending', words: "text(li.querySelector('.hp-fell-msg'), v.said(x))", where: 'Stay in Town while the server answers: the card\'s last line says what it answered' },
  ],
  'src/shell/windows/report-side.js': [
    { cond: 'worn ||', words: "text(all, t(worn ? 'summary.rr_worn' : 'details.equip_all'))", where: 'Equip All once every piece is on: the button itself says so' },
    { cond: 'STEADY_MS', words: "text(all, t(worn ? 'summary.rr_worn'", where: 'View Upgrades for under two seconds after a piece goes on, so a double click opens nothing: the pieces beside it read as on' },
    { cond: 'cur.live', words: "cur.live ? t('summary.rp_in_town')", where: 'Deposit on Loot Kept during a hunt: the small line under the item says Deposit in Town' },
  ],
  'src/shell/windows/report-cache.js': [
    { cond: 'live ||', words: "if (item && live) return refusalWords('hunt_open', 'cache_open')", where: 'Open on a cache during a hunt: the small line under its name says caches open after the hunt' },
  ],
  'src/shell/windows/training.js': [
    /* live audit 2026-12-07: Buy off on a purse short of it; the row's price line says "need N more" */
    { cond: '!!why', words: "text(row.querySelector('.tw-gear-fig'), gearPriceWords(o.price, purse))", where: 'Training Buy: the row\'s price line says how much more gold it needs, and data-off-why and the title say it on a press' },
    { cond: '!!block', words: "text(root.querySelector('.tw-off-why'), block)", where: 'Start training: the line above it says why (out hunting, in a party, no quote, a purse under the first hour, the dummy in use), and data-off-why says it on a press' },
    /* 2027-05-20-yard-stop.sql, post-140 audit C10: a Stop pending to the server's close */
    { cond: '!!stopping', words: "text(root.querySelector('.tw-stop-why'), stopping)", where: 'Stop training while its Stop pends: the line beside it says the hunt bar\'s words ("Leaving in 3s", "Leaving now…"), and data-off-why says it on a press' },
  ],
  /* Carry on (1024-carry-on.sql) is the away card's one press (windows/away.js), offered only while the server's plan sends a hero, off only while it is out;
     the company's Wear upgrades is the hunt page's (hunt-after-pane.js), hidden until the section comes, off only while a press is out (lane/ux-first-screen-2) */
  /* the plan's ground on a ground's page (1051-company-start.sql): hidden until the server's section has come; off only while its own press is
     out, when the page's line says Sending… (runIntent's busy words) */
  'src/shell/windows/company-pane.js': [
    { cond: '!co || o.pending', words: "t('heroes.sending')", where: 'Go here at the next Start: hidden until the company section has come; off while a press is out, the page\'s line says Sending…' },
    /* the Risk pick (R1 / R7, 12-targets 3.1): off for a member (its leader's Risk) and until the server's `danger` section has come */
    { cond: '!d || o.pending || o.follower', words: ": t('hunts.stance_leader')) : !d ? t('hunts.stance_reading')", where: 'the Depth Limit\'s plates: the line under them says a member\'s limit is set by the party leader, or that it is being read; Sending… on the page\'s line while a press is out' },
  ],
  /* the recruit press (1053-recruits.sql, Tyler RD-Q6 a): off until the first hero reaches the press's Level, when the line above it says when they come */
  'src/shell/windows/recruits-pane.js': [
    { cond: 'sc.pending || !o.ready', words: "t('heroes.recruits_wait', { count, name, at: o.at })", where: 'a recruit\'s name field: off with the press, the line above the rows says the recruits come when the first hero reaches Level 5 (or Recruiting… while a press is out)' },
    { cond: 'sc.pending || !o || !o.ready', words: "t('heroes.recruits_wait', { count, name, at: o.at })", where: 'Recruit 3 heroes: the line above the rows says the recruits come when the first hero reaches Level 5; with no offer the press is hidden; Recruiting… while a press is out' },
  ],
  /* lane/cloud-company-flame: the Hearth panel's Burn, off while the company flame is at its room */
  'src/shell/windows/hearth.js': [
    { cond: '!m.bones.on', words: "attr(bones.querySelector('button'), 'aria-pressed', String(m.bones.on))", where: 'Bones to Keep while Burn Spare Bones is off: that switch stands on the same line, unlit' },
    { cond: 'm.full', words: "text(full, m.full ? t('hearth.full') : '')", where: 'Burn while the fire is full: the "Flame is full" line under the height says why' },
  ],
  /* the small windows of the new interface (2026-12-22): the line at the foot says what a press waits for */
  'src/shell/windows/small-iron/account.js': [
    { cond: 'fetching ||', words: "t(fetching ? 'account.data_busy' : 'annex.ac_download')", where: 'Download while the file is being made: the press itself reads Preparing' },
    { cond: 'busy || !ready', words: "text(said, busy || ready ? '' : t('annex.ac_need', { word: ACCOUNT_DELETE_WORD }))", where: 'Delete Account: the line at the foot says to type the word and enter the password; while it is asked the press itself says so' },
    { cond: 'busy', words: "text(go, t(busy ? 'account.deleting' : 'account.delete'))", where: 'Cancel while the request is on its way: the press beside it says the account is being deleted' },
  ],
  'src/shell/windows/small-iron/layout.js': [
    { cond: 'row.removable ?', words: "IK.row(t('annex.hud_hide'), t('annex.not_available'))", where: 'a panel that is always shown: its tooltip says it can\'t be hidden or moved' },
    { cond: '!L.visible', words: "prop(at('[type=\"checkbox\"]'), 'checked', L.visible)", where: 'the opacity of a hidden panel: the empty mark at the head of its own row' },
  ],
  'src/shell/windows/small-iron/report.js': [
    { cond: 'busy', words: "t(busy ? 'moderation.sending' : 'annex.rep_send')", where: 'the reasons while the report is on its way: the press reads Sending' },
    { cond: '!f.reason ||', words: "text(at('.sm-said'), f.said || (f.reason ? '' : t('moderation.pick_reason')))", where: 'Send Report: the line beside it says to pick a reason' },
  ],
  'src/shell/windows/small-iron/share.js': [
    { cond: '!code', words: "!code ? t('annex.ps_needs')", where: 'Copy with nothing to share: the line under the code says what a plan needs' },
    { cond: '!sends ||', words: "t('annex.changes', { count: sends }) : t('share.nothing')", where: 'Apply Plan with nothing to change: the line at the foot says so' },
  ],
  'src/shell/windows/hearth-iron.js': [
    { cond: 's.out || s.busy', words: "why: s.out ? t('annex.auto_locked') : ''", where: 'the Auto-burn choices: "Setting Locked While Hunting" stands in their heading; busy is a press waiting for its answer' },
    { cond: 's.out || s.busy || !s.flame.keep', words: "k.keep === 'off' ? t('annex.burns_out')", where: 'Sell the Rest: the same heading while hunting; with Auto-burn off, the lit choice right above it reads "Off: Fire burns out"' },
  ],
  'src/shell/windows/house-works-body.js': [
    { cond: '!v.canBuy', words: "text(box.querySelector('.hk-why'), v.why)", where: 'Buy on the hall works: the line under the list says why (short of the price, the daily limit); only the next work shows a Buy, and every work built reads "All Works Built"' },
  ],
  /* the weapon glow row (1101-weapon-glow.sql, GL-3): only the next tier shows a Buy, only an owned tier not shown an Equip */
  'src/shell/windows/character/glow-body.js': [
    { cond: '!v.canBuy', words: "text(box.querySelector('.gw-why'), v.why)", where: 'Buy on the weapon glow: the line under the list says why (short of the price); every gold tier owned reads \"Every gold glow owned\" and no Buy shows' },
  ],
  'src/shell/windows/house-dummy.js': [
    { cond: '!canBuy', words: "text(box.querySelector('.hd-why'), block)", where: 'Unlock on the dummy: the line under the ladder says why (no Homestead, short of the next price); every skill held reads "Every skill is unlocked" and hides the buttons' },
  ],
  /* the boss's page of Preparation in the new interface (Call Out and Boss Hall on one page) */
  'src/shell/windows/boss-iron.js': [
    { cond: 'n <= 1 : n >= top', words: "q ? t('bossfight.up_to', { n: top }) : ''", where: 'Fewer at one fight, More and Max at the most the stamina covers: the figure over the slider says the count and "Up to 40" under it' },
    { cond: '!!why || !read.open', words: "text(cost.firstElementChild, why || side.cost[0])", where: 'Call Out / Open the hall: what holds it stands beside the press in place of its cost (Requires 10 Wins, Requires 1 Hall Key, Available in Town, Party Leader Only, Loading…); with a press out the page\'s line says Sending…' },
  ],
  'src/shell/windows/boss-call-pane.js': [
    { cond: '!open', words: 'BOSS_CALL_WORDS.noQuote', where: 'Call out: the line above the press reads the server\'s why (party of two, leader only, 3 a day), the hunt under way, or no answer yet' },
  ],
  /* the world boss's panel (1562-world-boss.sql) */
  'src/shell/windows/world-boss-pane.js': [
    { cond: '!!why || v.pending', words: "text(box.querySelector('.hw-boss-why'), why)", where: 'Enter: the line beside it says why (a hero under the Level, a hunt under way, a member of another\'s party); while a press is out the status line says Entering' },
    { cond: 'v.pending', words: "t('boss.claiming')", where: 'Claim Rewards: off only while a press is out, and the status line says so; with nothing due it is hidden' },
  ],
  /* a keyed hall's press (lane/b-barrow-boss-room): off while hunting, for a party member who is not its leader, with no key, and while the door opens */
  'src/shell/windows/boss-hall-pane.js': [
    { cond: '!open', words: "text(box.querySelector('.hw-call-line'), hallWords(said, hall))", where: 'Open the hall: the line above the press says why (out hunting, only the party leader can open it, no key in the bag), or how many keys the hero has' },
  ],
  /* the Talents window, both looks (talents/panel.js and pops.js name every part; these two draw them): a press off for a rule, with its reason in the line above it */
  'src/shell/windows/talents/index.js': [
    { cond: 'o.off', words: "esc(p.why)", where: 'Learn, Switch, Take Vow, Reset, Use Build: the line above the press says what is missing (Requires Level 30, Requires Town, No Talent Points)' },
    { cond: 'p.off', words: "esc(p.badge)", where: 'one of two Talents a hero keeps both of: its badge reads Learned' },
    { cond: 'p.off', words: "esc(p.value)", where: 'a Road Auto-Allocate cannot follow: its value reads Requires Reset' },
  ],
  'src/shell/windows/talents/iron-side.js': [
    { cond: 'p.off', words: "esc(p.badge)", where: 'one of two Talents a hero keeps both of: its badge reads Learned' },
    { cond: 'p.off', words: "esc(p.value)", where: 'a Road Auto-Allocate cannot follow: its value reads Requires Reset' },
    { cond: 'f.busy', words: "esc(sc.msg)", where: 'Auto-Allocate while a press is out: the line beside it says Saving' },
  ],
  /* Share plan (lane/wn-sh SH): Copy is off with no plan to share, Use this plan when the pasted code changes nothing */
  'src/shell/windows/plan-share.js': [
    { cond: '!code', words: "t('share.none')", where: 'Copy: the line where the code stands says Nothing to share yet while the server holds no plan for this hero' },
    { cond: '!sends || sc.pending', words: "t('share.nothing')", where: 'Use this plan: hidden until a code is read; then the line beside it says Already your plan when the code changes nothing on this hero (Saving… for a press)' },
  ],
  /* the Faction tab (lane/b-faction-ui): each press that waits on the server's clock or standing has its line beside it */
  'src/shell/windows/character/faction.js': [
    { cond: '!swapReady(f, now)', words: 'nextSwapWords(f, now)', where: 'Swap to the other side: the swap line above it says when the cooldown ends ("next swap in 3 days"), from the server\'s swap_ready_at' },
    { cond: '!(f && f.swap && f.swap.ms >= f.swap.needMs)', words: 'swapLeftWords(f)', where: 'Finish the swap: the swap line above it says the hunting time still owed ("4 h 10 m left"), from the server\'s credited swap time' },
    { cond: '!claimable(f, p)', words: "t('factions.piece_needs'", where: 'Claim a piece: its row says the hours of that side\'s standing it needs' },
  ],
  /* the Burning Tower (lane/b-tower-window): Enter and Use each have the line above them that says why they're off */
  'src/shell/windows/tower.js': [
    { cond: 'pending || !tw.checkpoints.length', words: "t('tower.off_no_start')", where: 'Start Floor: off while a press is out (the busy line says so) or when the server lists no checkpoint, which the line above Enter says (No start floor available)' },
    { cond: '!!block', words: "text(root.querySelector('.tt-off-why'), block)", where: 'Enter: the line above it says why (out hunting, already climbing, a party seat that does not lead, no checkpoint the server lists), and data-off-why says it on a press' },
  ],
  /* the Unmarked Catacombs (lane/b-catacombs-client): Enter has the line above it, the Start Room says the server listed none, a door past
     the record is dim under the wing's own Deepest Room */
  'src/shell/windows/tower-catacombs.js': [
    { cond: 'pending || !listed', words: "t('catacomb.wing_best', { room: whole(w.best) })", where: 'A vault door: a press only for a door the record reaches; one past it is dimmed, and the picked wing says how deep the hero has been ("Deepest Room: 10"), the first door past it tagged Next Key' },
    { cond: '!w || !w.checkpoints.length', words: "t('catacomb.off_no_start')", where: 'Start Room: off while a press is out (the busy line says so) or when the server lists no door for the wing, which the line above Enter says (No start room available)' },
    { cond: '!!block', words: "text(pane.querySelector('.tk-off-why'), block)", where: 'Enter: the line above it says why (out hunting, already descending, a seat that does not lead, the door\'s Level with each seat under it, no door the server lists), and data-off-why says it on a press' },
  ],
  'src/shell/windows/tower-chest.js': [
    { cond: '!!block', words: "text(pane.querySelector('.tc-off-why'), k ? block : '')", where: 'Use: the line above it says why (out on a hunt, no key, its weapons not built, the key family\'s week of chests used); with no key held the press is hidden and the pane says how to earn one' },
    { cond: '!!block || all < 2', words: "t('tower.opens_left')", where: 'Use All: off for Use\'s reasons (the line above), or when the key family\'s week leaves one chest, which its "Opens left 1 / 6" line says; hidden with fewer than two keys held' },
    { cond: 'pending || !held', words: "t('tower.key_held', { count: whole(k.heldAll) })", where: 'A key slot (direction A): off for a key not held, which its own count says on it ("Held: 0"), dimmed' },
  ],
  'src/shell/windows/hallmark-pane.js': [
    { cond: '!!why || sc.pending || !!sc.hallmark', words: "text(li.querySelector('.hw-hallmark-need'), why ||", where: 'Hallmark: the line beside it says the first thing missing (the Crafting level, the day\'s limit, the gem and where to get one, the gold short); while the confirm is open it asks in the window' },
  ],
  'src/shell/windows/havora/works.js': [
    { cond: 'off', words: "t('town.daily_limit_reached_resets_at_midnight'", where: 'Give: off while a gift is in flight, before the first read, and when today\'s allowance is spent; the line under them says so in the designer\'s words' },
    { cond: 'short > 0', words: "t('town.need_more', { short: gold(short) })", where: 'a gift over the envelope\'s purse: data-off-why says how much more on a press, and the line under the buttons says what the purse holds' },
    { cond: 'poor', words: "t('town.not_enough_gold')", where: 'a purse under the smallest gift: the last button is hidden, Give is off, and the line under the buttons says why' },
  ],
  'src/shell/windows/market/browse.js': [
    { cond: '!plan.qty', words: "t('market.need_more', { left: goldWords(-left) })", where: 'Buy: the line under it says what the purse is short of, and data-off-why says it on a press; with nothing to buy the page says none are for sale' },
    { cond: 'v.off || !!g', words: "mw('market.no_answer_safe_to_press_again')", where: 'while a lost answer is out, only Try Again and Cancel stay on; the window\'s line says why' },
  ],
  /* Trade between players (1092-market-reserved.sql): the Weighhouse's Trade tab */
  'src/shell/windows/market/offers.js': [
    { cond: 'v.off || !!short', words: "t('shop.offer_in_row_short'", where: 'Take: off while the window is off (its state line says why: closed, below the Level, a press in flight) or when the purse cannot pay the offer, which the offer\'s own line says ("Need 17,000 gp") and data-off-why says on a press' },
    { cond: 'v.off || !!g', words: "mw('shop.offer_lost')", where: 'the offer form: while a lost answer is out the fields hold the request that was sent, and the window\'s line says to press again' },
    { cond: '!!why || !!short', words: "text(pane.querySelector('.hw-mk-of-why'), why || short || f.msg);", where: 'Offer: its own line says the reason (pick an item, how many, under the floor, over the most, a name, short of the fee)' },
  ],
  'src/shell/windows/market/sell.js': [
    { cond: 'sug === null', words: "!s ? '…'", where: 'Suggested: off only until the server has said the item\'s floor and ceiling; the facts read … until then' },
    { cond: '!s || !!stops', words: "text(foot.querySelector('.hw-mk-why'), stops || f.msg);", where: 'List: its own line says the reason (locked, how many, under the shop, over the most, short of the fee)' },
    { cond: 'v.off || !!g', words: "mw('market.no_answer_safe_to_press_again')", where: 'while a lost answer is out, only Try Again and Cancel stay on; the window\'s line says why' },
  ],
  /* Single pieces on the Weighhouse (1271-market-pieces.sql, lane/market-pieces-client): Sell's Rares and Browse's Rares */
  'src/shell/windows/market/sell-pieces.js': [
    { cond: 'v.off || !!g', words: "mw('shop.offer_lost')", where: 'a Rare\'s price and chips: while a lost answer is out they hold the price that was sent, and the window\'s line says to press again' },
    { cond: 'v.off || (!g && !shut && (!!s.why || !ask))', words: "text(foot.querySelector('.hw-mk-why'), s.why || f.msg);", where: 'List a Rare: its own line says the reason (set a price, under the store\'s price, over the highest price the server said, short of the fee), and data-off-why says it on a press' },
  ],
  /* Wanted orders (market release 1, lane/market-wanted-client): Browse's Post a Wanted and the piece Wanted under Rares */
  'src/shell/windows/market/wanted.js': [
    { cond: 'v.off || !!g', words: "text(foot.querySelector('.hw-mk-why'), why);", where: 'a Wanted\'s fields: off while the window is off (its state line says why) or while a lost answer is out, when they hold what was sent and the press reads Try Again' },
    { cond: 'v.off || !!why', words: "text(form.querySelector('.hw-mk-why'), why);", where: 'Post a Wanted: its own line says the reason (how many, the price under the floor or over the most, short of the gold held, the Wanted limit)' },
  ],
  'src/shell/windows/market/rares.js': [
    { cond: 'v.off || w.off', words: 'text(buy, w.label);', where: 'a Rare\'s Buy: the press itself reads what the purse is short of ("Need 24,800 gold more", buyWords), and data-off-why says it on a press' },
  ],
  /* The Weighhouse under ?ui=iron: the reason stands as a row over the total, and data-off-why says it on a press */
  /* the early game's windows under ?ui=iron */
  'src/shell/windows/recruit.js': [
    { cond: 'sc.pending || !o.ready', words: "'early.rc_wait', { count", where: 'a hero\'s weapons and name: the line above the heroes says at which Level they can be recruited (Recruiting… on the press while one is out)' },
    { cond: 'sc.pending || !o || !o.ready', words: "'early.rc_wait', { count", where: 'Recruit: the same line; hidden with no offer' },
  ],
  'src/shell/windows/cache.js': [
    { cond: "v.step === 'open'", words: "t('early.cb_choose', {", where: 'the party\'s caches while one is open: the line under its name says Choose 1 of 3 rewards' },
    { cond: 'sc.pending || !!dead', words: "attr(b, 'data-off-why', dead || null)", where: 'Open and Open All: the foot says why (Need 140 More gp), and data-off-why says it on the press' },
  ],
  'src/shell/windows/death-iron.js': [
    { cond: 'sc.pending || missing === false || !!short', words: "text(q('.dc-say'), sc.msg || (missing && why ? why : ''))", where: 'Bless: reads Blessed once the hero is, and the line under it says the gold missing' },
  ],
  'src/shell/windows/market/iron-parts.js': [
    { cond: '!!o.off', words: "attr(b, 'data-off-why', (o.off && o.why) || null);", where: 'the sheet\'s presses: the terms over them hold the reason as a row (Untradeable, Minimum Price, Gold After), and data-off-why says it on a press' },
    { cond: '!!off', words: "t('market.mi_no_sellers')", where: 'How Many and Send To: off with nobody selling, which the open listings say, or while a lost answer is out, which the terms say' },
  ],
  'src/shell/windows/market/iron-browse.js': [
    { cond: "holding || (mode === 'want' && !others)", words: 'patchMarket(sheet, v, id, page, null);', where: 'the Buy face with nobody selling: the open listings beside it say No Sellers' },
    { cond: 'holding || !s || !s.listable', words: "terms.push([t('market.mi_untradeable'), null, 'warn'])", where: 'the Wanted face on an item players cannot trade: the terms say Untradeable' },
  ],
  'src/shell/windows/market/iron-offers.js': [
    { cond: 'off || !have', words: "t(stored.length ? 'market.mi_no_goods_pick' : 'market.mi_storage_empty')", where: 'All, with no item picked: the terms say so, or that Storage is empty' },
  ],
  'src/shell/windows/market/iron-rares.js': [
    { cond: 'p.traits.length >= WANT_TRAITS', words: "whole(p.traits.length) + '/' + WANT_TRAITS", where: 'a Trait past the most a Wanted may name: the count beside the label reads full' },
  ],
  'src/shell/windows/inventory/menu.js': [
    { cond: 'on && !sc.pending', words: "'<small class=\"hw-mi-why\" data-why=\"'", where: 'every item-menu entry that is off: its own line under it (Cook all, Equip, Sell, Lock, Put on the bar, Link in chat)' },
  ],
  'src/shell/windows/inventory/item-presses.js': [
    { cond: 'busy || no', words: "'<small class=\"hw-mi-why\" data-why=\"'", where: 'the menu of a Rare or a worn piece: an entry that is off has its reason under it (Requires Level 30)' },
  ],
  'src/shell/windows/inventory/iron-menu.js': [
    { cond: 'on && !why && !sc.pending', words: "'<small class=\"hw-mi-why\" data-why=\"'", where: 'the new item menu: an entry that is off has its reason under it, or is it ("Market Closed")' },
    { cond: 'rules && !no && !sc.pending', words: 'held.concat(rules ?', where: 'the Loot Rule\'s choices: why one is off, and the rules still loading, stand under the group' },
  ],
  'src/shell/windows/inventory/grid.js': [
    { cond: 'sc.pending || !!depWhy', words: "selectionWords(selIds, st.items, st.shop ? st.shop.bids : null, rares), depWhy]", where: 'Deposit: out hunting the selection line beside it says Storage is in town (storage-model.js storeOffWhy)' },
    { cond: '!prim || !!wearWhy', words: 'wearWhy || buryWhy', where: 'the picked stack\'s line (.hw-pick-why): Equip\'s and Cook all\'s reason' },
    { cond: '!st.shop', words: "t('satchel.loading_shop_prices')", where: 'Sell Selected / Sell All: off only before the shop section loads; the tools row value line says so' },
    { cond: 'sc.pending || !!dWhy', words: "whyLine(root.querySelector('.hw-dispatch-why'), onBag && !gone ? (unplanned ? tw('shop.dispatch_none_set') : dWhy) : '', false);", where: 'Apply Loot Rules: its own line in the foot (out hunting, reading the bag, no plan set); gone with no plan set, and under ?ui=iron gone in a hunt and always there in town (P2-15)' },
    { cond: '!!why', words: "text(li.querySelector('.hw-loot-why'), [withNeed(st.cs, l.item), offWhy]", where: 'the This Hunt row: a plan the server refuses for the item (starting kit, no shop price) is said on the row\'s why line (.hw-loot-why)' },
    { cond: 'sc.confirm.empty', words: 'hw-confirm-note', where: 'the confirmation lists what is kept' },
    { cond: '!st.rules', words: "tw('satchel.loading_loot_plans')", where: 'the This Hunt tab: the plan select is off before bag_rules loads and the tab note says so' },
    { cond: '!cur', words: "cls(pick, 'is-on', !!cur)", where: 'More sits on the picked line, which shows only with a stack picked' },
  ],
  'src/shell/windows/inventory/key-ring.js': [
    { cond: '!!why', words: "ring.keys.length ? why : t('bag.ring_empty')", where: 'Deposit a key: the line under the keys says Storage is in town while the hero hunts' },
    { cond: 'purseShort(st.cs, ring.offer.gold)', words: "payWord(st.sc, 'ring', ring.offer.gold,", where: 'Unlock the Key Ring with a purse the server says is short: the press itself reads "Need 25,000 gp" (QA pass 16; intent-words.js payWord)' },
  ],
  'src/shell/windows/inventory/doll.js': [
    /* in a hunt nothing comes off alone (Tyler 2026-12-06, gear-gate.js huntWearWhy) */
    { cond: '!worn || !!offWhy', words: 'said ? sc.msg : offWhy', where: 'the slot line says why: in a hunt gear comes off in town' },
    { cond: '!!off', words: "text(li.querySelector('.hw-fit-need'), short ? need.text : rule)", where: 'the fit row\'s need line ("Needs Level 30 — you\'re 28"), or in a hunt its rule ("Only another sword while hunting"); a copy of the worn piece: its change line reads "Same as worn" (fitDeltaHtml, fitOffWhy; C1-F18)' },
    { cond: 'sc.pending || off || short', words: 'pieceFitLines(p, need, { locked: off, lockWhy: rule })', where: 'a Trait piece\'s fit row: its need line (pieceFitLines) says the Level or the hunt\'s rule for it (huntWearWhy); where it was found is its own plain line (blind newcomer audit v0.3.10)' },
    /* a Trait piece's Sell (1072-piece-verbs.sql): off when the store prices none or the account's sales today are spent */
    { cond: 'sc.pending || !!storeWhy', words: "(storeWhy ? ' · ' + storeWhy : '')", where: 'a Trait piece\'s Deposit (1627-rare-storage-town.sql): off in a hunt, which the button says' },
    /* a locked Rare (2950-rare-lock.sql): the row's own Unlock says "Item locked" beside every press the lock holds off */
    ...['sc.pending || !!held || !!why', 'sc.pending || !!shut || !!held', 'sc.pending || !!held'].map((cond) => (
      { cond, words: "held ? held + ' · ' + t('controls.unlock')", where: 'a locked Rare\'s presses: its Unlock, in the same row, reads "Item locked · Unlock", and data-off-why says it on a press' })),
    { cond: 'sc.pending || !!held || !!why', words: 'text(sellB, why ? why', where: 'a Trait piece\'s Sell: the button reads why it is off (the store does not buy it, no more sales today)' },
    /* Equip on the hero a Rare suits (piece-suits.js): off while that hero is out hunting */
    { cond: 'sc.pending || !!sw.off', words: 'text(onB, sw.off || (sure', where: 'a Trait piece\'s Equip on another hero: the press itself reads "Wenna is hunting" while she is out' },
    /* a Rare's List on market (lane/market-pieces-client): off while the server's last market answer says trading is off */
    { cond: 'sc.pending || !!shut || !!held', words: "text(mkB, shut || tw('controls.list_on_market'))", where: 'a Rare\'s List on Market: the press itself reads "Trading opens with the Market" while trading is off, and data-off-why says it on a press' },
  ],
  /* lane/imbue-live: an imbuement row's Imbue (hr_imbue_apply): off mid-hunt, on a bare slot, under its band (the server's `wearable`) or short of
     the fee, and the need line under its name says which */
  /* a Rare's Give (1267-piece-give.sql, inventory/piece-give.js): off while an answer is out, or once the day's gives are spent */
  'src/shell/windows/inventory/piece-give.js': [
    { cond: 'sc.pending || !!w.off', words: 'text(b, w.text);', where: 'a Rare\'s Give: the press itself reads why ("Daily gift limit reached", giveWords), and data-off-why says it on a press' },
  ],
  /* lane/trait-reroll: the reroll's paid press and its Take / Keep say why on the panel's one line; a guide's Hire on its own row */
  'src/shell/windows/inventory/reroll.js': [
    { cond: 'sc.pending || !!why', words: "off || saysOf(c.q, own))", where: 'the panel\'s line says the hunt\'s lock and the piece\'s own refusal; a Trait\'s own reason (its price, no other Trait) is data-off-why on its press' },
    { cond: 'sc.pending || !!off', words: "off || saysOf(c.q, own))", where: 'the panel\'s line ("Not enough gold", the piece\'s own refusal, the day\'s cap), and data-off-why says it on a press' },
  ],
  /* lane/carry-rank: the Carry over page's one press; the line over it speaks for every rule */
  /* lane/hunt-drops-3: a cache's Open; the panel's line says the ask, the purse, the day, the open offer or the server's own refusal */
  'src/shell/windows/inventory/cache.js': [
    { cond: 'sc.pending || !!off || !!offer', words: 'off || says)', where: 'the panel\'s line: cacheOffWhy (asking, the purse, the day, a cache not listed, the server\'s refusal), or the open offer\'s pick line while Open is hidden; data-off-why says it on a press' },
  ],
  'src/shell/windows/inventory/carry.js': [
    { cond: "sc.pending || !!off || (!done && !row)", words: 'esc(said || off)', where: 'the foot\'s line over the press: the hunt\'s lock, what is short, the server\'s own refusal, or that no piece fits; data-off-why says it on a press' },
  ],
  'src/shell/windows/inventory/upgrade.js': [
    { cond: 'sc.pending || !!off || (!done && !row)', words: 'text(why, done ? off : said || off)', where: 'the foot\'s line over the press: the hunt\'s lock, what is short, the server\'s own refusal; with no weapon that fits, the page says so and the foot is hidden; data-off-why says it on a press' },
  ],
  'src/shell/windows/party-guide.js': [
    { cond: 'sc.pending || !!x.off', words: "q.state === 'out' ? '' : x.off)", where: 'the guide\'s row: its need line; while the guide is out the press is hidden' },
  ],
  'src/shell/windows/inventory/imbue-line.js': [
    { cond: 'sc.pending || !!r.why', words: "text(li.querySelector('.hw-fit-need'), r.why)", where: 'an imbuement row\'s need line ("Leave the hunt to imbue", "Equip an item in this slot first", "Requires Level 60", "Not enough gold"), and data-off-why says it on a press' },
  ],
  'src/shell/windows/shop.js': [
    /* 1089-shop-seed-gate.sql: an offer the server holds shut (a seed's planting gates, the section's `needs`) */
    { cond: '!!need', words: "need: need ? ', ' + need : ''", where: 'the offer row: "Requires Farming 11 and plot tier 2", the server\'s needs, and data-off-why says it on a press' },
    { cond: 'short > 0', words: "t('town.need_more_2', { short: gold(short) })", where: 'the offer row: "You need 40 gp more."' },
    /* a bag stack's Sell (sellFacts): the press itself reads why it is off */
    { cond: 'sc.pending || press.off', words: 'text(b, press.words);', where: 'the button reads the why, one of the next two' },
    { cond: 'press.off', words: "if (locked) return { words: t('town.locked_2'), off: true", where: 'the button reads Locked and the row says locked' },
    { cond: 'press.off', words: 'if (!take) return { words: day, off: true', where: 'the store\'s day for town goods has not one unit left (1288-store-day-budget.sql): the button reads what is left of it (storeWords), and data-off-why says it on a press' },
    { cond: '!plan.lines.length', words: "t('shop.sell_junk')", where: 'the label carries the total only when there is junk' },
    /* a Rare's Sell in the Shop (lane/drop-notice-phone, hr_piece_sell): off when the store pays nothing for it or today's piece sales are spent */
    { cond: 'sc.pending || (!!s.why && !s.piece.locked)', words: "s.why || t('shop.piece_sell_for'", where: 'a Rare\'s Sell: the button itself reads why (the store does not buy it, today\'s piece sales are spent), and data-off-why says it on a press' },
  ],
  'src/shell/windows/kind-row.js': [
    /* the phone picker's held-only kind (Junk, v0.3.36): an option the bag holds none of is hidden as well as off, so nothing shows off */
    { cond: 'off(o.value)', words: "prop(o, 'hidden', off(o.value));", where: 'kind picker: a held-only kind with none held is hidden, never shown off' },
  ],
  'src/shell/windows/storage.js': [
    { cond: 'sc.pending || !!gWhy', words: "text(root.querySelector('.hw-store-grow-why'), grow && grow.next ? gWhy : '');", where: 'Expand bag in Storage: the line under it says the gold is being read, or how much more gold (expandBlock); before the bag size is read, and at the largest, the press is not drawn' },
    { cond: 'sc.pending || !!dWhy', words: "text(root.querySelector('.hw-store-do .hw-why'), away || unplanned ? '' : dWhy);", where: 'Dispatch loot in Storage: its own line (the store note says a hunt; with no plan set the press is not drawn)' },
    { cond: 'sc.pending || off', words: "text(root.querySelector('.hw-store-note'), away ||", where: 'Deposit all materials (audit 2026-11-18 A8): off only while a hunt runs or Storage loads, which the store note says; with no material in the bag it is not drawn' },
  ],
  'src/shell/windows/services.js': [
    /* a bought hunting block (1058-hunting-blocks.sql): the quote line's words live in the text home (shop.block_full, block_used, block_quote_short) */
    { cond: '!canStam', words: "q.why === 'stamina_full' ? t('shop.block_full') : t('shop.block_used', { max: whole(q.perDay), left: dayLeft(serverNowOf(cs)) })", where: 'the stamina quote line: a full day banked, all of today\'s blocks bought, or how much more gold (shop.block_quote_short), else no price yet' },
    { cond: '!canStam', words: "t(purse !== null && purse < q.price ? 'shop.block_quote_short' : 'shop.block_quote'", where: 'the stamina quote line: how much more gold the next block needs' },
    { cond: 'r.held || !next', words: "t('town.need_more_2', { short: gold(short) })", where: 'each blessing row: Owned, Needs I, or how much more gold' },
    { cond: '!shown || sc.pending || allShort', words: "!missing ? t('shop.bless_all_on', { count: b.tiers.length }) : !shown ? '' : sc.pending ? t('shop.bless_all_busy') : allShort ? t('shop.bless_all_short')", where: 'Bless all: the line under it says all are on, a purchase is under way, or the gold is short for the next one; with one missing it is hidden and that row\'s own button says why' },
  ],
  /* lane/temper-pane: a slot's Temper or Re-seat (hr_temper_rank, hr_temper_seat): off mid-hunt, on a kit nobody makes yet, short of the band's
     salts (the why line under the row) or short of the quoted gold (the button reads "Need N gp") */
  'src/shell/windows/temper-pane.js': [
    { cond: 'sc.pending || !!r.why || short', words: "text(li.querySelector('.hw-temper-why'), r.why);", where: 'a Temper row\'s why line ("Leave the hunt to temper", "No Tempering Salts for this metal yet", "Need 1 more Fine Tempering Salts"), and data-off-why says it on a press' },
    { cond: 'sc.pending || !!r.why || short', words: 'short ? needGoldWords(r.fee)', where: 'a Temper row\'s button short of the quoted gold reads "Need 3,929 gp"' },
  ],
  'src/shell/widgets/work-time-buy.js': [
    /* the plus beside Work Time in town: its panel says the same line as the Work window */
    { cond: 's.reading || s.pending || !canBuy(q, purse)', words: "text(box.querySelector('.hb-buy-day'), s.reading ? '' : workQuoteWords(q, purse, now));", where: 'the line over Buy: how much more gold the block needs, the day too short, or all of today\'s blocks bought; "Loading" while the hero is read' },
  ],
  'src/shell/windows/time-rule-pane.js': [
    /* a bought block of town work (1071-work-blocks.sql): the quote line's words are work-time-buy.js workQuoteWords (work.block_day_ending, block_used, block_quote_short) */
    { cond: '!can || !!sc.wblockConfirm', words: 'text(quote, workQuoteWords(q, purse, serverNowOf(cs)));', where: 'the work block quote line: not enough of today left, all of today\'s blocks bought, or how much more gold (work.block_quote_short); off while its own confirmation is open' },
  ],
  'src/shell/windows/work-bench.js': [
    /* 1693-tool-fittings.sql: an option of the fitting's picker, off while the company has none of that kind */
    { cond: 'f.leftMs < 1 && f.stock < 1', words: "t('work.fit_out'", where: 'a tool fitting in the picker: the line under it says none is in Storage, and the Jobs list has the recipe that makes it' },
    { cond: '!!sc.pending || !!sc.benchAsk', words: "sc.benchAsk || ''", where: 'the workstation\'s Buy while its question is open: the question under it (or, on a sheet, over it)' },
    { cond: 'short || !!lack || !!sc.pending', words: 'short ? feeShort(cs, next.price)', where: 'the question\'s Buy: the line beside the tier (its price and how much more gold, or Missing Materials) and the table over it, a row a good with what is missing' },
  ],
  'src/shell/windows/work-jobs.js': [
    /* a kit-trade job (1073-k1-job-slice.sql): the row's quote line is the server's refusal in words; the job line above names a running job */
    /* a job row's Start (startable): one reason a line, each with the words that say it, so none can be dropped behind another.
       `off` is !startable(s, v); `!quoting` only turns a Start ON (a typed count being quoted keeps its press, QA pass 16 B), never off */
    { cond: '(off && !quoting) || sc.pending', words: '!q.ok ? shutWords(cs, r)', where: 'the quote is a refusal: the row\'s quote line says the trade Level, the ground to hunt, the day used, the fee' },
    { cond: '(off && !quoting) || sc.pending', words: 'const short = v.job || (q && q.part) ? null : shortOf(r, v.held)', where: 'the materials: the row names the one it lacks, how many are held and where it comes from (while a job runs the line above the rows says why)' },
    { cond: '(off && !quoting) || sc.pending', words: 'poorOf(q, v.purse) ? feeShort(cs, startGold(q))', where: 'the purse is under the price on screen: the row says the price and how much more it takes' },
    { cond: '(off && !quoting) || sc.pending', words: "text(pane.querySelector('.hw-jobs-why'), v.why ||", where: 'the hero hunts, trains or fuels the Hearth: the line over the rows says which to stop' },
    { cond: '(off && !quoting) || sc.pending', words: 'offWords(list.why)', where: 'the list\'s last read was refused or lost: the line over the rows says so and that it is asked again' },
    { cond: '(off && !quoting) || sc.pending', words: "v.job ? t('work.jobs_one') : v.hold", where: 'a job runs: the card says so on its line under Start, and the line above the rows names it, with its Stop' },
    { cond: '!done || sc.pending', words: "t('work.job_now'", where: 'the job line\'s Collect: off until the server\'s end, and the line says the time left' },
    { cond: '!job || done || sc.pending', words: "t('work.job_due'", where: 'the job line\'s Stop: off once the job is done, and the line says done (Collect lands it)' },
  ],
  'src/shell/widgets/stamina-buy.js': [
    { cond: '!!why', words: ".hb-buy-why'), why", where: 'the bar\'s refill panel line' },
  ],
  'src/shell/widgets/upgrade-line.js': [
    { cond: '!pick) || !show', words: "'.hw-upgrade-q'), show ? upgradeWords(plan)", where: 'the upgrade line\'s own words: with only choices left they say which' },
  ],
  'src/shell/windows/hunts.js': [
    { cond: 'follower', words: "t('hunts.lead_follower')", where: 'the page lead for a party member' },
    { cond: '!!now', words: 'carriedWords(carried)', where: 'a running hunt: the page says what it carries; the top bar has Leave' },
  ],
  'src/shell/stop-jobs.js': [
    { cond: '!!v.pending', words: "t('training.busy_stop')", where: 'Stop Training and Stop Job: off only while a press is out, and the foot\'s status line says so; the reason stands beside each' },
  ],
  'src/shell/windows/hunt-compare.js': [
    { cond: ".hw-hunt-enter').disabled", words: "root.querySelector('.hw-hd-foot .hw-hunt-enter').disabled", where: 'the comparison\'s switch follows the foot\'s own press, and the foot\'s line under it (hunts.js .hw-enter-why) stays in view and says why' },
  ],
  'src/shell/windows/hunt-map.js': [
    { cond: 's === ZOOM', words: "t('hunts.map_zoom_in')", where: 'Zoom In at the closest zoom: the map shows it, and Zoom Out beside it is on' },
    { cond: 's === 1', words: "t('hunts.map_zoom_out')", where: 'Zoom Out with the whole map in view: the map shows it, and Zoom In beside it is on' },
  ],
  'src/shell/windows/hunt-after-pane.js': [
    { cond: '!!v.now', words: "t('away.after_hunting')", where: 'When the hunt ends: while a hunt runs the control is off, and the line under it says that hunt\'s own plan and that it can be changed once the hunt is over' },
  ],
  'src/shell/windows/hunt-detail.js': [
    { cond: 'v.partyBlock.full', words: 'v.partyBlock.why', where: 'the party block says the party\'s size' },
  ],
  'src/shell/windows/hunt-summary.js': [
    { cond: 'huntOpen || !again', words: "t('hunting.hunt_again_off_a_hunt_is_already')", where: 'the summary\'s line under its buttons' },
  ],
  /* THE HUNT PREP BUILDER (lane/b-hunt-prep-builder, 2026-11-11): the setups column and the builder's copy of one setup. */
  'src/shell/windows/hunt-prep/setups.js': [
    { cond: 'hunting && !swap.ok', words: "(swap && swap.why ? '. ' + swap.why : '')", where: 'Use in a hunt (Tyler 2026-11-17, bar only): a setup of another weapon type says "Requires ... Use it in town." on its own line; the setup in use reads In use' },
    { cond: 'noNew', words: "setupFullWords(count)", where: 'New and its Save: the window line (full: delete one, nothing is for sale), the town-only note (hunting), the none line (no presets)' },
    { cond: 'sc.pending || hunting || !pickedRow', words: "t('prep.town_only')", where: 'Use equipped: the town-only note; with no setup picked there is nothing to replace (the none line)' },
  ],
  'src/shell/windows/hunt-prep/builder.js': [
    { cond: 'off || !d || d.stance === null', words: "t('prep.reading_setup')", where: 'stance: off until the copy of the setup is read (the read line says so, or the refusal); the server never sent a value' },
    { cond: 'off || !d || d.targetMode === null', words: "t('prep.reading_setup')", where: 'target: the same' },
    { cond: 'off || !d || d.chase === null', words: "t('prep.reading_setup')", where: 'chase: the same' },
    { cond: 'off || !d || d.distance === null', words: "t('prep.reading_setup')", where: 'distance: the same, and at the ends of HERO_DISTANCE' },
    { cond: 'off || !d || d.goldFloor === null', words: "t('prep.reading_setup')", where: 'the gold to keep: the same' },
    { cond: 'off || !sc.draft', words: "t('prep.reading_setup')", where: 'Sort and Clear: off until the copy is read' },
    { cond: 'off || bp.off', words: "t('prep.basic_none')", where: 'Basic setup: its own words say the weapon type is unknown; with no copy yet the read line says the setup is being read (and data-off-why on a press)' },
    { cond: 'off || !sc.draft || sc.stale', words: "t('prep.changed')", where: 'Save: the state line says the setup changed on the bar, load it again' },
    { cond: 'off || !sc.draft || sc.stale || hunting', words: "t('prep.changed')", where: 'Save and use: the same, and the town-only note while hunting (setups.js)' },
  ],
  /* LOADOUTS (?ui=iron, 2026-12-23): the same builder's rules, in one row under the bar */
  'src/shell/windows/hunt-prep/loadouts.js': [
    { cond: 'off || blank(d && d.stance)', words: "s.reading ? [t('annex.ld_loading')]", where: 'stance: off until the copy of the loadout is read (the foot says Loading, or the refusal)' },
    { cond: 'off || blank(d && d.chase)', words: "s.reading ? [t('annex.ld_loading')]", where: 'chase: the same' },
    { cond: 'off || blank(d && d.distance) || to < HERO_DISTANCE.min || to > maxDistance(sc.role)', words: "s.reading ? [t('annex.ld_loading')]", where: 'distance: the same, and at the ends of HERO_DISTANCE, which the count between the two steps shows' },
    { cond: 'off || blank(d && d.goldFloor)', words: "s.reading ? [t('annex.ld_loading')]", where: 'the gold reserve: the same' },
  ],
  'src/shell/windows/character/titles.js': [
    { cond: 'w.off', words: "t('sheet.need_more_2', { short: gold(short) })", where: 'the row\'s own line says how much more gold; a row short of its kills has no button, its line says the count' },
  ],
  'src/shell/windows/chat-crier.js': [
    { cond: '!q || q.price === null', words: "q && q.price === null ? CRIER.done", where: 'Cry it and Again: past the day\'s last line the button itself reads the Crier\'s day is done; before the first quote the line under them reads Asking the Crier…' },
    { cond: 'muted', words: "muted ? refusalWords('muted', 'crier')", where: 'Cry it and Again while the server\'s quote says a mute stands (2027-03-16-crier-muted.sql): the line under them says the Game Master muted you' },
    { cond: 'purseShort(ctx.character, q.price)', words: "cryWords(q ? q.price : null), ctx.character)", where: 'Cry it and Again with a purse the server says is short of the price: Cry it reads "Need 1,000 gp" (QA pass 16; intent-words.js payWord)' },
  ],
  'src/shell/windows/havora/index.js': [
    { cond: 'pPrice === null', words: "s && pPrice === null ? t('town.no_more_powders_today')", where: 'the powder button says it; until the first read answers it has no price, and the window\'s line says any refusal' },
    { cond: 'rPrice === null', words: "s && rPrice === null ? t('town.no_more_rounds_today')", where: 'the round button says it; until the first read answers it has no price, and the window\'s line says any refusal' },
    { cond: '!!pWhy', words: "text(root.querySelector('.hv-why[data-of=\"hearth\"]'), pWhy)", where: 'a powder for a hero out hunting, or one the purse can\'t pay: the line over the button says where the Hearth is or how much more, and data-off-why on a press' },
    { cond: '!!rWhy', words: "text(root.querySelector('.hv-why[data-of=\"round\"]'), rWhy)", where: 'a round for a hero out hunting, or one the purse can\'t pay: the line over the button says where the Tavern is or how much more, and data-off-why on a press' },
  ],
  'src/shell/windows/characters.js': [
    { cond: "x.slot === ctx.character.slot || !ctx.goTo", words: "t('heroes.on_screen')", where: 'the button reads Viewing' },
    { cond: '!can', words: "t('heroes.rename_short', { gold: gold(purse) })", where: 'the rename quote: price, why not available, or the gold you have' },
    { cond: 'can.entry.off', words: 'text(inv, can ? can.entry.label', where: 'the phone\'s Invite: an off entry reads its reason as its label ("Party Full")' },
  ],
  'src/shell/windows/havora-iron.js': [
    { cond: 'shut', words: "fact('estate.status', t('estate.limit_reached'))", where: 'Donate\'s field and Max: the row over them reads Daily Limit Reached, or Available Gold shows a purse under the least gift' },
    { cond: "ws.pending || n + Number(b.getAttribute('data-amount')) > room", words: "fact('estate.daily_left'", where: 'a step past what is left: Remaining Daily Limit and Available Gold stand over it' },
    { cond: 'ws.pending || !n || poor || over || small', words: "t(poor ? 'estate.gold_needed' : over ? 'estate.most' : small ? 'estate.least' : 'estate.donate_after')", where: 'Donate: the row over it reads Gold Needed, Maximum Donation or Minimum Donation in the loss color; with nothing typed the field is empty' },
  ],
  'src/shell/windows/depth-limit.js': [
    { cond: '!!o.follower || want === null', words: "prop(box.querySelector('.hw-limit-set'), 'hidden', !!o.follower);", where: 'the number: a follower sees no number box, the leader\'s limit is named under the plates; with no limit from the server yet it is empty, and the note reads Loading Depth Limit' },
    { cond: "o.follower || o.pending || (Number(b.getAttribute('data-by')) < 0 ? want <= DEPTH_LIMIT.min : want >= DEPTH_LIMIT.max)", words: "if (box.ownerDocument.activeElement !== typed || typed.disabled) prop(typed, 'value', want === null ? '' : String(want));", where: 'a step past either end: the number between the two presses is the end; a follower sees no presses, and the leader\'s limit is named under the plates' },
  ],
  /* the Work Queue (3621-work-queue.sql): Add to Queue off while the queue is full, the order still short of an amount, or a press on its way; the x while one is */
  'src/shell/windows/work-iron/queue.js': [
    { cond: 'full || !(amount > 0) || !!st.sc.pending', words: "full ? t('bench.queue_full'", where: 'Add to Queue: a full queue says so under the mouse and as 3/3 in the line below; with no amount the board itself says what the order lacks' },
  ],
  'src/shell/windows/work-iron/order.js': [
    { cond: 'locked || !!sc.pending', words: "const note = locked ? t('bench.train_locked', { level: whole(TRAINING_RULES.minLevel) })", where: 'Train After This Job: the line under the switch names the Level it needs' },
    { cond: "pv ? b.getAttribute('data-d') !== '1' && pv.amount <= ea.lot : !f.max || (b.getAttribute('data-d') === '1' ? f.amount >= f.max : f.amount <= f.lot)", words: "prop(num, 'value', f.max > 0 ? whole(f.amount) : pv ? whole(pv.amount) : '')", where: 'a step past the most or the least: the box reads that amount' },
    { cond: '!f.max && !pv', words: "t('bench.missing_n'", where: 'an amount with nothing to make it from: the ingredient on the board reads Owned and Missing, and Start says any other rule' },
    { cond: '!f.max && (!pv || isMax)', words: "t('bench.missing_n'", where: 'an amount with nothing to make it from: the ingredient on the board reads Owned and Missing, and Start says any other rule' },
    { cond: '!f.ok || f.asking || !!why || !!sc.pending || !(f.amount > 0)', words: "attr(start, 'data-off-why', why || null);", where: 'Start: a press on it says why (off-why.js): the job running, the trade Level, the gold short; missing ingredients are the rows over it' },
  ],
  'src/shell/windows/settings-iron/account.js': [
    { cond: "!wordTyped(typed(page, 'acc-word'))", words: "t('setwin.del_type', { word: ACCOUNT_DELETE_WORD })", where: 'Delete Account: the empty field over it asks for the word and the password' },
    { cond: "[...page.querySelectorAll('.si-field > input')].some", words: "field('acc-new'", where: 'Change Email and Change Password: the fields it waits for stand empty over it' },
    { cond: '!!v.busy || !ctx.account', words: "v.busy === 'others' ? t('setwin.others_busy')", where: 'Download Data and Sign Out Others only while a press is being answered: the press itself says so' },
  ],
  'src/shell/windows/settings-iron/control.js': [
    { cond: 'o.off', words: "esc(o.k ? t('setwin.row_' + o.k) : o.label)", where: 'Custom in the Combat Effects box: the state its own settings make, moved one by one below it' },
    { cond: '!!(off && off(r))', words: "if (r.type !== 'toggle') prop(c, 'disabled'", where: 'the four volumes while Sound Effects is off: that switch stands over them (../settings-iron.js)' },
  ],
  'src/shell/windows/settings-iron/privacy.js': [
    { cond: "v.busy === 'privacy' || waits", words: "waits ? t('clan.quiet_wait')", where: 'Show Online Status, Whispers From and Invitations From: "Connecting…" stands under them until the server has said how they stand; otherwise only while a pick is being answered' },
  ],
  'src/shell/windows/settings-discord.js': [
    { cond: "v.busy === 'discord'", words: "said.discord", where: 'the same two in the classic window: only while a press is being answered' },
  ],
  'src/shell/windows/settings-iron/discord.js': [
    { cond: "v.busy === 'discord'", words: "said.discord", where: 'Show in Discord and the linked account: only while a press is being answered' },
  ],
  'src/shell/windows/settings-iron/size.js': [
    { cond: '!sizeOffered(win, Number(o.value))', words: "[data-sid=\"screen.size\"]", where: "Interface Size's list: the row's help reads \"Sizes too large for the game window cannot be selected.\" (setwin.row_isize_h)" },
  ],
  'src/shell/windows/training-iron.js': [
    { cond: 'off || shut', words: "t('yard.not_unlocked'", where: 'the House Dummy without this skill says so on itself; a running session\'s skill and place are the ones training, under Current Training Session' },
  ],
  'src/shell/windows/training-iron/items.js': [
    { cond: 'p.sc.pending', words: "t('yard.use_items')", where: 'the item switch only while its own press is being answered' },
  ],
  'src/shell/windows/training-iron/parts.js': [
    { cond: 'o.off', words: "esc(cur[1]) + '</button>'", where: 'a pick only while a press is being answered; what is picked stands on it' },
  ],
  'src/shell/windows/tower-iron/parts.js': [
    { cond: 'sc.pending || !p.starts.length', words: "lines = on ? [] : p.holds.length ? p.holds.slice() : [p.block, ...p.seatsShort]", where: 'Start Floor with no start listed: the line over the foot says why Enter is off (tower.off_no_start)' },
    { cond: 'sc.pending || !!p.block', words: "lines = on ? [] : p.holds.length ? p.holds.slice() : [p.block, ...p.seatsShort]", where: 'Enter Tower and Enter Catacombs: the line over the foot says why, each hero under the entrance Level under it' },
  ],
  'src/shell/windows/storage-iron.js': [
    { cond: '!!why', words: "text(root.querySelector('.stg-name-why'), t(why || 'chests.rename_note'));", where: 'Rename Chest: the line under the field says what the name is short of' },
    { cond: 'sc.pending || (page && !ok)', words: "markup(root.querySelector('.stg-next'), at.mode === 'next' ? nextHtml(cs, store, bank, at.art) : '');", where: 'Expand Storage on the next chest\'s page: the rows over it show each thing short in the loss color, and Gold Needed' },
  ],
  'src/shell/windows/characters-iron.js': [
    { cond: 'sc.inviting || (!!can && !!can.entry.off)', words: "text(inv, can ? can.entry.label", where: 'Invite: an off entry reads its reason as its label ("Party Full")' },
  ],
  'src/shell/windows/character/iron-rename.js': [
    { cond: '!q.available || short', words: "text(box.querySelector('.ic-ask-why')", where: 'the line over the buttons says why (renamed today), and the Gold Needed row stands above for a purse under the price' },
  ],
  'src/shell/windows/character/outfit.js': [
    { cond: '!owned || !!noVersion || (o.worn || null) === d.outfit', words: "(noVersion ? ', ' + noVersion : o && !owned ? t('sheet.not_owned') : '')", where: 'the picked outfit\'s name under the preview says not owned, or that this weapon has no version of the look ("No Sword version"; a tile so is dimmed and says so on the pointer); Equip needs another outfit' },
    { cond: '!offer', words: "cls(save, 'is-on', offer)", where: 'with nothing to pay for the button isn\'t shown at all, and the line above the picker says what this outfit shows or why it has no colors' },
    { cond: 'short > 0', words: "text(root.querySelector('.hw-of-why'), short ? t('sheet.need_more', { short: gold(short) }) : '')", where: 'Save colors over the envelope\'s purse: the line under it says how much more, and data-off-why on a press' },
    { cond: '!c.owned', words: "text(b.querySelector('small'), c.need)", where: 'a faction add-on not owned (the designer 2026-11-18) carries its requirement on the button itself, "Requires First Flame standing: 100 h", the server\'s number' },
  ],
  /* the Christmas popup */
  'src/shell/windows/gift.js': [
    { cond: 'sc.pending || !!kept', words: "t('gift.unlocked'", where: 'a skin once one is kept: the foot says which is unlocked, and the others are gone' },
    { cond: 'sc.pending || worn || !picked', words: "t('gift.choose_one')", where: 'the press itself: Choose a Skin until one is picked, and Equipped once the hero wears it' },
  ],
  'src/shell/windows/wardrobe.js': [
    { cond: '!f.canEquip', words: "text(root.querySelector('.hw-wd-state')", where: 'the Wardrobe\'s Equip: the line under the look\'s name says why ("No Sword version", "Needs Premium"; the tile says it too), and data-off-why on a press' },
    { cond: '!f.keep.shown || f.keep.off', words: "(f.keep.why ? ' · ' + f.keep.why : '')", where: 'Keep shows only while the store is open; off, the Crowns line under it says how many more or that the day\'s buys are spent, and data-off-why on a press' },
  ],
  'src/shell/windows/house.js': [
    { cond: '!on', words: "t('house.cost_gold_short'", where: 'each step\'s cost lines mark what is short, with your counts' },
  ],
  'src/shell/windows/tally.js': [
    { cond: 'r.held || full || st.sc.pending || st.hunting', words: "t('tally.board_hunting')", where: 'the gold line under her board head says why every Take is off (hunting, three held, no weight yet), and data-off-why on the press' },
    { cond: 'order.indexOf(s) === 0', words: "t('tally.slot_first_why')", where: 'the first slot chip has nothing to go before; a press on it says so (data-off-why)' },
    { cond: '!tally', words: "t('tally.board_loading')", where: 'with no tally from the server the board says it is loading and every control stays off' },
    { cond: '!party || sc.pending', words: "t('tally.board_loading')", where: 'the auto-accept box waits for the server\'s tally_party section, read in the same envelope as her board (1177-tally-party.sql)' },
  ],
  /* (src/shell/windows/work.js's hearth line and its Stop left with the fuel runs, lane/cloud-retire-flame-skill 2026-12-05) */
  'src/shell/windows/party.js': [],
  'src/shell/windows/chat.js': [
    { cond: '!can', words: "placeholder", where: 'the field\'s placeholder says what the tab is for (a read-only tab has no send)' },
  ],
  'src/shell/windows/report.js': [
    { cond: "!box.value.trim() || !ctx.account", words: 'placeholder', where: 'the empty box asks for words' },
  ],
  /* Your account (1322-account-privacy.sql): the window opens only for a signed-in account, so !ctx.account never shows */
  'src/shell/windows/account.js': [
    { cond: '!wordTyped(word.value) || !pass.value', words: "go.disabled && !busy ? t('account.delete_need', { word: ACCOUNT_DELETE_WORD })", where: 'Delete my account: the line beside it says "Type DELETE and your password first" until both are in; while the press is out it reads Deleting…' },
    { cond: 'fetching || !ctx.account', words: "fetching ? t('account.data_busy')", where: 'Download my data: off only while the file is being made, when the press itself reads Preparing…' },
  ],
  /* Report a player (1326-player-reports.sql) */
  'src/shell/windows/report-player.js': [
    { cond: "!r || !f.reason", words: "t('moderation.pick_reason')", where: 'Send Report: the line beside it says Pick a reason until one is picked; with nobody named the window says how to pick one (Right-click a player)' },
    { cond: "f.state === 'sending' || f.state === 'sent'", words: "t('moderation.report_sent')", where: 'the reasons once sent: the line beside Send says Report sent (Sending… while the press is out)' },
  ],
  /* the Bug Reports page (2181-bug-digest.sql): what it runs on is said in the rows over its buttons */
  'src/shell/windows/game-master-bugs.js': [
    { cond: '!p.waiting', words: "text($('.gb-waiting'), p ? String(p.waiting)", where: 'Summarize Now: the rows over it read Daily Summary Off, or New Reports 0, and a run that is out reads "Summary in progress" under it' },
    { cond: "b === 'gb-switch' && !p", words: "t('gmbugs.reading')", where: 'Turn On before the first answer: the page reads "Loading…", or the refusal' },
    { cond: "x.state !== 'done'", words: "d.state === 'failed' ? whyNot(d.reason)", where: 'a summary that was not made: its own line in All Summaries says why' },
  ],
  'src/shell/windows/game-master-announce.js': [
    { cond: '!toGame', words: "attr($('.gn-own'), 'hidden', own && toGame ? null : '')", where: 'the ready message is the game\'s: with Game unticked its box right under reads empty, and only Discord\'s own field is left' },
    { cond: '!list.discord', words: "text($('.gn-no-hook')", where: 'Discord: the words beside its box read Not set up' },
  ],
  'src/shell/windows/game-master-find.js': [
    { cond: 'st.pending || !!on', words: "attr($('.gf-now'), 'hidden', on ? null : '')", where: 'Start Now while a round is on: Active Round stands beside it with its time left and End Early' },
  ],
  'src/shell/windows/game-master-scrolls.js': [
    { cond: '!may || st.pending', words: "STATES[d.state] ? t(STATES[d.state]) : ''", where: 'the tick of a death that can be given no scroll: its Scroll column says Given, Used or Own Account' },
    { cond: '!can.length || st.pending', words: "t('gmtools.ds_none')", where: 'Select All with nothing to pick: each row says its state, and an empty list says No deaths' },
    { cond: 'st.pending || !picked.length', words: "t(st.taking ? 'gmtools.ds_take_n' : 'gmtools.ds_give_n'", where: 'Give Scrolls with nothing ticked: the button itself reads Give 0 Scrolls, and the totals over it 0' },
  ],
  'src/shell/windows/game-master-items.js': [
    { cond: '!may || st.pending', words: "t('gmtools.it_h_' + l.how)", where: 'a row that was neither sold nor broken down is no choice: its Action column says what it was, and the side says which rows can be picked' },
    { cond: 'st.pending || !st.check', words: "text($('.gi-said'), st.said)", where: 'Return Item until the server says what it would do: a refused check is in the line under the button' },
  ],
  'src/shell/windows/game-master-reports.js': [
    { cond: "st.pending || r.own || r.status === 'closed'", words: "t('moderation.own')", where: 'Open hero and Close on a report: the line above them says the GM is part of it, or the report\'s note line reads Closed: with its note' },
  ],
  'src/shell/windows/friends-iron.js': [
    { cond: 'st.pending || !p', words: "t(p ? 'crew.show_online_h' : 'clan.quiet_wait')", where: 'Show Online Status: its title reads "Waiting for the server." until the server\'s presence section has come' },
  ],
  'src/shell/windows/friends.js': [
    { cond: '!e || !!e.off', words: 'e.label', where: 'an off entry reads its reason as its label' },
    /* lane/c-social (GR-72, MM-20); the reasons added on lane/a-ci-reds-social */
    { cond: '!st.link', words: "t(st.linkFailed ? 'clan.link_none' : 'clan.link_wait')", where: 'Copy link: until the server\'s code is in, the empty link field reads "Getting your link…", or "No link right now. Open this window again later." when the ask was refused' },
    { cond: 'st.pending || !p', words: "t('clan.quiet_wait')", where: 'Quiet presence: until the server\'s presence section has come, the line under the switch reads "Waiting for the server."' },
  ],
  'src/shell/windows/clan.js': [
    { cond: 'st.pending || full || (asks && !!c.request)', words: ": full ? t('clan.full')", where: 'Join on a full clan: the press reads "Clan full", beside its row\'s "30 of 30 members"; Request to Join reads "Requested" or "Request Declined"' },
    { cond: '!quoted', words: "t('clan.found_wait')", where: 'Found a clan before the server quotes the price: the press reads "Getting the price…"' },
    { cond: 'purseShort(ctx.character, r.price)', words: "t('clan.found_go', { gold: whole(r.price) }), ctx.character)", where: 'Found a clan with a purse the server says is short: the press itself reads "Need 100,000 gp" (QA pass 16; intent-words.js payWord)' },
  ],
  'src/shell/widgets/party-panel.js': [
    { cond: '!x.back', words: "x.back ? '' : refusalWords('party_full')", where: 'Rejoin Party beside a fallen hero while no seat is left: the line above it says the party is full' },
    { cond: 'pending || !!why', words: "attr(b, 'title', why || null)", where: 'Leave party and Disband while the party hunts: a press on either says "Not during a hunt" or "Party still hunting" beside it (off-why.js)' },
  ],
  'src/shell/widgets/party-hold.js': [],
  /* the Hunting HUD's party card (?ui=iron): the face is a press only on another of the player's own heroes; on the hero shown or another
     player's hero it is no press by design, and the card reads that member's name alone (no Show hero) */
  'src/shell/widgets/iron-party.js': [
    { cond: 'go === null', words: "attr(face, 'aria-label', go === null ? m.name : t('party.show_hero', { name: m.name }))", where: 'a party card\'s face on the hero shown or another player\'s hero: no press by design; the own-hero card is marked is-own and reads Show hero' },
  ],
  /* THE PARTY'S ONE RULE (1093-party-rule.sql): off on every seat but the leader's, and its label says who picks it */
  'src/shell/widgets/party-leave.js': [
    { cond: '!v.isLeader', words: "t(line.read, { name: v.leader })", where: 'Either party rule on a seat that does not lead: the label reads "When Stamina or Supplies Run Out (Set by Brenna)"' },
  ],
  'src/shell/widgets/hunt-topbar.js': [],
  'src/shell/context-menu.js': [
    { cond: 'e.off', words: "typeof off === 'string' && off ? off", where: 'an off entry reads its reason as its label ("Party Full")' },
  ],
  'src/shell/hud-settings.js': [
    { cond: 'row.removable', words: 'hs-hudset-show', where: 'a fixed widget\'s box (cannot be hidden by design; the row is labelled)' },
  ],
  /* src/app/slot-offer.js left the list with the slot offer (all four hero slots free, 1036-four-starter-slots.sql): it has no button now */
  /* Other lanes own these files right now (lane/a-v0246-followups); listed as they stand, see the report. */
  'src/shell/windows/farm-body.js': [
    { cond: '!r.why', words: 'r.why', where: 'the crop row\'s own why' },
    { cond: '!verb', words: 'verb', where: 'the plot says what it needs' },
    { cond: 'st.farming < up.farming || !afford', words: "t('farm.tier_row_needs'), t('farm.tier_needs', { level: up.farming })", where: 'the Soil rows name the Farming level the next tier requires, and the press its price (OPEN: does not say which is short)' },
  ],
  /* Tend the field (1017-tend-the-field.sql): off only when the server's bill has nothing to do, and the bill's first line says so */
  'src/shell/windows/farm-tend.js': [
    { cond: '!b.work', words: "if (!b.work && !out.length) out.push(['', t('farm.tend_none')]);", where: 'Tend Field: Pending Work above it reads "None", and every plot it leaves empty says why on its row' },
  ],
  'src/shell/windows/configure-action.js': [
    { cond: 'range[', words: "prop(num, 'value', String(c.value))", where: 'a step with nowhere to go: the number beside it is at its end' },
    { cond: 'off', words: "text(el.querySelector('.ca-need-t'), r.locked ? r.need || '' : '')", where: 'a locked row names what it needs under its name, whole in its title (rowNeed; UI audit 2026-11-18, phone-touch PH-1)' },
    { cond: 'MAX_CONDITIONS', words: 'MAX_CONDITIONS', where: 'the conditions list (OPEN: no words at the cap)' },
    { cond: 'd.action.id', words: 'd.action.id', where: 'Save needs an action picked' },
    { cond: 's.open', words: 's.open', where: 'move up/down at the ends' },
  ],
  /* the same window under ?ui=iron: a press whose [data-off] its markup wrote, and Save */
  'src/shell/windows/action-iron/page.js': [
    { cond: "hasAttribute('data-off')", words: 'priorityHtml(q.strip, s.open)', where: 'Use Earlier on the first slot of its line and Use Later on the last, the number beside them; a step at the end of its range, the number between the two (when.js)' },
    { cond: '!d.action.id', words: "'controls.cancel'", where: 'Save on a page of Loadouts: with no pick the head beside the list reads Empty Slot (facts.js); in its own window Save is never off' },
  ],
  'src/shell/widgets/settings-intent.js': [
    { cond: 'v === null', words: 'v === null', where: 'an option the server has not sent' },
  ],
  /* (alerts.js has no row: a line's press is off only while it is out; a restart with no session opens its hunt's summary, qa-mid-1211 c) */
  'src/shell/widgets/action-bar.js': [
    { cond: '!s', words: '!s', where: 'the rename box before the settings load' },
  ],
  /* the action bar of ?ui=iron: the same three controls as Configure Action's (a step, a move) and the bar's own wait for the settings */
  'src/shell/widgets/iron-bar.js': [
    { cond: '!set', words: "prop(p, 'hidden', !set)", where: 'a food, drink or ammunition slot before the settings load: the slot is empty and every settings control beside it is hidden' },
  ],
  'src/shell/widgets/iron-supplies.js': [
    { cond: '!WINDOW_KINDS.some((k) => plans[k].rules.some((r) => r.on)', words: "t('ironhud.empty_supply')", where: 'an empty Food or Drink list says nothing is set' },
    { cond: 'atLeast(now)', words: "'<b>' + now + '%</b>'", where: 'Lower at the lowest percent: the number beside it is at its end' },
    { cond: 'atMost(now)', words: "'<b>' + now + '%</b>'", where: 'Higher at the highest percent: the number beside it is at its end' },
    { cond: "press('up', r.slot, t('ironhud.earlier')", words: "'<li class=\"hi-rule'", where: 'Earlier on the first row and Later on the last: the list\'s own order' },
  ],
  'src/shell/widgets/first-target.js': [
    { cond: 'v === null', words: "t('bar.first_target_unknown')", where: 'the First target before the server sends the hunt_target_kind section: the line under the select reads "Waiting for server"' },
  ],
});

/** The condition of each `disabled` site: [{ at, file, cond }]. */
function disabledSites(files) {
  const out = [];
  for (const [f, t] of Object.entries(files)) {
    if (!(f.startsWith('src/shell/') || f.startsWith('src/app/'))) continue;
    t.split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\/\*|\*)/.test(l)) return;
      for (const m of l.matchAll(/prop\(([^,]+), 'disabled', (.+?)\);/g)) out.push({ at: f + ':' + (i + 1), file: f, cond: m[2] });
      for (const m of l.matchAll(/\(([^()]*(?:\([^()]*\)[^()]*)*) \? ' disabled' : ''\)/g)) out.push({ at: f + ':' + (i + 1), file: f, cond: m[1] });
      if (/' disabled'/.test(l) && !/\? ' disabled' : ''/.test(l) && !/\(on && !sc\.pending \? '' : ' disabled'\)/.test(l)) out.push({ at: f + ':' + (i + 1), file: f, cond: l.trim() });
      if (/\(on && !sc\.pending \? '' : ' disabled'\)/.test(l)) out.push({ at: f + ':' + (i + 1), file: f, cond: 'on && !sc.pending' });
    });
  }
  return out;
}

/** SW-2: [{ at, why }]. */
export function unsaidOff(files) {
  const out = [];
  for (const s of disabledSites(files)) {
    const rest = s.cond.replace(BUSY, '').replace(/[\s|&!()]+/g, '').replace(/^true$|^false$/, '');
    if (!rest) continue;
    const reg = (REASONS[s.file] || []).find((r) => s.cond.includes(r.cond));
    if (!reg) { out.push({ at: s.at, why: 'off for a rule (' + s.cond.slice(0, 80) + ') with no visible reason listed in REASONS' }); continue; }
  }
  for (const [f, regs] of Object.entries(REASONS)) {
    const t = files[f];
    if (t === undefined) { out.push({ at: f, why: 'REASONS names a file that is gone' }); continue; }
    for (const r of regs) if (!t.includes(r.words)) out.push({ at: f, why: 'the words that say why "' + r.cond + '" is off are gone (' + r.where + ')' });
  }
  return out;
}

/* ── SW-3 ─────────────────────────────────────────────────────────────── */
async function pure(base = ROOT) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { refusalText } = await imp('src/shell/intent-words.js');
  const { refusalOf } = await imp('src/session/refusal.js');
  const gate = refusalText(refusalOf({ ok: false, body: { ok: false, error: 'activity_locked', id: 'mosslight_glade', spawn_gate: true } }));
  if (!gate || /did not go through/.test(gate)) fails.push('SW-3 a spawn-gated hunt reads the fallback: ' + JSON.stringify(gate));
  /* SW-5 TRADING OFF IS SAID IN THE BAG (blind playthrough 2026-12-13, C2-F3: "List on market" opened a Weighhouse reading "Trading paused" on
     every row): while the server's last market answer says trading is off, the item menu's entry is ONE off line in its own words, never a
     press into the paused window; with trading on (or before any answer) it is List on Market (CONTROL) */
  const MD = await imp('src/shell/windows/market-door.js'), MN = await imp('src/shell/windows/inventory/menu.js'), IST = await imp('src/shell/windows/inventory/state.js');
  const hero = { slot: 0, read: () => null };
  const st = { cs: hero, sc: IST.scratchOf(hero), qty: new Map([['copper_ore', 5]]), eq: {}, bar: null, shop: null, rules: { locked: new Set(), loot: {} } };
  const entry = () => (MN.menuHtml({ account: null }, st, 'copper_ore').match(/<button[^>]*data-hs-act="m-market"[^>]*>[^<]*<\/button>/) || [''])[0];
  const note = typeof MD.noteTrading === 'function' ? MD.noteTrading : () => {};
  const before = entry();
  note(hero, true);
  const on = entry();
  note(hero, false);
  const off = entry();
  if (!/>List on Market</.test(before) || / disabled>/.test(before) || !/>List on Market</.test(on) || / disabled>/.test(on)) fails.push('SW-5 (CONTROL) trading on, the bag\'s entry reads ' + JSON.stringify([before, on]));
  if (!/ disabled>Trading opens with the Market</.test(off)) fails.push('SW-5 trading off, the bag\'s entry reads ' + JSON.stringify(off));
  /* ...and the page's market watch (market-watch.js) says it from the server's raw rules, with the window's model never loaded: rules it
     cannot read leave the last answer standing (CONTROL) */
  const hero2 = { slot: 1, read: () => null };
  const st2 = Object.assign({}, st, { cs: hero2, sc: IST.scratchOf(hero2) });
  const entry2 = () => (MN.menuHtml({ account: null }, st2, 'copper_ore').match(/<button[^>]*data-hs-act="m-market"[^>]*>[^<]*<\/button>/) || [''])[0];
  const rawNote = typeof MD.noteTradingRules === 'function' ? MD.noteTradingRules : () => {};
  rawNote(hero2, { enabled: false, fee_bp: 100, cut_bp: 200 });
  const rawOff = entry2();
  rawNote(hero2, {});
  if (!/ disabled>Trading opens with the Market</.test(rawOff) || rawOff !== entry2()) fails.push('SW-5 the market watch\'s rules leave the bag reading ' + JSON.stringify([rawOff, entry2()]));
  /* ...and a hero the page opened after the answer reads the market's last one until its own comes (play-through 2026-12-22: a party card
     picked with the bag open asked a closed market, 409 market_closed) */
  const hero3 = { slot: 2, read: () => null };
  if (!MD.tradingShut(hero3)) fails.push('SW-5 a hero opened after the market said it is closed still asks it');
  rawNote(hero2, { enabled: true });
  if (MD.tradingShut(hero3) || MD.tradingShut(hero2)) fails.push('SW-5 the market\'s reopening is not read for every hero');
  /* SW-6 MOSSBACK'S ENTER NAMES WHO HOLDS IT UP (played 2026-12-23: with Bryn at a job the server said "Bryn is not ready", with Hew at the yard
     "Party still hunting"): the hero at a job, the hero in training, then a hero out hunting; a member is told whose press it is; ready is '' */
  const { doorOf, worldBossHtml } = await imp('src/shell/windows/world-boss-pane.js');
  const PID = '00000000-0000-4000-a000-0000000000b6', NAMES = ['Bryn', 'Hew'];
  const seat = (i, o = {}) => ({ slot: i, serverNow: () => 0, read: (k) => ({ name: NAMES[i], level: { xp: 9000, level: o.lv || 20, into: 1, need: 99 },
    party: { id: PID, max: 4, leader_seat: o.leads === 1 ? 1 : 0, self_seat: i, members: [0, 1].map((n) => ({ seat: n, name: NAMES[n], hunting: o.out === n, level: o.mate && n === 1 ? o.mate : 20 })) },
    trade_jobs: { trades: {}, job: o.job ? { id: PID, recipe: 'ore_b0', name: 'Mine Copper Ore', count: 5, started_at: '2026-12-23T00:00:00Z', ends_at: '2026-12-23T05:00:00Z' } : null },
    hunt: o.hunt ? { session_id: PID, hunt_id: o.hunt, ended: false, session: {} } : null })[k] });
  const why = (a, b) => { const me = seat(0, a); return doorOf(me, { minLevel: 13 }, [me, seat(1, b || a)]).why; };
  const ends = (a, b) => { const me = seat(0, a); return doorOf(me, { minLevel: 13 }, [me, seat(1, b || a)]).holds.map((x) => x.act + ': ' + x.press).join(', '); };
  const held = { ready: why({}, {}), job: why({}, { job: true }), yard: why({ out: 1 }, { hunt: 'training_yard_melee', out: 1 }), mine: why({ hunt: 'training_yard_melee', out: 0 }, { out: 0 }),
    out: why({ out: 1 }, { hunt: 'millrace_sewer', out: 1 }), member: why({ leads: 1 }, { leads: 1 }), low: why({ lv: 12 }, {}), mate: why({ mate: 12 }, { lv: 12, mate: 12 }) };
  const said = { ready: '', job: 'Hew is at a job (Mine Copper Ore). Stop the job first.', yard: 'Hew is training. Stop the training first.', mine: 'Bryn is training. Stop the training first.', out: 'Hew is hunting.', member: 'Party leader only', low: 'Bryn is below Level 13', mate: 'Hew is below Level 13' };
  /* ...with the press that ends it beside the reason, as at the Tower (2026-12-27); a member gets none */
  const press = { ready: ends({}, {}), job: ends({}, { job: true }), yard: ends({ out: 1 }, { hunt: 'training_yard_melee', out: 1 }), both: ends({ hunt: 'training_yard_melee', out: 0 }, { job: true, out: 0 }), member: ends({ leads: 1 }, { leads: 1, job: true }) };
  const want = { ready: '', job: 'stop-jobs: Stop Job', yard: 'stop-training: Stop Training', both: 'stop-training: Stop Training, stop-jobs: Stop Job', member: '' };
  for (const k of Object.keys(want)) if (press[k] !== want[k]) fails.push('SW-6 with ' + k + ' his door offers ' + JSON.stringify(press[k]));
  for (const act of ['stop-training', 'stop-jobs']) if (!worldBossHtml().includes('data-hs-act="boss-' + act + '"')) fails.push('SW-6 his panel has no place for ' + act);
  for (const k of Object.keys(said)) if (held[k] !== said[k]) fails.push('SW-6 Enter with ' + k + ' reads ' + JSON.stringify(held[k]));
  return fails;
}

/* ── SW-4 ─────────────────────────────────────────────────────────────── */
async function screens(overrides) {
  const { chromium } = await import('playwright');
  const { leaseBrowser } = await import('./_chrome.mjs');
  const BASE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
  const town = (e) => {
    for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
    e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 50, level_xp: 0 });
    e.stamina = { ms: 1800000, at: e.now, max_ms: 28800000, hunting: false };
    e.inventory = Object.assign({}, e.inventory, { big_bones: 2 });
    e.shop = Object.assign({}, e.shop, { offers: [...e.shop.offers, { offer: 'gear.iron_helm', item: 'iron_helm', kind: 'gear', price: 400 }] });
    return e;
  };
  const fails = [];
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  if (SHOTS) await mkdir(join(ROOT, SHOTS), { recursive: true });
  try {
    for (const [w, h] of SHOTS ? [[1440, 900], [844, 390]] : [[1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      const s = { env: town(clone(BASE)), version: 1, enter: 0 };
      await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
      await pinFonts(page);
      await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
        const name = r.request().url().split('?')[0].split('/').pop();
        const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
        /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
        if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => withServerLevel(Object.assign(clone(s.env), { version: ++s.version, ok: true })))({ p_slot: slot })));
        if (name === 'hr_load' || name === 'hr-accrue') return json(withServerLevel(Object.assign(clone(s.env), { version: ++s.version, ok: true })));
        return json({ ok: true });
      });
      const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(ROOT, SHOTS, n + '-' + w + 'x' + h + '.png') }); };
      await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await signIn(page);
      await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
      await page.click('[data-app="play"][data-slot="0"]');
      if (!(await wait(page, () => document.querySelector('.hs-launchers')))) { fails.push('SW-4 the game did not open'); await ctx.close(); continue; }
      const openWin = async (key, id) => {
        for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) {
          await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
          await page.keyboard.press('Escape');
          await page.waitForTimeout(160);
        }
        await page.keyboard.press(key);
        return waitWin(page, id, 20000);
      };
      /* (a) no fuel run is left (lane/cloud-retire-flame-skill, 2026-12-05): the big bones' item menu offers no Burn all. */
      if (!(await openWin('b', 'inventory'))) fails.push('SW-4 the bag did not open');
      else {
        const pocket = '[data-hs-win="inventory"] .hw-pocket[data-item="big_bones"]';
        if (!(await wait(page, (q) => document.querySelector(q), pocket, 3000))) fails.push('SW-4 the big bones are not in the bag');
        else {
          await page.click(pocket, { button: 'right' });
          await page.waitForTimeout(250);
          const m = await page.evaluate(() => ({ menu: !!document.querySelector('.hw-menu.is-on'), burn: !!document.querySelector('.hw-menu.is-on [data-hs-act="m-bury"]') }));
          if (!m.menu || m.burn) fails.push('SW-4 the big bones\' item menu ' + (m.menu ? 'still offers Burn all' : 'did not open'));
          await shot('bones-menu');
          await page.keyboard.press('Escape');
        }
        /* (a2) the loot plan on a starting-kit item: Sell off, its reason on its own visible line under it. */
        const kit = '[data-hs-win="inventory"] .hw-pocket[data-item="cooked_shrimp"]';
        if (!(await wait(page, (q) => document.querySelector(q), kit, 3000))) fails.push('SW-4 the cooked shrimp (starting kit) is not in the bag');
        else {
          await page.waitForTimeout(200);
          await page.click(kit, { button: 'right' });
          await page.waitForTimeout(250);
          const p = await page.evaluate(() => {
            const b = document.querySelector('.hw-menu.is-on [data-hs-act="m-rule"][data-rule="sell"]');
            const why = b && b.nextElementSibling && b.nextElementSibling.matches('.hw-mi-why') ? b.nextElementSibling : null;
            return { off: !!b && b.disabled, why: why && why.textContent, shown: !!why && why.getBoundingClientRect().height > 0 };
          });
          /* the words are the catalogue's (lane/practice-sell-1gp: the kit sells from the inventory, never by a loot plan) */
          if (!p.off || !SHELL_TEXT.sell_kit_from_inventory || p.why !== SHELL_TEXT.sell_kit_from_inventory || !p.shown) fails.push('SW-4 the loot plan\'s Sell on a starting-kit item reads ' + JSON.stringify(p));
          await shot('plan-kit-sell');
          await page.keyboard.press('Escape');
        }
      }
      /* (b) a Shop buy short of the server's gold: off, and the row says how much more. */
      if (!(await openWin('v', 'shop'))) fails.push('SW-4 the Shop did not open');
      else {
        await page.waitForTimeout(250);
        const row = await page.evaluate(() => {
          const b = document.querySelector('[data-hs-win="shop"] [data-hs-act="buy"][data-offer="gear.iron_helm"]')
            || [...document.querySelectorAll('[data-hs-win="shop"] [data-hs-act="buy"]')].find((x) => /400/.test(x.textContent));
          const li = b && b.closest('li');
          if (li) li.scrollIntoView({ block: 'center' });
          return b ? { off: b.disabled, small: li.querySelector('small').textContent } : null;
        });
        if (!row || !row.off || !/need 350 gp more$/.test(row.small)) fails.push('SW-4 a Shop buy short of gold reads ' + JSON.stringify(row));
        await shot('shop-short');
      }
      if (errors.length) fails.push('SW-4 console errors at ' + w + '×' + h + ': ' + errors.slice(0, 3).join(' | ').slice(0, 300));
      await ctx.close();
    }
  } catch (e) {
    /* A step that threw (a load timeout under a busy machine) is HARNESS, never a rule, and never a caught mutant. */
    fails.push(harnessFail('a page step', e));
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

async function staticFails(over) {
  const files = await sources(over);
  return [...silentSites(files).map((x) => 'SW-1 ' + x.at + ': ' + x.why), ...unsaidOff(files).map((x) => 'SW-2 ' + x.at + ': ' + x.why)];
}

async function checks(over, withScreens) {
  const fails = [...await staticFails(over)];
  if (!over || !withScreens) fails.push(...await pure());
  if (withScreens) fails.push(...await screens(over));
  return fails;
}

/* [name, file, from, to, browser?] */
const MUTANTS = [
  ['a supply swapped before the hunt drops its refusal (runQuick swapped for a bare call)', 'src/shell/windows/hunt-ready-pick.js',
    'runQuick(sc, repaint, () => (shots', 'void ((...a) => a[2]())(sc, repaint, () => (shots'],
  ['a Shop buy drops its refusal (runIntent swapped for a bare call)', 'src/shell/windows/shop.js',
    "runIntent(sc, repaint, () => cs.edgeIntent('shop_buy'", "void ((...a) => a[2]())(sc, repaint, () => cs.edgeIntent('shop_buy'"],
  ['the item menu greys Cook all with no words (the 10-25 bug)', 'src/shell/windows/inventory/menu.js',
    "    + (!on && why ? '<small class=\"hw-mi-why\" data-why=\"' + act + '\">' + esc(why) + '</small>' : '');", "    + '';", true],
  ['the loot plan greys Sell on a starting-kit item with a hover title only', 'src/shell/windows/inventory/menu.js',
    "' data-rule=\"' + v + '\" aria-pressed=\"' + (rule === v) + '\"', why);", "' data-rule=\"' + v + '\" aria-pressed=\"' + (rule === v) + '\" title=\"' + esc(why) + '\"');", true],
  ['a Shop buy short of gold is greyed with no words', 'src/shell/windows/shop.js',
    "gold: short ? t('town.need_more_2', { short: gold(short) }) : ''", "gold: ''", true],
  ['a Sell is off on a spent store day with no words', 'src/shell/windows/shop.js', 'if (!take) return { words: day, off: true', "if (!take) return { words: 'Sell', off: true"],
  ['a new rule-disabled control with no reason', 'src/shell/windows/services.js',
    "  prop(yes, 'disabled', sc.pending);\n  /* BLESSINGS */", "  prop(yes, 'disabled', sc.pending || purse === 0);\n  /* BLESSINGS */"],
  ['the menu\'s reason line is hidden (a title-only reason, on screen)', 'src/styles/windows.css',
    '.hw-mi-why { max-width: 280px;', '.hw-mi-why { display: none; max-width: 280px;', true],
  /* (re-anchored when the fuel runs left, lane/cloud-retire-flame-skill 2026-12-05: the bag line's Stop now stops a training session) */
  ['the bag line\'s stop drops its refusal', 'src/shell/windows/inventory/bury.js',
    "  return send(() => cs.edgeIntent('set_activity', { activity: { kind: 'idle' } }), t('work.job_stopping'), () => t('work.job_stopped'));",
    "  cs.edgeIntent('set_activity', { activity: { kind: 'idle' } }); return send(() => Promise.resolve({ ok: true }), t('work.job_stopping'), () => t('work.job_stopped'));"],
  ['a job row short of a material is off with no words', 'src/shell/windows/work-jobs.js', '  const short = v.job || (q && q.part) ? null : shortOf(r, v.held);', '  const short = null;'],
  ['every Start is off while a job runs, with no words (QA pass 10)', 'src/shell/windows/work-jobs.js', "v.job ? t('work.jobs_one') : v.hold || ''", "v.hold || ''"],
  ['a job row past the purse is off with no words', 'src/shell/windows/work-jobs.js', ' : poorOf(q, v.purse) ? feeShort(cs, startGold(q)) :', " : poorOf(q, v.purse) ? '' :"],
  ['the bag lists on a paused market', 'src/shell/windows/inventory/menu.js', '  if (tradingShut(st.cs)) h +=', '  if (false) h +='],
  ['the market window never tells the bag', 'src/shell/windows/market-door.js', 'SHUT.set(cs, open === false);', 'SHUT.set(cs, false);'],
  ['a hero in training reads as a party out hunting (Mossback)', 'src/shell/stop-jobs.js', "  if (yard.length) holds.push(", "  if (false) holds.push("],
  ['a hero under his Level is offered Enter (the reason read a Level bar as a number)', 'src/shell/windows/world-boss-pane.js', 'lv && lv.level < b.minLevel', 'Number.isInteger(lv) && lv < b.minLevel'],
  ['a hero at a job is not named at Mossback\'s Enter', 'src/shell/stop-jobs.js', '  if (job) holds.push(', '  if (false) holds.push('],
  ['Mossback\'s door has no press for what holds it', 'src/shell/windows/world-boss-pane.js', ".join(' '), holds };", ".join(' '), holds: [] };"],
  ['the market watch never tells the bag', 'src/shell/windows/market-door.js', "typeof raw.enabled === 'boolean') noteTrading(cs, raw.enabled);", "typeof raw.enabled === 'boolean') noteTrading(cs, true);"],
];

async function main() {
  if (ARGS.includes('--static')) {
    const fails = [...await staticFails(null), ...await pure()];
    for (const f of fails) console.log('  ✗ ' + f);
    console.log('say-why --static: ' + (fails.length ? fails.length + ' RED' : 'green'));
    process.exit(fails.length ? 1 : 0);
  }
  if (!ARGS.includes('--mutate')) {
    const fails = await checks(null, true);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'say-why: ' + fails.length + ' rule(s) RED'
      : 'say-why: every intent site speaks; every rule-disabled control says why on screen; the words carry the server\'s numbers; Cook all, a starting-kit Sell plan, a short Shop buy and a locked hunt say why in play.html');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null, true));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (SW-n); a plant that does not parse, a run that throws, or a line with no rule id is
     HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: a HARNESS line beside an unnamed one
     still scored as the catch). The arms run in order, the next only while nothing has judged: static, pure, then the page. */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to, browser] of MUTANTS) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    const over = { [file]: text.replace(from, to) };
    let v = await judgePlanted(over, () => staticFails(over));
    if (v.kind === 'escaped') v = await judge(() => pureWith(over));
    if (v.kind === 'escaped' && browser) v = await judge(() => screens(over));
    console.log(report(name, v, counts));
  }
  console.log(exitOf(counts) ? 'say-why --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'say-why --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

/* The pure rules against a planted file: src/ is copied to a temp dir (the tree is never written), the mutant planted
   there, and the rules import from the copy. */
async function pureWith(over) {
  const { cp, writeFile, rm, mkdtemp } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(join(tmpdir(), 'say-why-'));
  try {
    await cp(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    for (const [file, text] of Object.entries(over)) await writeFile(join(dir, file), text);
    return await pure(dir);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

main();
