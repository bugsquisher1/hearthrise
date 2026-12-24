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
  data_title: 'Account Data',
  /* @sentence: what the file is. */
  data_what: 'All data stored for this account and its heroes, as one file. Other players\' data is not included.',
  data_limit: 'Daily Limit: {count}',
  data_go: 'Download Data',
  data_busy: 'Preparing…',
  data_done: 'Downloaded',
  data_export_limit: 'Daily limit reached. Try again tomorrow.',
  data_rate_limited: 'Too many attempts. Wait a minute.',
  data_network: 'Connection failed. Try again.',
  data_other: 'Download failed. Try again.',

  /* The Delete account form */
  delete_title: 'Delete Account',
  /* @sentence: what goes, said before anything happens. */
  what: 'Deletes the whole account, not one hero. Every hero is lost with all levels, gear and bags, along with Storage, gold, Crowns, house, farm, names, friends and chat history.',
  /* @sentence: what stays, so nobody is surprised. */
  kept: 'Some records are kept without a name attached, such as trades with other players and real-money purchases.',
  /* @sentence: what happens the moment they confirm, and what must come first. */
  now: 'Every hero must return from hunting first. Once confirmed, the account is suspended, every hero leaves its party and Market listings return to Storage.',
  /* @sentence: the way back, and when it closes. {days} the server's grace. */
  grace: 'Recoverable for {days} days: sign in and press Keep Account. After that, deletion is permanent.',
  word_label: 'Type {word} to confirm',
  password_label: 'Password',
  /* beside the button while it is off */
  delete_need: 'Type {word} and enter the account password first.',
  delete: 'Delete Account',
  deleting: 'Deleting…',
  /* A refused request, by the code src/session/account-privacy.js answers. Each of the server's says nothing was deleted. */
  refused_word: 'Type {word} to confirm',
  /* @sentence: a refusal must say that nothing was deleted. */
  refused_password: 'Wrong password. Nothing was deleted.',
  /* @sentence: a refusal must say that nothing was deleted, and what to do. */
  refused_stale_signin: 'Sign-in not confirmed. Nothing was deleted. Enter the password again.',
  refused_rate_limited: 'Too many attempts. Wait a minute.',
  /* No answer may still have been a yes: the press again asks the same request. */
  refused_network: 'Connection failed. Nothing was deleted. Try again.',
  refused_gm_account: 'A Game Master account is removed by the team',
  /* @sentence: a refusal must say that nothing was deleted, and what to do. A hero already walking home counts as home. */
  refused_hunt_open: 'A hero is still hunting. Nothing was deleted. Bring every hero back first.',
  /* @sentence: a refusal must say that nothing was deleted. */
  refused_other: 'The account could not be deleted. Nothing changed.',

  /* The screen an account set to be deleted signs in to. {date} the server's, in the player's own calendar. */
  leaving_title: 'Account Pending Deletion',
  leaving_when: 'Permanent Deletion: {date}',
  leaving_soon: 'Permanent Deletion: in a few days',
  /* @sentence: what holds during the wait. */
  leaving_now: 'Nothing deleted yet. All heroes are suspended.',
  /* @sentence: the way back. */
  leaving_back: 'Press Keep Account to restore it. Every hero returns to town.',
  keep: 'Keep Account',
  keeping: 'Keeping…',
  sign_out: 'Sign Out',
  /* A refused Keep. */
  /* @sentence: the account is still waiting, which the player must know. */
  keep_network: 'Connection failed. The account is still pending deletion. Try again.',
  keep_account_gone: 'This account has already been deleted.',
  keep_rate_limited: 'Too many attempts. Wait a minute.',
  keep_other: 'The account could not be restored and is still pending deletion. Try again.',
  /* @sentence: past the 7 days the purge has begun and nothing can stop it. */
  keep_purge_started: 'The recovery period has ended. Deletion has begun.',
});
