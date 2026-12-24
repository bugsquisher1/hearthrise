// ════════════════════════════════════════════════════════════════════════
// src/data/gm-notices.js — THE ANNOUNCE PAGE'S STARTING TEXTS (src/shell/windows/game-master-announce.js, 2071-gm-notices.sql). Loaded by that page alone.
//
// The Discord texts are the owner's own voice (Tyler, 2026-12-24: short, casual, "I", never "we"); the server writes {time} and {length} in them. The game's
// messages come in every language, so a ready one needs no translating.
// ════════════════════════════════════════════════════════════════════════

const ready = (id, en, pt, pl) => Object.freeze({ id, words: Object.freeze({ en, 'pt-BR': pt, 'pl-PL': pl }) });

/** What a shutdown is for, in the game: the bar already says when and how long. */
export const READY_NOTICES = Object.freeze([
  ready('update', 'New update.', 'Nova atualização.', 'Nowa aktualizacja.'),
  ready('fixes', 'Bug fixes.', 'Correção de erros.', 'Poprawki błędów.'),
  ready('hosting', 'Hosting work.', 'Manutenção da hospedagem.', 'Prace przy hostingu.'),
]);
export const DISCORD_TEXTS = Object.freeze({
  shutdown: 'Heads up, I\'m taking the server down {time}. Should be back up in about {length}. Go grab a snack.',
  notice: '',
});
/** How long a shutdown is expected to take, and an announcement stays up, in minutes. */
export const SHUTDOWN_MINUTES = Object.freeze([5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240]);
export const NOTICE_MINUTES = Object.freeze([30, 60, 180, 360, 720, 1440]);
