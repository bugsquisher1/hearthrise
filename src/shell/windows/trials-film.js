// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/trials-film.js — A BOSS TRIAL FIGHT TO WATCH (./trials.js opens it)
//
// The server recorded the fight it scored (src/core/arena/trial-clip.js): this plays it in the window a death's replay plays in
// (../death-replay-view.js), in the boss's room, the hero in its own look beside the built-in allies. Beside its line the time left,
// then the fight's own score, the server's. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/trials.js';
import { t } from '../../render/player-text.js';
import { openClip } from '../../core/hunt/death-clip.js';
import { createPlayback, unzip } from '../../hunt-view/death-playback.js';
import { outfitOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { heroGlow } from '../../session/hero-look.js';
import { openFilm, clock } from '../death-replay-view.js';
import { roleName } from '../role-name.js';
import { monsterName } from '../widgets/bits.js';
import { allySeats, scoreWords } from './trials.js';

/* the last blow stays on the picture this long */
const AFTER_MS = 2000;

/** The recorded fight as createPlayback reads it: { answer, clips }. `f`: { film: { clip, ms }, cs, board, boss }. */
export async function trialFilm(f) {
  const clips = (await unzip(f.film.clip)).map((c) => openClip(c.data, c.from, c.to));
  if (!clips.length || clips.some((c) => !c)) return null;
  clips[clips.length - 1].toMs += AFTER_MS;
  const o = outfitOf(f.cs), own = { seat: 0, name: nameOf(f.cs), outfit: (o && o.worn) || null, colors: (o && o.base) || null, glow: heroGlow(f.cs), viewed: true, mine: true };
  const seats = [own, ...allySeats(f.board).map((a, i) => ({ seat: i + 1, name: roleName(a.role), outfit: null, colors: null, glow: null, viewed: false, mine: false }))];
  return { answer: { hunt: f.boss.hunt, whole: true, died_ms: clips[clips.length - 1].toMs, seats }, clips };
}

export function openTrialFilm(ctx, f, opener) {
  return openFilm(ctx, { title: t('trials.film', { hero: nameOf(f.cs), boss: monsterName(f.boss.boss) }), mark: false,
    make: async (o) => { const r = await trialFilm(f); if (!r) throw new Error('a fight this build cannot read'); return createPlayback(r.answer, r.clips, o); },
    left: (film) => (film.at() < f.film.ms ? clock(f.film.ms - film.at()) : scoreWords(f.board, f.film.score)) }, opener);
}
