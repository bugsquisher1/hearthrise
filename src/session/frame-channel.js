// ════════════════════════════════════════════════════════════════════════
// THE CHARACTER'S PRIVATE PUSH CHANNEL, its two pure rules: the topic the
// server spells for (uid, slot) (hr_frame_topic) and the reconnect backoff.
// CharacterSession (character-session.js connect / _onChannel) joins and drops
// the channel; src/app/boot.js subscribes it under FRAME_EVENT.
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The private push topic hr_frame_topic spells for (uid, slot), or null. Pure. */
export function frameTopic(uid, slot, maxSlot = SESSION_CONFIG.maxSlot) {
  if (typeof uid !== 'string' || !UUID.test(uid)) return null;
  if (!Number.isInteger(slot) || slot < 0 || slot > maxSlot) return null;
  return 'hr:' + uid.toLowerCase() + ':' + slot;
}

/** The wait before the nth try in a row: the push line's own (push-line.js). */
export { reconnectDelay } from '../net/push-line.js';
