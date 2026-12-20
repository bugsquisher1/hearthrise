// ════════════════════════════════════════════════════════════════════════
// src/data/text/account.js — YOUR ACCOUNT: every word of the Account window (src/shell/windows/account.js: Settings, Account), its
// data download and its Delete account form, and of the screen an account set to be deleted signs in to (src/app/account-leaving.js).
//
// One row per sentence, read by t('account.<key>'). The date is the server's (hr_account_delete_request's purge_at); {days} is
// ACCOUNT_GRACE_DAYS, which tests/account-privacy.mjs holds equal to the server's. Plain words on purpose: this is the one screen where
// a player must understand exactly what goes and what stays.
// ════════════════════════════════════════════════════════════════════════

export const ACCOUNT_TEXT = Object.freeze({
  /* The data download */
  data_title: 'Your data',
  /* @sentence: what the file is. */
  data_what: 'A file of everything the game keeps about your account and heroes. Other players stay hidden.',
  data_limit: 'Up to {count} a day',
  data_go: 'Download my data',
  data_busy: 'Preparing…',
  data_done: 'Downloaded',
  data_export_limit: 'You\'ve reached today\'s limit. Try again tomorrow.',
  data_rate_limited: 'Too many tries at once. Wait a minute.',
  data_network: 'I couldn\'t connect. Try again.',
  data_other: 'The download didn\'t work. Try again.',

  /* The Delete account form */
  delete_title: 'Delete account',
  /* @sentence: what goes, said before anything happens. */
  what: 'This deletes your whole account, not one hero. Every hero goes, with their levels, gear and bags, and so do your Storage, gold, Crowns, house, farm, names, friends and chat lines.',
  /* @sentence: what stays, so nobody is surprised. */
  kept: 'Some records stay with no name on them, such as trades other players made with you and records of real-money purchases.',
  /* @sentence: what happens the moment they confirm, and what must come first. */
  now: 'Bring every hero home from hunting first. Your account stops playing as soon as you confirm. Your heroes leave their parties, and your Market listings come back to Storage.',
  /* @sentence: the way back, and when it closes. {days} the server's grace. */
  grace: 'You have {days} days to change your mind. Sign in and press Keep my account. After that it\'s gone for good.',
  word_label: 'Type {word} to confirm',
  password_label: 'Password',
  /* beside the button while it is off */
  delete_need: 'Type {word} and your password first',
  delete: 'Delete my account',
  deleting: 'Deleting…',
  /* A refused request, by the code src/session/account-privacy.js answers. Each of the server's says nothing was deleted. */
  refused_word: 'Type {word} to confirm',
  /* @sentence: a refusal must say that nothing was deleted. */
  refused_password: 'Wrong password. Nothing was deleted.',
  /* @sentence: a refusal must say that nothing was deleted, and what to do. */
  refused_stale_signin: 'Your sign-in couldn\'t be confirmed, so nothing was deleted. Enter your password again.',
  refused_rate_limited: 'Too many tries at once. Wait a minute.',
  /* No answer may still have been a yes: the press again asks the same request. */
  refused_network: 'I couldn\'t connect. Pressing it again is safe.',
  refused_gm_account: 'A Game Master account is removed by the team',
  /* @sentence: a refusal must say that nothing was deleted, and what to do. A hero already walking home counts as home. */
  refused_hunt_open: 'A hero is still out hunting, so nothing was deleted. Bring every hero home first.',
  /* @sentence: a refusal must say that nothing was deleted. */
  refused_other: 'That didn\'t go through, so nothing was deleted.',

  /* The screen an account set to be deleted signs in to. {date} the server's, in the player's own calendar. */
  leaving_title: 'Account set to be deleted',
  leaving_when: 'Deleted for good on {date}',
  leaving_soon: 'Deleted for good in a few days',
  /* @sentence: what holds during the wait. */
  leaving_now: 'Nothing is gone yet, but your heroes have stopped playing.',
  /* @sentence: the way back. */
  leaving_back: 'Changed your mind? Keep your account and your heroes wait for you in town.',
  keep: 'Keep my account',
  keeping: 'Keeping…',
  sign_out: 'Sign out',
  /* A refused Keep. */
  /* @sentence: the account is still waiting, which the player must know. */
  keep_network: 'I couldn\'t connect, so your account is still set to be deleted. Try again.',
  keep_account_gone: 'This account has already been deleted',
  keep_rate_limited: 'Too many tries at once. Wait a minute.',
  keep_other: 'That didn\'t go through, so your account is still set to be deleted. Try again.',
  /* @sentence: past the 7 days the purge has begun and nothing can stop it. */
  keep_purge_started: 'Too late to keep this account. Its 7 days have passed and its deletion has begun.',
});
