// R-hunt advanced backdrop: the party.mjs flow, then Level 60 in the local world, then The Muster Barrows.
import { openWorld } from '/home/user/hearthrise/tools/qa/local-world.mjs';
const out = '/tmp/cap/barrows/';
const HIDE = '#panel-world .world-stage{position:fixed !important; inset:0 !important; z-index:2147483000 !important; border:0 !important} body *{visibility:hidden !important} #panel-world .world-stage canvas{visibility:visible !important}';
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const world = await openWorld({ tickMs: false, liveCalendar: true });
const sql = async (q, a) => (await world.db.query(q, a || [])).rows;
const p = await world.play({ account: 'partycap', viewport: { width: 1920, height: 1080 } });
const pg = p.page;
try {
  await p.createHero('Aldric', 0, 'club', { hunt: true });
  log('hero made');
  const last = 'select end_reason, ended_at from public.hunt_sessions order by entered_at desc limit 1';
  let closed = (await sql(last))[0];
  for (let i = 0; i < 14 && !(closed && closed.ended_at); i++) { await world.skip(5); closed = (await sql(last))[0]; log('skip', i, JSON.stringify(closed)); }
  await pg.waitForSelector('[data-hs-win="hunt-summary"] [data-hs-act="next-ground"]:not([hidden])', { timeout: 60000 });
  await pg.waitForTimeout(800);
  await pg.click('[data-hs-win="hunt-summary"] [data-hs-act="next-ground"]');
  await pg.waitForSelector('[data-hs-win="characters"] .hw-recruits:not([hidden]) [data-hs-act="recruit-go"]', { timeout: 20000 });
  const names = ['Brannoc', 'Maela', 'Tamsin'];
  const n = await pg.$$('[data-hs-win="characters"] .hw-recruit-name');
  for (let i = 0; i < n.length && i < 3; i++) await n[i].fill(names[i]);
  await pg.click('[data-hs-win="characters"] [data-hs-act="recruit-go"]');
  await pg.waitForFunction(() => document.querySelectorAll('.char-tab[data-app="show"]').length === 4, null, { timeout: 30000 });
  log('recruited', JSON.stringify(await sql('select ps.slot, n.name from public.player_state ps left join public.character_names n on n.user_id=ps.user_id and n.slot=ps.slot order by slot')));
  await p.reload(); await pg.waitForTimeout(3000);
  await pg.screenshot({ path: out + 'dbg-town-ui.png' });
  await pg.keyboard.press('Escape');
  // R-hunt: lift every hero of this LOCAL in-memory test account to Level 60 so the advanced ground opens (never production).
  await sql('update public.player_state set level_xp = 31800000');
  log('lifted', JSON.stringify(await sql('select slot, level_xp from public.player_state order by slot')));
  await p.reload(); await pg.waitForTimeout(3000);
  await pg.keyboard.press('Escape');
  const ground = process.env.GROUND || 'muster_barrows';
  await p.enterHunt(ground);
  log('entered', JSON.stringify(await sql('select slot, hunt_id from public.hunt_sessions where ended_at is null')));
  await world.skip(1); await pg.waitForTimeout(5000);
  await pg.screenshot({ path: out + 'dbg-hunt-ui.png' });
  await pg.addStyleTag({ content: HIDE });
  await pg.evaluate(() => window.dispatchEvent(new Event('resize')));
  await pg.waitForTimeout(5000);
  for (const vp of [[1920,1080],[2560,1440]]) {
    await pg.setViewportSize({ width: vp[0], height: vp[1] });
    await pg.evaluate(() => window.dispatchEvent(new Event('resize')));
    await pg.waitForTimeout(5000);
    for (const k of [1,2,3]) {
      await pg.screenshot({ path: `${out}party-${ground}-${vp[0]}x${vp[1]}-${k}.png` });
      log('shot', vp, k);
      if (k < 3) { await world.skip(1); await pg.waitForTimeout(6000); }
    }
  }
  if (process.env.TOWN) {
    await pg.setViewportSize({ width: 1920, height: 1080 });
    await p.reload(); await pg.waitForTimeout(3000);
    for (let a = 0; a < 2; a++) { const l = await pg.$('[data-hs-act="leave"]:not([hidden])'); if (l) { await l.click().catch(()=>{}); await pg.waitForTimeout(1500); } }
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(1000);
    const t = await pg.$('[data-hs-act="town"]'); if (t) await t.click().catch(()=>{});
    await pg.waitForTimeout(3000);
    await pg.screenshot({ path: out + 'dbg-town2-ui.png' });
    await pg.addStyleTag({ content: HIDE });
    await pg.evaluate(() => window.dispatchEvent(new Event('resize')));
    await pg.waitForTimeout(5000);
    await pg.screenshot({ path: out + 'party-town-1920x1080-1.png' });
    log('town shot');
  }
} catch (e) { log('FAIL', e.stack); await pg.screenshot({ path: out + 'fail.png' }).catch(()=>{}); }
await world.close(); process.exit(0);
