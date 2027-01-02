// src/render/legal-html.js — THE LEGAL PAGES' MARKDOWN AS HTML (src/app/legal-reader.js brings it by URL when a page is opened).
//
// No library: it reads the few shapes legal/*.md use (headings, paragraphs, bullets, quotes, bold, https and mailto links), escapes
// everything first, and drops <!-- comments --> (the notes to the owner and the lawyer that sit beside the claims they check).
import { escapeHtml as esc } from '../utils/dom.js';

/* Inline marks on text that is already escaped: **bold** and [words](https://… or mailto:…); no other link ever becomes one. */
function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

/**
 * Markdown (the shapes legal/*.md use) as HTML. Every character is escaped before a mark is read, so a page can say
 * only what these rules draw. `dropTitle`: leave out a first "# Title" line (the reader's own title band says it).
 */
export function legalHtml(md, { dropTitle = false } = {}) {
  const lines = String(md == null ? '' : md).replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const out = [];
  let para = [];
  let quote = [];
  let list = null;
  let titled = !dropTitle;
  const flush = () => {
    if (para.length) out.push('<p>' + inline(para.join(' ')) + '</p>');
    if (quote.length) out.push('<blockquote><p>' + inline(quote.join(' ')) + '</p></blockquote>');
    if (list) out.push('<ul>' + list.map((t) => '<li>' + inline(t) + '</li>').join('') + '</ul>');
    para = []; quote = []; list = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if (!line) { flush(); continue; }
    if ((m = /^(#{1,3})\s+(.+)$/.exec(line))) {
      flush();
      if (!titled && m[1].length === 1) { titled = true; continue; }
      out.push('<h' + (m[1].length + 1) + '>' + inline(m[2]) + '</h' + (m[1].length + 1) + '>');
    } else if (/^[-*]\s+/.test(line)) {
      if (!list) { flush(); list = []; }
      list.push(line.replace(/^[-*]\s+/, ''));
    } else if (line.startsWith('>')) {
      if (para.length || list) flush();
      quote.push(line.replace(/^>\s?/, ''));
    } else if (/^-{3,}$/.test(line)) {
      flush(); out.push('<hr>');
    } else {
      if (list || quote.length) flush();
      para.push(line);
    }
  }
  flush();
  return out.join('');
}
