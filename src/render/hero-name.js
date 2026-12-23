// src/render/hero-name.js — A TYPED HERO NAME'S OWN FAULT, IN WORDS, before it is sent: the server's rule (hr_validate_display_name), said beside the
// field. The server still judges every name. Recruit Heroes and hero creation under ?ui=iron read it.
import { t } from './player-text.js';
import '../data/text/late/early.js';

/** What is wrong with `name` ('' for none, and for an empty one). `taken`: names in use, lower case. Pure. */
export function nameProblem(name, taken = []) {
  const v = String(name || '').trim();
  if (!v) return '';
  if (v.length < 3 || v.length > 20) return t('early.n_length');
  if (!/^[A-Za-z0-9 \-'._]+$/.test(v)) return t('early.n_chars');
  if (!/^[A-Za-z0-9].*[A-Za-z0-9]$/.test(v)) return t('early.n_ends');
  return taken.includes(v.toLowerCase()) ? t('early.n_used') : '';
}
