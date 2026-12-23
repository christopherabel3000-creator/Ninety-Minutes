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

// The worldwide player store is kept in typed arrays, which a text file holds as base64.
const TYPES = { Uint8Array, Uint16Array, Int32Array };
function toText(k, v) {
  if (!ArrayBuffer.isView(v)) return v;
  const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return { $t: v.constructor.name, b: btoa(s) };
}
function fromText(k, v) {
  if (!v || !v.$t || !TYPES[v.$t]) return v;
  const s = atob(v.b), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new TYPES[v.$t](b.buffer);
}
export const worldToText = world => JSON.stringify(world, toText);
export const textToWorld = text => JSON.parse(text, fromText);

// Save files are compressed where the browser can do it (about a fifth of the size).
export async function exportSave(world, filename) {
  let blob = new Blob([worldToText(world)], { type: 'application/json' });
  if (typeof CompressionStream !== 'undefined') {
    try { blob = new Blob([await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()], { type: 'application/gzip' }); filename += '.gz'; } catch { /* plain file instead */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// Reads both kinds: compressed files, and plain ones from earlier versions.
export async function readSaveFile(file) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const zipped = head[0] === 0x1f && head[1] === 0x8b;
  return textToWorld(await (zipped ? new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))) : file).text());
}
