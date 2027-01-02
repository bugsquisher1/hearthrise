// src/app/channel-for.js — A HERO'S PRIVATE PUSH TOPIC on the shared Supabase client (src/app/boot.js hands it to the account).
import { FRAME_EVENT } from '../session/character-session.js';
import { keepLine, pushRefused } from '../net/push-line.js';

/** A private broadcast topic on the shared client: (topic, onMessage, onStatus) => leave. `token`: the one in hand, or null once it ran out;
    `fresh`: one that lasts, renewed first. Nothing is joined without one: 'CHANNEL_ERROR' then, and the hero tries again (_onChannel). */
export function channelFor(client, { token, fresh }) {
  keepLine(client);
  const join = (topic, onMessage, onStatus, t) => {
    client.realtime.setAuth(t);
    const ch = client.channel(topic, { config: { private: true } });
    ch.on('broadcast', { event: FRAME_EVENT }, (m) => onMessage(m && m.payload));
    /* Left once; a status after the leave (removeChannel's own CLOSED) is not reported back. THE SOCKET ITSELF IS DOWN: supabase-js joins this
       topic again when it is back, so 'OFFLINE' says only that the push is gone. A new join a retry waited in its send queue, and every one of them
       left at once on the way back: four heroes after ten minutes offline sent about sixty (2026-12-23). */
    let left = false;
    ch.subscribe((status, why) => {
      if (left) return;
      if (status === 'CHANNEL_ERROR' && client.realtime.isConnected()) pushRefused(topic, why);
      onStatus((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !client.realtime.isConnected() ? 'OFFLINE' : status);
    });
    return () => { if (left) return; left = true; client.removeChannel(ch); };
  };
  return (topic, onMessage, onStatus) => {
    const held = token();
    if (held) return join(topic, onMessage, onStatus, held);
    let left = false, leave = () => {};
    fresh().catch(() => null).then((t) => { if (left) return; if (t) leave = join(topic, onMessage, onStatus, t); else onStatus('CHANNEL_ERROR'); });
    return () => { left = true; leave(); };
  };
}
