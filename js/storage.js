// Saves kept on this device (IndexedDB), plus export and import of save files.
const DB = 'ninety-minutes';
const STORE = 'saves';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
  });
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
