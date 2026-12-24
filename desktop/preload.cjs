// desktop/preload.cjs — THE ONE BRIDGE between the desktop shell and the game page.
//
// Sandboxed, context-isolated. It exposes exactly one frozen object, window.hrSteam:
//   available       boolean   Steam started and the player is signed in to it
//   demo            boolean   this is the free Steam demo's app; display and which App ID to ask about, never a limit
//   personaName     string    the Steam display name ('' without Steam); display only, never an identity
//   getAuthTicket() Promise<string>  a Web API auth ticket as lowercase hex, for the server to verify
// and nothing else: no ipcRenderer, no Node, no file access. Only the game's own origin gets it, so a page the window
// was somehow pointed at cannot ask Steam for a ticket (main.cjs refuses such a request too).
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const GAME_ORIGIN = 'https://hearthrise.net';   // = main.cjs GAME_ORIGIN
const ARG = '--hr-steam=';

function status() {
  const raw = process.argv.find((a) => a.startsWith(ARG));
  try {
    const s = JSON.parse(decodeURIComponent(raw.slice(ARG.length)));
    return { available: s.available === true, demo: s.demo === true, personaName: typeof s.personaName === 'string' ? s.personaName : '' };
  } catch (e) {
    return { available: false, demo: false, personaName: '' };
  }
}

if (window.location.origin === GAME_ORIGIN) {
  const s = status();
  contextBridge.exposeInMainWorld('hrSteam', Object.freeze({
    available: s.available,
    demo: s.demo,
    personaName: s.personaName,
    getAuthTicket: () => ipcRenderer.invoke('hr-steam:ticket')
      .then((r) => (r && r.ok === true && typeof r.hex === 'string' ? r.hex : Promise.reject(new Error((r && r.error) || 'steam-ticket')))),
  }));
}
