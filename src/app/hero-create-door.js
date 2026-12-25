// src/app/hero-create-door.js - THE DOOR TO THE CREATION STEP (./hero-create.js): its code comes the first time a player makes a hero, so a player
// who has one never carries it to the town (tools/build-site.mjs SITE-10). Until it comes the card says so and keeps its way back, and a lost
// fetch is asked again by itself.
import { lateImport, RETRY_MS } from '../utils/late-import.js';
import { t } from '../render/player-text.js';
import '../render/world-type.js';   // the step's name plate and the World's share it: named here, the bundle keeps it with the game half and not as one more file

const BODY_URL = new URL('./hero-create.js', import.meta.url).href + new URL(import.meta.url).search;

/** ./hero-create.js renderHeroCreate, once it has come. @returns {{ destroy: () => void }} */
export function renderHeroCreate(card, o) {
  let step = null, gone = false, again = null;
  card.innerHTML = '<h1 class="auth-title">' + t('heroes.create_title') + '</h1><p class="auth-message" role="status">' + t('controls.loading') + '</p>'
    + '<div class="auth-foot"><button type="button" class="auth-link hero-back">' + t('controls.back') + '</button></div>';
  card.querySelector('.hero-back').addEventListener('click', () => { if (!gone) o.back(); });
  const ask = () => lateImport(BODY_URL).then((m) => { if (!gone) step = m.renderHeroCreate(card, o); },
    () => { if (gone) return; card.querySelector('.auth-message').textContent = t('controls.load_failed'); again = setTimeout(ask, RETRY_MS + 100); });
  ask();
  return { destroy() { gone = true; clearTimeout(again); if (step) step.destroy(); } };
}
