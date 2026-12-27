// ════════════════════════════════════════════════════════════════════════
// src/shell/release-news.js — "UPDATED TO v0.3.56", ONCE A RELEASE (week audit 101: a player whose page reloaded never learned what had changed).
//
// One alert with View Patch Notes when the first hero opens, for an account made before the release's day: a new player has nothing to compare. Said once,
// whichever hero is on screen: the alerts' own seen list keeps it (./alerts.js DEDUPE).
//
//   releaseLine(createdAtMs, build)   the alert, or null. Pure
//   mountReleaseNews(account, alerts, createdAtMs)   says it
// ════════════════════════════════════════════════════════════════════════
import { BUILD } from '../build-info.js';
import { t } from '../render/player-text.js';

export function releaseLine(createdAtMs, build = BUILD) {
  if (!Number.isFinite(createdAtMs) || !(createdAtMs < Date.parse(build.date + 'T00:00:00Z'))) return null;
  return { id: 'release:' + build.version, kind: 'release', session: null, text: t('shell.updated_to', { version: build.version }) };
}

export function mountReleaseNews(account, alerts, createdAtMs) {
  const line = releaseLine(createdAtMs);
  let off = null;
  const tell = () => {
    const cs = account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null;
    if (!line || !cs || cs.status === 'closed') return false;
    alerts.say(cs, line);
    if (off) off();
    return true;
  };
  if (line && !tell()) off = account.subscribe((why) => { if (why === 'opened') tell(); });
  return { destroy() { if (off) off(); } };
}
