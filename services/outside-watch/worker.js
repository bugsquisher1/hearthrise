// services/outside-watch/worker.js — the watch's home on Cloudflare's free plan: ONE object, awake all day on its own alarm, with its own small database.
//
// NOTHING CAN BE ASKED OF IT FROM OUTSIDE. It has no address: fetch answers 404 and wrangler.toml gives it no route, so nobody can read it or use up its
// free day. It only asks and posts. The minute cron starts it again if its alarm was ever lost.
//
// FREE PLAN, a day: one 128 MB object awake 24 h is about 11,060 of 13,000 GB-seconds (so there is room for one, never two); about 17,300 alarms and
// 1,440 crons of 100,000 requests; about 38,000 of 100,000 written rows.
import { DurableObject } from 'cloudflare:workers';
import { Watch } from './watch.js';

export default {
  async fetch() { return new Response(null, { status: 404 }); },
  async scheduled(_event, env) { await env.WATCH.get(env.WATCH.idFromName('one')).wake(); },
};

const PART = 1000000;

export class OutsideWatch extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('create table if not exists kv (k text, part integer, v text, primary key (k, part)) without rowid');
    sql.exec('create table if not exists minutes (at integer primary key, j text)');
    sql.exec('create table if not exists kept (n integer primary key autoincrement, id text, part integer, j text)');
    const cfg = JSON.parse(env.SETTINGS);
    this.watch = new Watch({
      fetch: (u, i) => fetch(u, i), now: () => Date.now(), sleep: (ms) => new Promise((r) => { setTimeout(r, ms); }), log: (m) => console.log(m),
      get: async (k) => { const r = [...sql.exec('select v from kv where k = ? order by part', k)]; return r.length ? JSON.parse(r.map((x) => x.v).join('')) : null; },
      put: async (k, v) => {
        const text = JSON.stringify(v), n = Math.ceil(text.length / PART);
        for (let i = 0; i < n; i++) sql.exec('insert or replace into kv (k, part, v) values (?, ?, ?)', k, i, text.slice(i * PART, (i + 1) * PART));
        sql.exec('delete from kv where k = ? and part >= ?', k, n);
      },
      drop: async (k) => { sql.exec('delete from kv where k = ?', k); },
      addRow: async (at, o) => { sql.exec('insert or replace into minutes (at, j) values (?, ?)', at, JSON.stringify(o)); },
      rows: async (a, b) => [...sql.exec('select j from minutes where at >= ? and at <= ? order by at', a, b)].map((r) => JSON.parse(r.j)),
      dropBefore: async (at) => { sql.exec('delete from minutes where at < ?', at); },
      keep: async (id, text) => {
        for (let i = 0; i * PART < text.length; i++) sql.exec('insert into kept (id, part, j) values (?, ?, ?)', id, i, text.slice(i * PART, (i + 1) * PART));
        sql.exec('delete from kept where n <= (select max(n) from kept) - 200');
      },
    }, { ...cfg, watchKey: env.WATCH_KEY || '', discord: env.DISCORD_WEBHOOK, metrics: env.SUPABASE_READ_TOKEN ? { ...cfg.metrics, token: env.SUPABASE_READ_TOKEN } : null }, cfg.times);
  }
  async wake() { if ((await this.ctx.storage.getAlarm()) === null && !this.busy) await this.ctx.storage.setAlarm(Date.now()); }
  async alarm() {
    this.busy = true;
    let wait = 5000;
    try { wait = await this.watch.turn(); } catch (e) { console.log(`a turn failed: ${e && e.message}`); }
    this.busy = false;
    await this.ctx.storage.setAlarm(Date.now() + wait);
  }
}
