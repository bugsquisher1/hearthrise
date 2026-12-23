// src/app/channel-for.js — A HERO'S PRIVATE PUSH TOPIC on the shared Supabase client (src/app/boot.js hands it to the account).
import { FRAME_EVENT } from '../session/character-session.js';

/** A private broadcast topic on the shared client: (topic, onMessage, onStatus) => leave. */
export function channelFor(client, auth) {
  return (topic, onMessage, onStatus) => {
    try { client.realtime.setAuth(auth.token()); } catch (e) { /* the join reports it */ }
    const ch = client.channel(topic, { config: { private: true } });
    ch.on('broadcast', { event: FRAME_EVENT }, (m) => onMessage(m && m.payload));
    /* Left once; a status after the leave (removeChannel's own CLOSED) is not reported back. */
    let left = false;
    ch.subscribe((status) => { if (!left) onStatus(status); });
    return () => { if (left) return; left = true; client.removeChannel(ch); };
  };
}
