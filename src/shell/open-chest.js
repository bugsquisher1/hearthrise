// ════════════════════════════════════════════════════════════════════════
// src/shell/open-chest.js — THE STORAGE WINDOW STANDING OPEN, AS THE INVENTORY BESIDE IT SEES IT (?ui=iron; windows/storage-iron.js).
//
//   depositChest()     the chest a deposit goes into: the one that window is drawn on, or null (the server picks the first with room)
//   countedChest()     the same for a deposit of a count, which the server refuses at a full chest: null when the open one is full
//   storeDoor()        what a press on the bag does while Storage is open in town (storage-iron.js storeIn): { root, put, some }, else null
// Display state of the page, gone with the window. The server judges every deposit whatever this says.
// ════════════════════════════════════════════════════════════════════════
const AT = { root: /** @type {Element|null} */ (null), chest: /** @type {string|null} */ (null), full: false, door: /** @type {object|null} */ (null) };
const open = () => !!AT.root && AT.root.isConnected;

/** The Storage window drawn in `root` stands on `chest` (null: on every chest, or on one not built). `full`: no slot left there. `door`: null while the
    hero is out hunting. True when a door opened or shut, so the Inventory is drawn again. */
export function noteOpenChest(root, chest, full = false, door = null) {
  const had = !!storeDoor();
  Object.assign(AT, { root, chest, full, door });
  return had !== !!door;
}

/** The chest open now, or null. */
export const depositChest = () => (open() ? AT.chest : null);
export const countedChest = () => (AT.full ? null : depositChest());
export const storeDoor = () => (open() ? AT.door : null);
