// tools/lib/read-trace.mjs — WHAT A TEST READ, recorded as it runs (lane/guards-for-parallel, 2026-12-07).
//
// Preloaded (`node --import=<this file's URL>`, through NODE_OPTIONS) into a test that tools/guards-for.local.mjs runs with
// HR_READ_TRACE set to an empty directory. A green verdict may be reused only while every byte the test read is unchanged, and
// a test's reads are not its imports: it reads files by path strings, walks directories, copies src/ to a temp dir and spawns
// tools that do the same. guards-for's shortlist rule (tools/lib/guard-deps.mjs) is LEAN by design (a test's own named file is
// not followed down its imports), so a key built from it would reuse a green after an edit two imports below a named file.
// This records what the process actually touched instead, and every node process and worker it starts records too.
//
// One line per first touch, in <HR_READ_TRACE>/<pid>-<thread>.trace (one file per thread: no two writers share a file):
//   f <path> [sha]   a file's bytes were read (sha256 of the bytes when the read returned them: readFile*, a module load)
//   s <path>         a stat (size, kind: judged by the file's bytes)        e <path>   an existence probe (exists, access, realpath)
//   d <path>         a directory listing                                     r <path>   a tree copied whole (cp, cpSync)
//   w <path>         a write, delete, rename or mkdir                        b <file>   a browser launched (Chromium reads only what node serves it)
//   x <file> <args>  a program that is not node started (git, esbuild, a shell): what it reads is not seen here
//   n <host>         a socket to a host that is not this machine             c <ms> <pid>  the process's CPU time so far (each second)
// A node child is traced by the same NODE_OPTIONS, injected into an env a test passes explicitly. The verdict side (what counts,
// what is ignored, the fingerprints) is tools/lib/test-verdicts.mjs. This file only records; it never changes what a call returns.
import module from 'node:module';
import fs from 'node:fs';
import cp from 'node:child_process';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, basename, join } from 'node:path';
import { threadId } from 'node:worker_threads';

export const TRACE_ENV = 'HR_READ_TRACE';
/* Module loads are seen only through module.registerHooks (Node 22.15+; the PCs that run guards-for are on 26). Without it the trace
   cannot see an import, so every run says so and nothing is kept (guards-for turns its cache off). CI's Node 20 is the case;
   HR_READ_TRACE_HOOKS=0 plays it on a newer Node (the selftest's own check of that path). */
export const HOOKS_OK = typeof module.registerHooks === 'function' && process.env.HR_READ_TRACE_HOOKS !== '0';
export const SELF_URL = pathToFileURL(fileURLToPath(import.meta.url)).href;
/** NODE_OPTIONS with this preload added once (a test's own NODE_OPTIONS kept). Pure. */
export const withPreload = (opts = '') => (String(opts).includes(SELF_URL) ? String(opts) : `${opts ? `${opts} ` : ''}--import=${SELF_URL}`);
/** The env a traced child gets: the trace directory and the preload. Pure. */
export const tracedEnv = (env, dir) => ({ ...env, [TRACE_ENV]: dir, NODE_OPTIONS: withPreload(env.NODE_OPTIONS) });

export const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 32);
const NODE_BIN = /(?:^|[\\/])node(?:\.exe)?$/i;
const BROWSER_BIN = /(?:^|[\\/])(?:chrome|chrome-headless-shell|headless_shell|chromium|msedge)(?:\.exe)?$/i;
/** What a started program is: node (traced through its env), a browser, or opaque. Pure. */
export function programKind(file, shell = false) {
  let f = String(file || '').trim();
  if (shell) f = (/^"([^"]+)"/.exec(f) || /^(\S+)/.exec(f) || [, ''])[1];
  if (f === process.execPath || NODE_BIN.test(f)) return 'node';
  if (BROWSER_BIN.test(f)) return 'browser';
  return 'opaque';
}
const LOOPBACK = /^(?:localhost|127\.\d+\.\d+\.\d+|::1|\[::1\]|0\.0\.0\.0|::ffff:127\.\d+\.\d+\.\d+)$/i;
export const isLoopback = (host) => !host || LOOPBACK.test(String(host));

