// tools/lib/locked-store.mjs — a small backup store for the one-machine tests: it behaves as Cloudflare R2 documents its bucket locks (409 ObjectLockedByBucketPolicy
// on a delete or an overwrite), knows a key that only reads (`reader`), can be away (S.down), can turn out to hold a file it did not list (S.late), and also takes the alarm (/alarm) and the heartbeat (/beat).
import { createServer } from 'node:http';

export async function lockedStore(host = '127.0.0.1', port = 0) {
  const S = { files: new Map(), down: false, locked: true, refused: 0, late: null, alarms: [], beats: 0 };
  const server = createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), end = (code, text = '') => { r.writeHead(code); r.end(text); }, parts = []; q.on('data', (d) => parts.push(d));
    q.on('end', () => {
      const body = Buffer.concat(parts);
      if (u.pathname === '/alarm') { S.alarms.push(JSON.parse(body).content); return end(204); } if (u.pathname === '/beat') { S.beats += 1; return end(200); }
      if (S.down) return q.socket.destroy();
      const key = decodeURIComponent(u.pathname.split('/').slice(2).join('/')), reader = /Credential=reader/.test(q.headers.authorization || ''), refuse = () => (S.refused += 1, end(409, '<Code>ObjectLockedByBucketPolicy</Code>'));
      if (q.method === 'PUT') { if (reader) return end(403); if (S.late) { S.late(); S.late = null; } if (S.files.has(key) && S.locked) return refuse(); S.files.set(key, { body, at: new Date() }); return end(200); }
      if (q.method === 'DELETE') { if (reader) return end(403); if (S.locked) return refuse(); S.files.delete(key); return end(204); }
      if (key) { const f = S.files.get(key); return f ? (r.writeHead(200), r.end(f.body)) : end(404); }
      const from = u.searchParams.get('continuation-token') || u.searchParams.get('start-after') || '', all = [...S.files.keys()].filter((k) => k.startsWith(u.searchParams.get('prefix') || '') && k > from).sort(), some = all.slice(0, 1000);
      end(200, `<R>${some.map((k) => `<Contents><Key>${k}</Key><LastModified>${S.files.get(k).at.toISOString()}</LastModified><Size>${S.files.get(k).body.length}</Size></Contents>`).join('')}<IsTruncated>${all.length > 1000}</IsTruncated><NextContinuationToken>${some.at(-1) || ''}</NextContinuationToken></R>`);
    });
  });
  await new Promise((r) => server.listen(port, host === '127.0.0.1' ? host : '0.0.0.0', r));
  S.url = `http://${host}:${server.address().port}`; S.close = () => { server.close(); server.closeAllConnections(); };
  return S;
}
