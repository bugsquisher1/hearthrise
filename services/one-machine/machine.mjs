#!/usr/bin/env node
// services/one-machine/machine.mjs — the private copy of the whole server.
//   node services/one-machine/machine.mjs keys [file] [public url] [site url]      write .env (or .env.<name>) with freshly made keys; it never replaces one
// Then: docker compose --project-directory services/one-machine -f services/one-machine/compose.yml up -d
// Keys are made here and stay in .env (mode 600, ignored by git). Nothing is printed.
import { existsSync, writeFileSync } from 'node:fs';
import { generateKeyPairSync, randomBytes, randomUUID, sign } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const hex = (n) => randomBytes(n).toString('hex');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** Every secret of one machine, made fresh. */
export function makeKeys(publicUrl, siteUrl) {
  const jwtSecret = hex(24), kid = randomUUID();
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { d, ...pub } = privateKey.export({ format: 'jwk' });
  const oct = { kty: 'oct', k: Buffer.from(jwtSecret).toString('base64url'), alg: 'HS256' };
  const ec = { ...pub, kid, use: 'sig', alg: 'ES256', ext: true };
  const iat = Math.floor(Date.now() / 1000);
  const pass = (role) => {
    const text = `${b64({ alg: 'ES256', typ: 'JWT', kid })}.${b64({ role, iss: 'supabase', iat, exp: iat + 5 * 365 * 86400 })}`;
    return `${text}.${sign('SHA256', Buffer.from(text), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  };
  return {
    PUBLIC_URL: publicUrl, SITE_URL: siteUrl,
    POSTGRES_PASSWORD: hex(24), ENGINE_PASSWORD: hex(24), JWT_SECRET: jwtSecret, TICK_SECRET: hex(32),
    JWT_KEYS: JSON.stringify([{ ...ec, d, key_ops: ['sign', 'verify'] }, { ...oct, key_ops: ['verify'] }]),
    JWT_JWKS: JSON.stringify({ keys: [{ ...ec, key_ops: ['verify'] }, oct] }),
    ANON_JWT: pass('anon'), SERVICE_JWT: pass('service_role'),
    PUBLISHABLE_KEY: `sb_publishable_${randomBytes(20).toString('base64url')}`,
    SECRET_KEY_BASE: hex(32), REALTIME_ENC_KEY: hex(8), RELEASE_COOKIE: hex(28),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, name = '.env', publicUrl = 'http://gate:8080', siteUrl = 'http://127.0.0.1:8790'] = process.argv.slice(2);
  const file = fileURLToPath(new URL('./' + name, import.meta.url));
  if (what !== 'keys' || !/^\.env(\.[a-z]+)?$/.test(name)) { console.error('machine.mjs keys [.env.name] [public url] [site url]'); process.exit(2); }
  if (existsSync(file)) { console.error(name + ' is already there; it was left as it is'); process.exit(1); }
  writeFileSync(file, Object.entries(makeKeys(publicUrl, siteUrl)).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n', { mode: 0o600 });
  console.log('keys made');
}
