// services/hunt-host/link.mjs — THE LINK TO THE DATABASE. On the program's own machine or its private network it is plain; to any other place it must be locked AND the
// other side proven: HR_ENGINE_DB_URL ends in ?sslmode=verify-full, which postgres.js reads for the engine's own pool as well (hr-accrue/index.ts). "require" locks the
// link but asks nobody's name, so anybody in between could stand in for the database and read the engine's password. Supabase signs its databases with its own
// certificate: the file from the project's Database settings goes in NODE_EXTRA_CA_CERTS.
const NEAR = /^(localhost|[a-z0-9_-]+|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\])$/i;

/** Why this address may not be used, or null. */
export function linkFault(url) {
  let u; try { u = new URL(url); } catch { return 'HR_ENGINE_DB_URL is not an address'; }
  if (NEAR.test(u.hostname) || u.searchParams.getAll('sslmode').join() === 'verify-full') return null;
  return 'HR_ENGINE_DB_URL leaves this machine: it must end in ?sslmode=verify-full, with the database\'s own certificate in NODE_EXTRA_CA_CERTS';
}
