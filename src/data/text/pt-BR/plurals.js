// src/data/text/pt-BR/plurals.js — THE NAME OF MORE THAN ONE IN PORTUGUESE ("Barra de Bronze" → "Barras de Bronze", "Camarão Cru" → "Camarões
// Crus"): every word up to the first "de", "a", "com" or a rank ("Barriga Cheia I") takes its plural. English's is src/data/plurals.js, which asks this one (src/data/lang.js many()).

/* Counted by the stack, never in the plural. */
const MASS = new Set(['Trigo', 'Couro', 'Pelo', 'Gel', 'Linha', 'Arame', 'Sebo', 'Lã', 'Quitina', 'Pó', 'Aço', 'Argamassa', 'Carvão', 'Douradura', 'Geleia', 'Icor', 'Lodo', 'Medula', 'Sal']);
const ENDS = new Set(['de', 'do', 'da', 'dos', 'das', 'a', 'à', 'ao', 'em', 'no', 'na', 'com', 'sem', 'para', 'contra', 'que']);
const ODD = { Raiz: 'Raízes', Pão: 'Pães', Cão: 'Cães', Mão: 'Mãos', Grão: 'Grãos', Órgão: 'Órgãos', Mel: 'Méis' };

function many(w) {
  /* "Peixe-lua" → "Peixes-lua", "Guelra-dourada" → "Guelras-douradas": the first word, and an adjective after it */
  const at = w.indexOf('-');
  if (at > 0) return many(w.slice(0, at)) + (/-(gélid|dourad)[ao]$/.test(w) ? many(w.slice(at)) : w.slice(at));
  if (ODD[w]) return ODD[w];
  if (/ão$/.test(w)) return w.slice(0, -2) + 'ões';
  if (/[aeiouáéíóúãâêô]$/i.test(w)) return w + 's';
  if (/m$/.test(w)) return w.slice(0, -1) + 'ns';
  if (/[rz]$/.test(w)) return w + 'es';
  if (/ês$/.test(w)) return w.slice(0, -2) + 'eses';
  if (/([áéíóúâêô][^aeiou]*[aeiou]?il)$/.test(w)) return w.slice(0, -2) + 'eis';
  if (/il$/.test(w)) return w.slice(0, -1) + 's';
  if (/[aeou]l$/.test(w)) return w.slice(0, -2) + { a: 'a', e: 'é', o: 'ó', u: 'u' }[w[w.length - 2]] + 'is';
  return w;
}

/* The words past the "de" stay as they are but a last one that is the first noun's own: "Carnes de Rato Cruas", "Runas de Terra Riscadas". */
const rest = (words, head) => words.map((w, i) => (i && i === words.length - 1 && (/^Crua?$/.test(w) || (head === 'Runa' && /[ao]da$/.test(w))) ? many(w) : w));

/** The name of more than one. Pure. */
export function manyName(name) {
  const words = String(name).split(' ');
  if (MASS.has(words[0])) return name;
  const out = [];
  for (let i = 0; i < words.length; i++) {
    if (ENDS.has(words[i]) || /^[IVX]+$/.test(words[i]) || /^[^A-ZÀ-Ý]/.test(words[i])) return out.concat(rest(words.slice(i), words[0])).join(' ');
    out.push(many(words[i]));
  }
  return out.join(' ');
}
