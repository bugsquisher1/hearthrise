// ════════════════════════════════════════════════════════════════════════
// src/data/gm-events.js — WHAT THE EVENTS PAGE OFFERS (src/shell/windows/game-master-events.js, 2060-gm-events.sql). Loaded by that page alone.
//
//   READY_EVENTS   the ready names, each in every language, and a line for System's chat where one helps. A Game Master picks one or types a name.
//   SAID           the sentences a player reads of such an event, in English, for the page's preview: src/data/live-events.js WORDS.made_* and
//                  src/data/server-words.js TOWN_LINES say the same ones, and their translations are the packs' (tests/gm-events-page.mjs holds them equal).
// A name and a line the server keeps hold no [ ] { } | < > # and a name no colon.
// ════════════════════════════════════════════════════════════════════════

const ready = (id, en, pt, pl, said) => Object.freeze({ id, name: Object.freeze({ en, 'pt-BR': pt, 'pl-PL': pl }), said: said ? Object.freeze(said) : null });

export const READY_EVENTS = Object.freeze([
  ready('bonus', 'Bonus Event', 'Evento Bônus', 'Wydarzenie Bonusowe'),
  ready('weekend', 'Bonus Weekend', 'Fim de Semana Bônus', 'Bonusowy Weekend'),
  ready('winter', 'Winter Event', 'Evento de Inverno', 'Wydarzenie Zimowe'),
  ready('newyear', 'New Year Event', 'Evento de Ano Novo', 'Wydarzenie Noworoczne'),
  ready('spring', 'Spring Event', 'Evento de Primavera', 'Wydarzenie Wiosenne'),
  ready('summer', 'Summer Event', 'Evento de Verão', 'Wydarzenie Letnie'),
  ready('harvest', 'Harvest Event', 'Evento da Colheita', 'Wydarzenie Żniwne'),
  ready('anniversary', 'Anniversary Event', 'Evento de Aniversário', 'Wydarzenie Rocznicowe'),
  ready('sorry', 'Downtime Bonus', 'Bônus pela Queda do Servidor', 'Bonus za Przerwę', {
    en: 'This bonus makes up for the recent downtime.',
    'pt-BR': 'Este bônus compensa a queda recente do servidor.',
    'pl-PL': 'Ten bonus rekompensuje ostatnią przerwę w działaniu serwera.',
  }),
]);

export const SAID = Object.freeze({
  xp_bonus: Object.freeze({ chip: '+{pct}% Level XP', soon: '{name} starts in {start}', on: '+{pct}% Level XP on every hunt. Ends in {end}.',
    chat: '{event}: +{pct}% Level XP. Ends in {left}.' }),
  ground_finds: Object.freeze({ chip: '{ground}: +{pct}% Rare Drop Chance', soon: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Starts in {start}.',
    on: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Ends in {end}.', chat: '{event}: +{pct}% Rare Drop Chance in {hunt}. Ends in {left}.' }),
  line: '{event}: {said}',
  end: '{event} ended.',
});
/* The languages an event is written in: its code, and the pack its sentences are read from (English is the source). */
export const EVENT_LANGS = Object.freeze([Object.freeze(['en', null]),
  Object.freeze(['pt-BR', new URL('./text/pt-BR/pack.js', import.meta.url).href]), Object.freeze(['pl-PL', new URL('./text/pl-PL/pack.js', import.meta.url).href])]);
/* The kinds of event the page makes, and its sizes: the server's own bounds (hr_gm_event_list `rules`) win. */
export const EVENT_KINDS = Object.freeze(['xp_bonus', 'ground_finds']);
export const EVENT_SIZES = Object.freeze([10, 15, 20, 25]);
