// bug-report-bridge — the one post to Discord (plain JS, so tests/bug-report-bridge-bounds.mjs B7 drives the shipped bytes).
//
// A screenshot lives nowhere else, so a rate limit (Discord's 429, which took nothing) is tried ONCE more after its Retry-After,
// at most RETRY_MAX_MS. Nothing else is: after a timeout or a 5xx Discord may hold the post already, and a second would show the
// report twice. A failure names the report, so triage knows whose image is missing. The webhook is never logged.

export const DISCORD_TIMEOUT_MS = 8000;
export const RETRY_MAX_MS = 2000;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/* -> true when Discord took it. `shot`: { bytes, mime } or null. */
export async function relayToDiscord({ webhook, payload, shot, reportId, post = fetch, wait = sleep, timeoutMs = DISCORD_TIMEOUT_MS }) {
  const once = async () => {
    let init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
    if (shot) {
      const body = new FormData();
      body.append('payload_json', JSON.stringify(payload));
      body.append('files[0]', new Blob([shot.bytes], { type: shot.mime }), 'screenshot.jpg');
      init = { method: 'POST', body };
    }
    let timer;
    const late = new Promise((done) => { timer = setTimeout(() => done(null), timeoutMs); });
    try { return await Promise.race([post(webhook, init), late]); } finally { clearTimeout(timer); }
  };
  let why;
  try {
    let res = await once();
    if (res && res.status === 429) {
      const s = Number(res.headers.get('retry-after'));
      await wait(Math.min(RETRY_MAX_MS, s > 0 ? s * 1000 : RETRY_MAX_MS));
      res = await once();
    }
    if (res && res.ok) return true;
    why = res ? 'status ' + res.status : 'timed out';
  } catch { why = 'threw'; }
  console.error(`[bug-report-bridge] report ${reportId}: discord relay failed (${why})${shot ? ', its screenshot may be lost' : ''}`);
  return false;
}
