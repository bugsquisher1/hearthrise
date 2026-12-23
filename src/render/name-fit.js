// src/render/name-fit.js — A HERO'S WHOLE NAME, NEVER CUT (?ui=iron; review H09, 2026-12-23). A name is up to 20 characters: it takes two lines, and one
// with a word longer than `fits` letters is marked is-long, which its sheet sets smaller. Only a word too long even for that breaks inside itself.
import { text, cls } from './paint.js';

/** Is a word of `name` longer than `fits` letters? Pure. */
export const longWord = (name, fits) => name.split(' ').some((w) => w.length > fits);

/** Paint `name` into `el`; `fits`: the letters a line of it holds at its full size. */
export function paintName(el, name, fits) {
  text(el, name);
  cls(el, 'is-long', longWord(name, fits));
}
