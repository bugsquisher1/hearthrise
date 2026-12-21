// Fills <i data-g="key"> with the game's own line glyphs (src/data/glyphs.js), and .face[data-hero] with a hero's head.
for (const el of document.querySelectorAll('[data-g]')) {
  const d = (window.HR_GLYPHS || {})[el.dataset.g];
  if (d) el.innerHTML = '<svg viewBox="0 0 512 512" width="100%" height="100%"><path fill="currentColor" d="' + d + '"/></svg>';
}
