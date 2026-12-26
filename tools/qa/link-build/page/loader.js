// First on the page: brings the files, starts the world, signs a throwaway account in, then hands the page to the game's own scripts.
(async function () {
  const $ = (id) => document.getElementById(id), say = (s) => { $('hr-say').textContent = s; };
  const fail = (e) => { $('hr-err').hidden = false; $('hr-err').textContent = 'This build could not start.\n' + (e && e.stack || e); console.error(e); };
  try {
    const t0 = performance.now(), base = new URL('.', document.baseURI).href, files = /*FILES*/null;
    const total = Object.values(files).reduce((n, f) => n + f, 0); let had = 0;
    const get = async (name) => {
      const r = await fetch('f/' + name);
      if (!r.ok) throw new Error(name + ' ' + r.status);
      const parts = [], rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); had += value.length; $('hr-bar').firstElementChild.style.width = Math.min(100, had / total * 100) + '%'; }
      const b = new Blob(parts);
      return name.endsWith('.json') ? JSON.parse(await b.text()) : b.arrayBuffer();
    };
    const got = Object.fromEntries(await Promise.all(Object.keys(files).map(async (n) => [n, await get(n)])));
    say('Starting the world…');
    const world = new Worker(base + 'f/world.js');
    const HR = window.__HR = { base, server: 'https://hr.test', world, files: Object.keys(got).filter((n) => /^site-/.test(n)).flatMap((n) => got[n]) };
    await new Promise((ok, no) => {
      world.onerror = (e) => no(new Error('the world: ' + e.message));
      world.addEventListener('message', (e) => { if (e.data.t === 'ready') ok(); else if (e.data.t === 'failed') no(new Error(e.data.error)); else if (e.data.t === 'answer' && e.data.error) console.error(e.data.error); });
      world.postMessage({ t: 'boot', wasm: got['pglite.wasm'], initdb: got['initdb.wasm'], fs: got['pglite-files.json'][0], data: got['world.json'] });
    });
    const run = (name, attrs) => new Promise((ok, no) => { const s = document.createElement('script'); for (const [k, v] of Object.entries(attrs || {})) s.setAttribute(k, v); s.onload = ok; s.onerror = () => no(new Error(name + ' did not load')); s.src = base + 'f/' + name; document.head.appendChild(s); });
    await run('patch.js');
    say('Opening the gates…');
    /* the last visit's sign-in belongs to a world that is gone */
    try { for (const k of Object.keys(localStorage)) if (/^(sb-|hr)/i.test(k)) localStorage.removeItem(k); } catch (e) { /* no store here */ }
    for (const f of HR.sheets = /*SHEETS*/null) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + f; document.head.appendChild(l); }
    const holder = document.createElement('div'); holder.innerHTML = /*BODY*/null;
    while (holder.firstChild) document.body.insertBefore(holder.firstChild, $('hr-load'));
    await run('storage.js'); window.HearthriseStorage.set('hr-ui-skin', 'iron');
    await run('language.js', { 'data-tables': '' });
    await run('sdk.js');
    /* the throwaway account: signed up and in as the sign-in screen does, its session kept where the game looks for it */
    const post = async (path, body) => { const r = await window.fetch(HR.server + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); };
    const who = { email: 'player@local.test', password: 'local-world-password' };
    await post('/auth/v1/signup', who);
    const store = /*TAB*/false ? window.HearthriseStorage.session : window.HearthriseStorage;
    store.set(/*AUTHKEY*/'', JSON.stringify(await post('/auth/v1/token?grant_type=password', who)));
    await run('game.js');
    document.dispatchEvent(new Event('DOMContentLoaded'));
    $('hr-load').remove();
    console.log('[test build] ready in ' + Math.round(performance.now() - t0) + ' ms');
    const tools = document.createElement('details'); tools.id = 'hr-tools';
    tools.innerHTML = '<summary>Test Tools</summary><div>Not part of the game. Skips time for the whole world.<button data-m="10">Skip 10 Minutes</button><button data-m="60">Skip 1 Hour</button><button data-m="480">Skip 8 Hours</button><span role="status"></span></div>';
    document.body.appendChild(tools);
    tools.addEventListener('click', async (e) => {
      const m = e.target.getAttribute && e.target.getAttribute('data-m'); if (!m) return;
      const all = tools.querySelectorAll('button'), line = tools.querySelector('span');
      all.forEach((b) => { b.disabled = true; }); line.textContent = 'Skipping…';
      try { const a = await HR.ask('/__world/wait?minutes=' + m); line.textContent = a.message ? 'Failed: ' + a.message : 'Done.'; } catch (x) { line.textContent = 'Failed.'; }
      all.forEach((b) => { b.disabled = false; });
    });
  } catch (e) { fail(e); }
})();
