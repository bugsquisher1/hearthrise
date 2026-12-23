// ═══════════════════════════════════════════════════════════
// src/session/work-switch.js — IS THE NEW WORK ON, AS THE SERVER LAST SAID.
//
// Workstations open with the server's own switch (hr_flags `work_benches`), and what an item is for follows it: its details
// name workstations only while it is on. While it is on, every envelope's `trade_jobs` section carries `benches: true`
// (supabase/migrations/1681-work-switch-marker.sql). The switch is the server's, the same for every hero, so the newest section any
// hero received answers for all. Off until the server says so, and off again with its next word. Display only: the server
// prices and decides every buy.
// ═══════════════════════════════════════════════════════════

let on = false;

/** Do workstations take goods right now? */
export const workSwitchOn = () => on;

/** Follow one hero's envelopes (src/app/game-half.js hands every new session here). A section already heard is not heard twice. */
export function followWorkSwitch(cs) {
  let heard;
  return cs.subscribe(() => {
    const section = cs.read('trade_jobs');
    if (section === undefined || section === heard) return;
    heard = section;
    on = !!section && section.benches === true;
  });
}
