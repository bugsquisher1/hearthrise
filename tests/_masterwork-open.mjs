// tests/_masterwork-open.mjs — THE MASTERWORK JOBS, OPENED FOR ONE PAGE OF A TEST. They are closed (src/data/trades.js FINISH_KINDS `ships: 'later'`; the
// owner, 2026-12-27), so the rules that hold how one reads serve the page a src/session/open-jobs.js that shuts nothing.
export const reopened = (then) => async (page) => {
  await page.route('**/src/session/open-jobs.js*', async (r) => {
    const a = await r.fetch(), text = await a.text();
    if (!text.includes("ships === 'later'")) throw new Error('src/session/open-jobs.js no longer reads `ships`: _masterwork-open.mjs opens nothing');
    await r.fulfill({ response: a, body: text.replace("ships === 'later'", "ships === 'never'") });
  });
  if (then) await then(page);
};
