// src/app/channel-for.js — A HERO'S PRIVATE PUSH TOPIC on the shared Supabase client (src/app/boot.js hands it to the account).
import { FRAME_EVENT } from '../session/character-session.js';

/** A private broadcast topic on the shared client: (topic, onMessage, onStatus) => leave. */
export function channelFor(client, auth) {
  return (topic, onMessage, onStatus) => {
    try { client.realtime.setAuth(auth.token()); } catch (e) { /* the join reports it */ }
    const ch = client.channel(topic, { config: { private: true } });
    ch.on('broadcast', { event: FRAME_EVENT }, (m) => onMessage(m && m.payload));
    /* Left once; a status after the leave (removeChannel's own CLOSED) is not reported back. THE SOCKET ITSELF IS DOWN: supabase-js joins this
       topic again when it is back, so 'OFFLINE' says only that the push is gone. A new join a retry waited in its send queue, and every one of them
       left at once on the way back: four heroes after ten minutes offline sent about sixty (2026-12-23). */
    let left = false;
    ch.subscribe((status) => {
      if (!left) onStatus((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !client.realtime.isConnected() ? 'OFFLINE' : status);
    });
    return () => { if (left) return; left = true; client.removeChannel(ch); };
  };
}
