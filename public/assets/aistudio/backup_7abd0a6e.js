// backup.js: esporta e importa TUTTO (testi, note, siti, wishlist, foto, canzoni).
// Sostituisce il backup del sito: basta aggiungerlo in fondo a index.html.
(() => {
  "use strict";
  const msg = (t) => { const n = document.getElementById("prefMsg"); if (n) n.textContent = t; };
  const done = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const KNOWN = ["mori_blobs_v1", "nfc_blobs_v1", "soft_signal_blobs_v1"];

  // i file (Blob) diventano testo dentro il json, e al contrario
  const toText = (b) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r.readAsDataURL(b); });
  async function encode(v) {
    if (v instanceof Blob) return { __blob: await toText(v) };
    if (Array.isArray(v)) return Promise.all(v.map(encode));
    if (v && Object.getPrototypeOf(v) === Object.prototype) {
      const o = {};
      for (const k in v) o[k] = await encode(v[k]);
      return o;
    }
    return v;
  }
  async function decode(v) {
    if (v && typeof v === "object" && v.__blob) return (await fetch(v.__blob)).blob();
    if (Array.isArray(v)) return Promise.all(v.map(decode));
    if (v && typeof v === "object") {
      const o = {};
      for (const k in v) o[k] = await decode(v[k]);
      return o;
    }
    return v;
  }

  async function readDatabases() {
    const names = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : KNOWN;
    const out = [];
    for (const name of names) {
      const db = await done(indexedDB.open(name));
      for (const store of db.objectStoreNames) {
        const os = db.transaction(store).objectStore(store);
        const keyPath = os.keyPath;
        const [keys, values] = await Promise.all([done(os.getAllKeys()), done(os.getAll())]);
        const rows = [];
        for (let i = 0; i < keys.length; i++) rows.push([keys[i], await encode(values[i])]);
        out.push({ name, store, keyPath, rows });
      }
      db.close();
    }
    return out;
  }

  async function writeStore({ name, store, keyPath, rows }) {
    const make = (db) => { if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, keyPath ? { keyPath } : undefined); };
    const open = (version) => { const r = indexedDB.open(name, version); r.onupgradeneeded = () => make(r.result); return done(r); };
    let db = await open();
    if (!db.objectStoreNames.contains(store)) { const v = db.version + 1; db.close(); db = await open(v); }
    const values = [];
    for (const [k, v] of rows) values.push([k, await decode(v)]);
    await new Promise((ok, ko) => {
      const t = db.transaction(store, "readwrite"), os = t.objectStore(store);
      values.forEach(([k, v]) => (keyPath ? os.put(v) : os.put(v, k)));
      t.oncomplete = ok; t.onerror = t.onabort = () => ko(t.error);
    });
    db.close();
  }

  async function exportAll() {
    try {
      msg("preparo il backup, con foto e musica può volerci un po’...");
      const ls = {};
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = localStorage.getItem(k); }
      const idb = await readDatabases();
      const blob = new Blob([JSON.stringify({ app: "soft-signal-backup", created: new Date().toISOString(), ls, idb })], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `backup-completo-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      msg(`backup esportato ✓ (${(blob.size / 1048576).toFixed(1)} MB)`);
    } catch (err) {
      console.error(err);
      msg("backup non riuscito: " + (err?.message || err));
    }
  }

  async function importAll(file) {
    try {
      msg("importo...");
      const data = JSON.parse(await file.text());
      for (const s of data.idb || []) await writeStore(s);
      Object.entries(data.ls || data).forEach(([k, v]) => { if (typeof v === "string") localStorage.setItem(k, v); });
      msg("importato ✓ ricarico...");
      setTimeout(() => location.reload(), 900);
    } catch (err) {
      console.error(err);
      msg("import non riuscito: " + (err?.message || err));
    }
  }

  // intercetta i bottoni prima del vecchio backup, che così non parte
  window.addEventListener("click", (e) => {
    if (!e.target.closest?.("#exportBackupBtn")) return;
    e.stopImmediatePropagation();
    exportAll();
  }, true);
  window.addEventListener("change", (e) => {
    if (e.target.id !== "importBackupFile") return;
    e.stopImmediatePropagation();
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) importAll(f);
  }, true);
})();
