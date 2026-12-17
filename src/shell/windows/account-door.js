// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/account-door.js — YOUR ACCOUNT'S DOOR (Settings, Account: the data download and Delete account).
//
// The window (./account.js) loads the first time it opens (../window-door.js): the town's boot never carries it.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderAccount = windowDoor('account', new URL('./account.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderAccount);
