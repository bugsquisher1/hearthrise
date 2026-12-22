// ════════════════════════════════════════════════════════════════════════
// src/shell/open-chest.js — WHICH STORAGE CHEST STANDS OPEN ON SCREEN (?ui=iron; windows/storage-iron.js). A deposit made in the Inventory beside it
// goes there. Display state of the page: it is a chest's id while that window is drawn on one chest, else null (the server then picks the first
// with room). The server judges the deposit whatever this says.
// ════════════════════════════════════════════════════════════════════════
const AT = { root: /** @type {Element|null} */ (null), chest: /** @type {string|null} */ (null) };

/** The Storage window drawn in `root` stands on `chest` (null: on every chest, or on one not built). */
export function noteOpenChest(root, chest) { AT.root = root; AT.chest = chest; }

/** The chest open now, or null. */
export const depositChest = () => (AT.root && AT.root.isConnected ? AT.chest : null);
