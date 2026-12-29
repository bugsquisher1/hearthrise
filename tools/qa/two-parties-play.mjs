#!/usr/bin/env node
// tools/qa/two-parties-play.mjs — TWO PEOPLE PLAY A TWO-PARTY HUNT IN A PRIVATE COPY (Tyler 2026-12-29: "Build it on Bellstone Cut")
//
//   node tools/qa/two-parties-play.mjs [--port 8787] [--friend]     (Node 24)
//
// A local world (tools/qa/local-world.mjs: its own database, no production, no secrets) with the switch `two_parties` on and two accounts of four Level 32
// heroes, friends already. It prints both sign-ins. The world is in memory: closing it ends the copy.
// One person plays both parties in two browser windows (one private). With --friend, a friend's door opens on the NEXT port (8788): the same game under whatever address it is reached by, for a tunnel to point at. That door serves the page, the
// sign-in and the game's calls and nothing else: no time skips, no new accounts. Passwords are new every run.
// mutant-anchors: none — a tool, no guard
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { randomBytes } from 'node:crypto';
import { openWorld } from './local-world.mjs';
import { playerOf } from './two-parties.mjs';

const at = process.argv.indexOf('--port'), port = at > 0 ? Number(process.argv[at + 1]) : 8787, door = port + 1;
const pass = () => randomBytes(6).toString('hex');
const world = await openWorld({ port, liveCalendar: true });
await world.db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'two_parties'");
const [p1, p2] = [pass(), pass()];
const tyler = await playerOf(world, 'tyler', { password: p1 }), andy = await playerOf(world, 'andy', { password: p2 });
await world.db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [tyler.uid, andy.uid]);

const OPEN = /^\/(play\.html|sw\.js|manifest[\w.-]*|favicon[\w.-]*|src\/|assets\/|vendor\/|auth\/v1\/(token|logout|user|health|factors)|rest\/v1\/rpc\/|functions\/v1\/)/;
const TEXT = /html|javascript|json|css/;
/* the address the friend's browser asked for, in place of this machine's own, in everything the page reads */
const hostOf = (req) => (req.headers['x-forwarded-proto'] || 'http').split(',')[0] + '://' + (req.headers['x-forwarded-host'] || req.headers.host);
const friendDoor = createServer((req, res) => {
  if (/^\/(\?|$)/.test(req.url)) { res.writeHead(302, { Location: '/play.html' }); return res.end(); }
  /* the tunnel is on the open internet: a path that climbs out of a folder, plain or encoded, is refused */
  if (!OPEN.test(req.url) || /\.\.|%2e|%2f|%5c|%25|\\/i.test(req.url.split('?')[0])) { res.writeHead(404); return res.end(); }
  const up = request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: { ...req.headers, host: '127.0.0.1:' + port, 'accept-encoding': 'identity' } }, (r) => {
    const headers = { ...r.headers };
    if (!TEXT.test(headers['content-type'] || '')) { res.writeHead(r.statusCode, headers); return r.pipe(res); }
    const parts = [];
    r.on('data', (c) => parts.push(c)).on('end', () => {
      const mine = hostOf(req), body = Buffer.concat(parts).toString('utf8').replaceAll(world.origin, mine).replaceAll(world.origin.replace('http', 'ws'), mine.replace('http', 'ws'));
      delete headers['content-length']; delete headers['transfer-encoding'];
      res.writeHead(r.statusCode, headers); res.end(body);
    });
  });
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
  req.pipe(up);
});
friendDoor.on('upgrade', (req, socket, head) => {
  if (!req.url.startsWith('/realtime/v1/websocket')) return socket.destroy();
  const up = connect(port, '127.0.0.1', () => {
    up.write(req.method + ' ' + req.url + ' HTTP/1.1\r\n' + Object.entries(req.headers).map(([k, v]) => k + ': ' + v).join('\r\n') + '\r\n\r\n');
    if (head.length) up.write(head);
    up.pipe(socket); socket.pipe(up);
  });
  up.on('error', () => socket.destroy()); socket.on('error', () => up.destroy());
});
const friend = process.argv.includes('--friend');
if (friend) await new Promise((r) => friendDoor.listen(door, '127.0.0.1', r));
console.log(['READY', 'You:    http://127.0.0.1:' + port + '/play.html?ui=iron', '        ' + tyler.account + '@local-world.test   ' + p1,
  friend ? 'Friend: a tunnel to http://127.0.0.1:' + door : 'Second: the same address in a private window', '        ' + andy.account + '@local-world.test   ' + p2].join('\n'));
