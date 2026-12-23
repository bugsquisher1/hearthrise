// src/shell/role-name.js — A HERO'S ROLE IN THE NEW INTERFACE'S WORDS (?ui=iron, HEARTHRISE-LANGUAGE-GUIDE.md): Tank, Melee, Ranger, Mage, Healer,
// the names the first hero's page and Recruit Heroes already use. src/data/hunt-roles.js keeps the older interface's labels.
import { HUNT_ROLES } from '../data/hunt-roles.js';
import { t } from '../render/player-text.js';
import '../data/text/late/early.js';

/** A role's name (`id`: a HUNT_ROLES id), or '' for none. */
export const roleName = (id) => (id && Object.hasOwn(HUNT_ROLES, id) ? t('early.seat_' + id) : '');
