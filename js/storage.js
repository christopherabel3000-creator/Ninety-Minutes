// Saves kept on this device (IndexedDB), plus export and import of save files.
const DB = 'ninety-minutes';
const STORE = 'saves';

function open() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(Object.assign(new Error('No storage'), { name: 'InvalidStateError' })); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    let t, req;
    try {
      t = db.transaction(STORE, mode);
      req = fn(t.objectStore(STORE));
    } catch (e) { reject(e); return; } // e.g. a world that cannot be stored
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error || (req && req.error));
    // A full device aborts the transaction rather than failing it: without this the save would never finish.
    t.onabort = () => reject(t.error || (req && req.error) || new Error('The save was stopped.'));
  });
}

// Why a save failed, in plain words.
export function saveErrorText(e) {
  const n = (e && e.name) || '';
  if (n === 'QuotaExceededError' || /quota/i.test((e && e.message) || '')) return 'the device has run out of space for saves';
  if (n === 'InvalidStateError' || n === 'UnknownError') return 'the browser\'s storage is not available (private browsing can cause this)';
  if (n === 'DataCloneError') return 'part of the game could not be stored';
  return 'the browser refused to store it';
}

// Ask the browser to keep our saves even when the device is short of space.
export function keepSaves() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { /* not supported */ }
}

export function saveGame(slot, world, meta) {
  return tx('readwrite', s => s.put({ meta: { ...meta, savedAt: Date.now() }, data: world }, slot));
}

export function loadGame(slot) {
  return tx('readonly', s => s.get(slot));
}

export async function listSaves() {
  const keys = ['auto', 'slot1', 'slot2', 'slot3'];
  const out = {};
  for (const k of keys) {
    try {
      const v = await tx('readonly', s => s.get(k));
      out[k] = v ? v.meta : null;
    } catch { out[k] = null; }
  }
  return out;
}

export function deleteSave(slot) {
  return tx('readwrite', s => s.delete(slot));
}

export function exportSave(world, filename) {
  const blob = new Blob([JSON.stringify(world)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function readSaveFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => { try { resolve(JSON.parse(r.result)); } catch (e) { reject(e); } };
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}