function install(dir) {
  const raw = { appendFileSync: fs.appendFileSync, openSync: fs.openSync, writeSync: fs.writeSync };
  const file = join(dir, `${process.pid}-${threadId}.trace`);
  let fd = null;
  const seen = new Set();
  const put = (line) => {
    if (seen.has(line)) return;
    seen.add(line);
    try { if (fd === null) fd = raw.openSync(file, 'a'); raw.writeSync(fd, `${line}\n`); } catch { /* a trace that cannot be written is incomplete: the verdict side refuses one with no file */ }
  };
  const pathOf = (p) => {
    if (typeof p === 'number' || p == null) return null;
    try {
      if (p instanceof URL) return p.protocol === 'file:' ? fileURLToPath(p) : null;
      const s = Buffer.isBuffer(p) ? p.toString() : String(p);
      if (s.startsWith('file:')) return fileURLToPath(s);
      if (/^(?:node|data|blob|https?):/.test(s)) return null;
      return resolve(s);
    } catch { return null; }
  };
  const mark = (kind, p, extra) => { const a = pathOf(p); if (a && !a.startsWith(dir)) put(extra ? `${kind}\t${a}\t${extra}` : `${kind}\t${a}`); };
  const hashOf = (data) => { try { return sha(data); } catch { return ''; } };
  const wrap = (obj, name, fn) => {
    const orig = obj[name];
    if (typeof orig !== 'function') return;
    const w = fn(orig);
    Object.defineProperties(w, Object.getOwnPropertyDescriptors(orig));
    obj[name] = w;
  };
  const optsOf = (o) => (typeof o === 'string' ? { encoding: o } : o && typeof o === 'object' ? o : {});
  const WRITE_FLAG = /[wa+]/;

  /* reads that return the bytes: read raw, hash, decode as asked */
  wrap(fs, 'readFileSync', (orig) => function readFileSync(p, o) {
    if (typeof p === 'number') return orig.apply(this, arguments);
    const { encoding, ...rest } = optsOf(o);
    let buf;
    /* a file it looked for and missed counts too (on Node 26 readFileSync opens through fs.openSync, which marks it as well) */
    try { buf = orig.call(this, p, { ...rest, encoding: null }); } catch (e) { mark('f', p); throw e; }
    mark('f', p, hashOf(buf));
    return encoding && encoding !== 'buffer' ? buf.toString(encoding) : buf;
  });
  wrap(fs, 'readFile', (orig) => function readFile(p, o, cb) {
    if (typeof o === 'function') { cb = o; o = undefined; }
    if (typeof p === 'number' || typeof cb !== 'function') return orig.apply(this, arguments);
    const { encoding, ...rest } = optsOf(o);
    return orig.call(this, p, { ...rest, encoding: null }, (err, buf) => {
      if (err) { mark('f', p); return cb(err); }
      mark('f', p, hashOf(buf));
      cb(null, encoding && encoding !== 'buffer' ? buf.toString(encoding) : buf);
    });
  });
  wrap(fs.promises, 'readFile', (orig) => async function readFile(p, o) {
    if (typeof p === 'number' || (p && typeof p === 'object' && typeof p.fd === 'number')) return orig.apply(this, arguments);
    const { encoding, ...rest } = optsOf(o);
    let buf;
    try { buf = await orig.call(this, p, { ...rest, encoding: null }); } catch (e) { mark('f', p); throw e; }
    mark('f', p, hashOf(buf));
    return encoding && encoding !== 'buffer' ? buf.toString(encoding) : buf;
  });

  /* reads by path that return no bytes here */
  const touch = (kind, at = 0) => (orig) => function (...a) { mark(kind, a[at]); return orig.apply(this, a); };
  for (const n of ['statSync', 'lstatSync']) wrap(fs, n, touch('s'));
  for (const n of ['stat', 'lstat']) { wrap(fs, n, touch('s')); wrap(fs.promises, n, touch('s')); }
  for (const n of ['existsSync', 'accessSync', 'realpathSync', 'exists', 'access', 'realpath']) wrap(fs, n, touch('e'));
  for (const n of ['access', 'realpath']) wrap(fs.promises, n, touch('e'));
  for (const n of ['readdirSync', 'opendirSync', 'readdir', 'opendir']) wrap(fs, n, touch('d'));
  for (const n of ['readdir', 'opendir']) wrap(fs.promises, n, touch('d'));
  for (const n of ['createReadStream', 'readlinkSync', 'readlink']) wrap(fs, n, touch('f'));
  wrap(fs.promises, 'readlink', touch('f'));
  /* a glob's answer is a directory walk this cannot replay: a program of its own */
  for (const n of ['globSync', 'glob']) wrap(fs, n, (orig) => function (...a) { put(`x\tfs.${n}\t${String(a[0])}`); return orig.apply(this, a); });
  wrap(fs.promises, 'glob', (orig) => function (...a) { put(`x\tfs.glob\t${String(a[0])}`); return orig.apply(this, a); });
  /* open: a read, or a write by its flag */
  const { O_WRONLY = 1, O_RDWR = 2, O_APPEND = 8, O_CREAT = 256, O_TRUNC = 512 } = fs.constants;
  const writes = (flags) => (typeof flags === 'string' ? WRITE_FLAG.test(flags)
    : typeof flags === 'number' ? (flags & (O_WRONLY | O_RDWR | O_APPEND | O_CREAT | O_TRUNC)) !== 0 : false);
  const opener = (orig) => function (p, flags, ...a) { mark(writes(flags) ? 'w' : 'f', p); return orig.call(this, p, flags, ...a); };
  wrap(fs, 'openSync', opener); wrap(fs, 'open', opener); wrap(fs.promises, 'open', opener);
  /* copies: the source read (whole trees for cp), the destination written */
  const copier = (kind) => (orig) => function (src, dst, ...a) { mark(kind, src); mark('w', dst); return orig.call(this, src, dst, ...a); };
  for (const n of ['copyFileSync', 'copyFile']) wrap(fs, n, copier('f'));
  wrap(fs.promises, 'copyFile', copier('f'));
  for (const n of ['cpSync', 'cp']) wrap(fs, n, copier('r'));
  wrap(fs.promises, 'cp', copier('r'));
  /* writes */
  const W = ['writeFile', 'appendFile', 'mkdir', 'rm', 'rmdir', 'unlink', 'truncate', 'utimes', 'chmod', 'mkdtemp'];
  for (const n of W) { wrap(fs, `${n}Sync`, touch('w')); wrap(fs, n, touch('w')); wrap(fs.promises, n, touch('w')); }
  wrap(fs, 'createWriteStream', touch('w'));
  const both = (orig) => function (a, b, ...r) { mark('w', a); mark('w', b); return orig.call(this, a, b, ...r); };
  for (const n of ['renameSync', 'rename', 'symlinkSync', 'symlink', 'linkSync', 'link']) wrap(fs, n, both);
  for (const n of ['rename', 'symlink', 'link']) wrap(fs.promises, n, both);

  /* module loads (import and require): the bytes the loader got */
  try {
    if (!HOOKS_OK) throw new Error('no hooks');
    module.registerHooks({
      load(url, context, next) {
        const r = next(url, context);
        if (url.startsWith('file:')) mark('f', url, r && r.source != null && typeof r.source !== 'string' ? hashOf(r.source) : '');
        return r;
      },
    });
  } catch { put(`x\tnode ${process.version}\twithout module.registerHooks (Node 22.15+) an import is not seen`); }

  /* programs: node children carry the trace; anything else is named */
  const startOf = (shell, always) => (orig) => function (file, ...rest) {
    const kind = always || programKind(file, shell);
    if (kind === 'browser') put(`b\t${basename(String(file))}`);
    else if (kind === 'opaque') put(`x\t${String(file).slice(0, 200)}\t${(Array.isArray(rest[0]) ? rest[0].join(' ') : '').slice(0, 300)}`);
    let i = rest.findIndex((v) => v && typeof v === 'object' && !Array.isArray(v));
    if (i < 0) { i = Array.isArray(rest[0]) ? 1 : 0; rest.splice(i, 0, {}); }
    /* a caller running a trace of its own (this file's selftest, guards-for under guards-for): its child is not ours to see */
    const own = rest[i].env && rest[i].env[TRACE_ENV];
    if (own && resolve(own) !== dir) { put(`x\tnested trace\t${own}`); return orig.call(this, file, ...rest); }
    rest[i] = { ...rest[i], env: tracedEnv(rest[i].env || process.env, dir) };
    return orig.call(this, file, ...rest);
  };
  for (const n of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) wrap(cp, n, startOf(false));
  for (const n of ['exec', 'execSync']) wrap(cp, n, startOf(true));   // a shell's program is its command's first word
  wrap(cp, 'fork', startOf(false, 'node'));                            // fork always starts node

  /* sockets that leave this machine */
  wrap(net.Socket.prototype, 'connect', (orig) => function (...a) {
    const o = a[0];
    const host = Array.isArray(o) ? o[0]?.host : o && typeof o === 'object' ? (o.path ? '' : o.host) : typeof a[1] === 'string' ? a[1] : '';
    if (!isLoopback(host)) put(`n\t${host}`);
    return orig.apply(this, a);
  });

  /* the process's CPU time so far (threads included), each second and at its exit: the pool's measure of the cores a test keeps busy.
     Each second, because a worker pool ends its workers with kill() (held-four.mjs), and a killed process runs no exit handler. A timer:
     a worker that never returns to its event loop is read at its last turn (held-four's workers return after every job). */
  if (threadId === 0) {
    const tick = () => { const u = process.cpuUsage(); put(`c\t${Math.round((u.user + u.system) / 1000)}\t${process.pid}`); };
    setInterval(tick, 1000).unref();
    process.on('exit', tick);
  }

  module.syncBuiltinESMExports();
}

if (process.env[TRACE_ENV]) install(resolve(process.env[TRACE_ENV]));
