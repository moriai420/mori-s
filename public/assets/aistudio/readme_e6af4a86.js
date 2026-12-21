// READ-ME.EXE: icona in basso a sinistra con il tutorial e gli strumenti del sito.
// Pagine: tutorial, novità, impostazioni, PIN diario, scrivimi, backup.
// Si configura da site-config.js (window.SITE) e usa extras/extras.js (window.SS).
// File condiviso da tutti i siti: per toglierlo basta cancellare readme/ e le righe in index.html.
(() => {
  const SS = window.SS || null;
  const SITE = window.SITE || {};
  const SEEN_KEY = "rm_seen_v1";
  const BACKUP_KEY = "rm_last_backup_v1";
  const APP_ID = "soft-signal-backup";
  const PREFIXES = (SITE.storagePrefixes && SITE.storagePrefixes.length ? SITE.storagePrefixes : ["nfc_"]).slice();
  const EXTRA_KEYS = ["rm_settings_v1", "rm_diary_pin_v1"];
  const DB_NAMES = SITE.dbNames || [];
  const DB_OK = /nfc|diar|foto|blob/i;
  // BACKUP TOTALE: salva TUTTE le chiavi del sito, tranne quelle tecniche qui sotto.
  // Cosi' una sezione nuova (con qualsiasi nome di chiave) finisce nel backup senza toccare la config.
  const SKIP = [/^g_state$/, /^_grecaptcha/, /^rm_seen/, /^firebase:/, /^loglevel/];
  const mine = (k) => EXTRA_KEYS.includes(k) || PREFIXES.some((p) => k.startsWith(p)) || !SKIP.some((r) => r.test(k));

  const ua = navigator.userAgent || "";
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const has = (id) => !!document.getElementById(id);
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mb = (n) => (n / 1048576).toFixed(1);

  /* ================= BACKUP ================= */
  const openExisting = (name) => new Promise((res, rej) => {
    const r = indexedDB.open(name);
    r.onupgradeneeded = () => { try { r.transaction.abort(); } catch {} };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error("blocked"));
  });

  // in import: se il database non esiste ancora (telefono nuovo) lo crea con gli stessi "scaffali" del backup
  const openOrCreate = (name, metas) => new Promise((res, rej) => {
    const r = indexedDB.open(name);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const m of metas) {
        if (db.objectStoreNames.contains(m.store)) continue;
        const opt = { autoIncrement: !!m.ai };
        if (m.kp !== null && m.kp !== undefined) opt.keyPath = m.kp;
        db.createObjectStore(m.store, opt);
      }
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error("blocked"));
  });

  async function dbNames() {
    const out = new Set(DB_NAMES);
    try {
      if (window.indexedDB && indexedDB.databases) {
        for (const d of await indexedDB.databases()) if (d.name && true) out.add(d.name);
      }
    } catch {}
    if (!out.size) out.add("nfc_blobs_v1");
    return [...out];
  }
  const okDb = (n) => !!n;

  const toDataUrl = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });

  async function ser(v) {
    if (v instanceof Blob) return { __blob: await toDataUrl(v), type: v.type || "", name: v.name || null };
    if (v instanceof Date) return { __date: v.toISOString() };
    if (Array.isArray(v)) { const a = []; for (const x of v) a.push(await ser(x)); return a; }
    if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) { const o = {}; for (const k of Object.keys(v)) o[k] = await ser(v[k]); return o; }
    return v;
  }
  async function deser(v) {
    if (Array.isArray(v)) { const a = []; for (const x of v) a.push(await deser(x)); return a; }
    if (v && typeof v === "object") {
      if (typeof v.__blob === "string") { const b = await (await fetch(v.__blob)).blob(); return new Blob([b], { type: v.type || b.type }); }
      if (typeof v.__date === "string") return new Date(v.__date);
      const o = {}; for (const k of Object.keys(v)) o[k] = await deser(v[k]); return o;
    }
    return v;
  }
  const readStore = (db, name) => new Promise((res, rej) => {
    const tx = db.transaction(name, "readonly"), s = tx.objectStore(name);
    const kq = s.getAllKeys(), vq = s.getAll();
    tx.oncomplete = () => res({ kp: s.keyPath, ai: s.autoIncrement, keys: kq.result, vals: vq.result });
    tx.onerror = tx.onabort = () => rej(tx.error);
  });

  async function buildBackup(progress) {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && mine(k)) ls[k] = localStorage.getItem(k); }
    const parts = [`{"app":${JSON.stringify(APP_ID)},"site":${JSON.stringify(SITE.id || "")},"v":2,"created":${JSON.stringify(new Date().toISOString())},"title":${JSON.stringify(document.title)},"ls":${JSON.stringify(ls)},"idb":[`];
    let firstDb = true, files = 0;
    for (const name of await dbNames()) {
      let db; try { db = await openExisting(name); } catch { continue; }
      parts.push((firstDb ? "" : ",") + `{"name":${JSON.stringify(name)},"stores":[`); firstDb = false;
      let firstSt = true;
      for (const sn of [...db.objectStoreNames]) {
        const info = await readStore(db, sn);
        parts.push((firstSt ? "" : ",") + `{"store":${JSON.stringify(sn)},"kp":${JSON.stringify(info.kp)},"ai":${info.ai ? "true" : "false"},"items":[`); firstSt = false;
        for (let i = 0; i < info.vals.length; i++) { parts.push((i ? "," : "") + JSON.stringify([info.keys[i], await ser(info.vals[i])])); files++; if (progress) progress(files); }
        parts.push("]}");
      }
      parts.push("]}"); db.close();
    }
    parts.push("]}");
    return { blob: new Blob(parts, { type: "application/json" }), files, texts: Object.keys(ls).length };
  }

  async function saveFile(blob, name) {
    const file = new File([blob], name, { type: "application/json" });
    const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return true; } catch (e) { if (e && e.name === "AbortError") return false; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }
  async function readBackup(file) {
    const data = JSON.parse(await file.text());
    if (!data || data.app !== APP_ID || typeof data.ls !== "object") throw new Error("file non valido");
    if (data.site && SITE.id && data.site !== SITE.id) throw new Error("altro sito");
    return data;
  }
  async function applyBackup(data) {
    for (const [k, v] of Object.entries(data.ls || {})) if (mine(k) && typeof v === "string") lsSet(k, v);
    for (const d of data.idb || []) {
      if (!d || !okDb(d.name)) continue;
      let db; try { db = await openOrCreate(d.name, d.stores || []); } catch { continue; }
      for (const s of d.stores || []) {
        if (!db.objectStoreNames.contains(s.store)) continue;
        const vals = [];
        for (const [k, v] of s.items || []) vals.push([k, await deser(v)]);
        await new Promise((res, rej) => {
          const tx = db.transaction(s.store, "readwrite"), os = tx.objectStore(s.store);
          for (const [k, v] of vals) { if (os.keyPath !== null) os.put(v); else os.put(v, k); }
          tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error);
        });
      }
      db.close();
    }
  }
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
  const slug = (s) => (s || "sito").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  function initBackup(root) {
    const box = el("div", "rm-actions");
    const exp = el("button", "rm-btn rm-accent rm-wide", "⬇ ESPORTA BACKUP"); exp.type = "button";
    const imp = el("button", "rm-btn rm-wide", "⬆ IMPORTA BACKUP"); imp.type = "button";
    const ok = el("button", "rm-btn rm-next rm-wide", "✓ CONFERMA: SOVRASCRIVI I DATI"); ok.type = "button"; ok.hidden = true;
    const file = el("input"); file.type = "file"; file.accept = ".json,application/json"; file.hidden = true;
    const st = el("p", "rm-status"); st.setAttribute("role", "status");
    const last = lsGet(BACKUP_KEY);
    st.textContent = last ? `ultimo backup: ${fmtDate(last)}` : "nessun backup fatto finora.";
    box.append(exp, imp, ok, file, st); root.append(box);
    let pending = null, busy = false;

    exp.addEventListener("click", async () => {
      if (busy) return; busy = true; exp.disabled = true; ok.hidden = true; pending = null;
      try {
        st.textContent = "preparo il backup...";
        const { blob, files, texts } = await buildBackup((n) => { st.textContent = `preparo il backup... (${n} file)`; });
        const name = `backup-${slug(SITE.id || document.title)}-${new Date().toISOString().slice(0, 10)}.json`;
        const saved = await saveFile(blob, name);
        if (saved) { lsSet(BACKUP_KEY, new Date().toISOString()); st.textContent = `fatto ✓ ${texts} dati + ${files} file (${mb(blob.size)} MB). conservalo in un posto sicuro.`; }
        else st.textContent = "salvataggio annullato.";
      } catch (e) { st.textContent = "non sono riuscita a fare il backup (file troppo grande o memoria piena)."; }
      busy = false; exp.disabled = false;
    });
    imp.addEventListener("click", () => { ok.hidden = true; pending = null; file.value = ""; file.click(); });
    file.addEventListener("change", async () => {
      const f = file.files && file.files[0]; if (!f) return;
      try {
        st.textContent = "leggo il file...";
        pending = await readBackup(f);
        st.textContent = `backup del ${fmtDate(pending.created)}. attenzione: i dati di questo dispositivo con lo stesso nome verranno sovrascritti.`;
        ok.hidden = false;
      } catch (e) { pending = null; ok.hidden = true; st.textContent = e && e.message === "altro sito" ? "questo backup è di un altro sito." : "questo file non è un backup valido di questo sito."; }
    });
    ok.addEventListener("click", async () => {
      if (!pending || busy) return; busy = true; ok.disabled = true;
      try { st.textContent = "importo..."; await applyBackup(pending); st.textContent = "fatto ✓ ricarico il sito..."; setTimeout(() => location.reload(), 1200); }
      catch { st.textContent = "importazione non riuscita. i dati attuali potrebbero essere solo in parte aggiornati: riprova."; ok.disabled = false; busy = false; }
    });
  }

  /* ================= PAGINE EXTRA (impostazioni, PIN, scrivimi) ================= */
  const seg = (opts, current, onChange) => {
    const w = el("div", "rm-seg");
    opts.forEach((o) => {
      const b = el("button", "rm-btn" + (o === current ? " on" : ""), o); b.type = "button"; b.setAttribute("aria-pressed", o === current ? "true" : "false");
      b.addEventListener("click", () => { [...w.children].forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); onChange(o); });
      w.append(b);
    });
    return w;
  };
  const toggle = (val, onChange) => {
    const b = el("button", "rm-btn" + (val ? " on" : ""), val ? "ON" : "OFF"); b.type = "button"; b.setAttribute("aria-pressed", val ? "true" : "false");
    b.addEventListener("click", () => { val = !val; b.classList.toggle("on", val); b.textContent = val ? "ON" : "OFF"; b.setAttribute("aria-pressed", val ? "true" : "false"); onChange(val); });
    return b;
  };
  const row = (label, ctl) => { const r = el("div", "rm-row"); r.append(el("span", "", label), ctl); return r; };

  function initSettings(root) {
    const S = SS.settings.get();
    const box = el("div", "rm-set");
    box.append(row("tema", seg(SS.settings.themes, S.theme, (v) => SS.settings.set("theme", v))));
    box.append(row("testo grande", toggle(S.big, (v) => SS.settings.set("big", v))));
    box.append(row("meno animazioni", toggle(S.calm, (v) => SS.settings.set("calm", v))));
    box.append(row("suoni e vibrazione", toggle(S.sound, (v) => SS.settings.set("sound", v))));
    root.append(box);
  }

  function initPin(root) {
    const st = el("p", "rm-status"); st.setAttribute("role", "status");
    const box = el("div", "rm-actions");
    const mk = (ph) => { const i = el("input", "rm-input"); i.type = "password"; i.inputMode = "numeric"; i.pattern = "[0-9]*"; i.maxLength = 6; i.placeholder = ph; i.autocomplete = "off"; return i; };
    const valid = (v) => /^\d{4,6}$/.test(v);
    function draw() {
      box.innerHTML = ""; st.textContent = ""; st.className = "rm-status";
      if (!SS.pin.has()) {
        const a = mk("nuovo PIN (4-6 cifre)"), b = mk("ripeti il PIN");
        const go = el("button", "rm-btn rm-accent rm-wide", "IMPOSTA PIN"); go.type = "button";
        go.addEventListener("click", async () => {
          if (!valid(a.value)) { st.className = "rm-status rm-err"; st.textContent = "il PIN deve avere da 4 a 6 cifre."; return; }
          if (a.value !== b.value) { st.className = "rm-status rm-err"; st.textContent = "i due PIN non coincidono."; return; }
          await SS.pin.set(a.value); draw(); st.className = "rm-status rm-ok"; st.textContent = "PIN impostato ✓";
        });
        box.append(a, b, go, st);
      } else {
        const cur = mk("PIN attuale"), nw = mk("nuovo PIN (solo per cambiarlo)");
        const ch = el("button", "rm-btn rm-accent rm-wide", "CAMBIA PIN"); ch.type = "button";
        const rm = el("button", "rm-btn rm-wide", "TOGLI IL PIN"); rm.type = "button";
        ch.addEventListener("click", async () => {
          if (!(await SS.pin.verify(cur.value))) { st.className = "rm-status rm-err"; st.textContent = "PIN attuale sbagliato."; return; }
          if (!valid(nw.value)) { st.className = "rm-status rm-err"; st.textContent = "il nuovo PIN deve avere da 4 a 6 cifre."; return; }
          await SS.pin.set(nw.value); draw(); st.className = "rm-status rm-ok"; st.textContent = "PIN cambiato ✓";
        });
        rm.addEventListener("click", async () => {
          if (!(await SS.pin.verify(cur.value))) { st.className = "rm-status rm-err"; st.textContent = "PIN attuale sbagliato."; return; }
          SS.pin.remove(); draw(); st.className = "rm-status rm-ok"; st.textContent = "PIN tolto ✓";
        });
        box.append(cur, nw, ch, rm, st);
      }
    }
    draw(); root.append(box);
  }

  function initContact(root) {
    const c = SS.contact.cfg(), box = el("div", "rm-actions");
    const ta = el("textarea", "rm-input"); ta.placeholder = "scrivi un messaggio (o scegli uno veloce)"; ta.maxLength = 500;
    const st = el("p", "rm-status"); st.setAttribute("role", "status");
    const presets = (c.presets && c.presets.length ? c.presets : []);
    presets.forEach((p) => { const b = el("button", "rm-btn rm-wide", esc(p)); b.type = "button"; b.addEventListener("click", () => { ta.value = p; }); box.append(b); });
    box.append(ta);
    const send = (kind) => {
      const text = ta.value.trim();
      if (!text) { st.className = "rm-status rm-err"; st.textContent = "scrivi o scegli un messaggio."; return; }
      if (kind === "wa") { window.open(SS.contact.waUrl(text), "_blank", "noopener"); st.textContent = ""; return; }
      const done = () => { st.className = "rm-status rm-ok"; st.textContent = "messaggio copiato: incollalo nella chat ✓"; window.open(SS.contact.tgUrl(), "_blank", "noopener"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
    };
    if (SS.contact.hasWa()) { const b = el("button", "rm-btn rm-accent rm-wide", "INVIA SU WHATSAPP"); b.type = "button"; b.addEventListener("click", () => send("wa")); box.append(b); }
    if (SS.contact.hasTg()) { const b = el("button", "rm-btn rm-wide", "APRI TELEGRAM"); b.type = "button"; b.addEventListener("click", () => send("tg")); box.append(b); }
    box.append(st); root.append(box);
  }

  /* ================= PAGINE ================= */
  const installHtml = () => {
    if (standalone) return `<p>✓ stai già usando il sito come app, perfetto!</p><p class="rm-note">se cambi telefono, ricordati di fare un backup (pagina dedicata).</p>`;
    const ios = `<p><b>iPhone / iPad (Safari)</b></p><ol><li>apri il sito in <b>Safari</b> (non dentro un'altra app).</li><li>tocca <b>Condividi</b> (il quadrato con la freccia in su: su iPhone è in basso, su iPad in alto a destra).</li><li>scorri e tocca <b>Aggiungi alla schermata Home</b>.</li><li>tocca <b>Aggiungi</b>. l'icona compare tra le tue app.</li></ol>`;
    const and = `<p><b>Android (Chrome)</b></p><ol><li>apri il sito con <b>Chrome</b>.</li><li>tocca i <b>tre puntini</b> in alto a destra.</li><li>scegli <b>Installa app</b> (o <b>Aggiungi a schermata Home</b>) e conferma.</li></ol>`;
    return `<p>così il sito si apre a schermo intero, come un'app, con la sua icona nella schermata Home.</p>` + (isAndroid ? and + ios : ios + and)
      + `<p class="rm-note">su iPhone/iPad aiuta anche a non perdere i dati salvati: il browser può cancellare i dati dei siti che non apri per tanto tempo, ma non quelli di un sito aggiunto alla Home. dopo l'installazione, apri sempre il sito da quell'icona.</p>`;
  };
  const newsHtml = () => {
    const list = SS ? SS.news.entries(3) : [];
    if (!list.length) return "<p>nessuna novità per ora.</p>";
    return list.map((c) => `<div class="rm-news"><b class="v">v${esc(c.v)}${c.date ? " · " + esc(c.date) : ""}</b><ul>${(c.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("");
  };

  function buildPages() {
    const P = [];
    const unseen = SS && SS.news.unseen();
    if (unseen) P.push({ id: "news", t: "🆕 novità", h: newsHtml, on: () => { SS.news.markSeen(); paintBadge(); } });
    P.push(
      { id: "welcome", t: "★ benvenuta", h: () => `<p>questo è il tuo spazio: musica, foto, minigiochi, un diario privato e qualche strumento utile.</p><p>tutto quello che scrivi, aggiungi o spunti resta salvato <b>sul tuo dispositivo</b> (non va online). se cambi telefono o cancelli i dati del browser, lo perdi: per questo c'è il <b>💾 backup</b>.</p><p>questo tutorial dura un minuto: usa <b>AVANTI</b> / <b>INDIETRO</b> qui sotto. lo riapri quando vuoi dall'icona <b>read-me.exe</b>.</p><p>vuoi vedere i bottoni uno per uno, con le frecce? premi qui sotto.</p>`, init: (root) => {
        if (!window.SSTour) return;
        const b = el("button", "rm-btn rm-accent rm-wide", "▶ TOUR CON LE FRECCE"); b.type = "button";
        b.addEventListener("click", () => { close(); window.SSTour.start(); });
        root.append(b);
      } },
      { id: "star", t: "★ la stella", h: () => `<p>la <b>stella</b> accanto al titolo apre il menu:</p><ul><li><b>aura</b>: dashboard con ora, mp3, habits, countdown e scorciatoie. con <b>edit</b> sposti o nascondi i riquadri e scegli il colore in cima.</li><li><b>habits</b>: abitudini da spuntare ogni giorno. toccando un suggerimento si compila nome e kaomoji.</li><li><b>countdown</b>: i giorni che mancano a una data, con foto o kaomoji.</li><li><b>items wishlist</b>: le cose che desideri, col <b>+</b> ne aggiungi una.</li></ul>` },
      { id: "move", t: "☰ come ci si muove", h: () => `<ul><li>in alto trovi le schede: <span class="rm-tag">HOME</span> <span class="rm-tag">MP3</span> <span class="rm-tag">MEMORIES</span> <span class="rm-tag">GAMES</span> <span class="rm-tag">DIARY</span> <span class="rm-tag">BOX</span></li><li>la barra <b>CHANNEL</b> sotto il titolo mostra la canzone: toccala per mettere play/pausa.</li><li>ovunque tocchi compaiono dei cuoricini ♥ (si possono spegnere da <b>⚙ impostazioni</b>)</li><li>i bottoni <b>+</b> aprono i moduli per aggiungere cose (si richiudono col +).</li><li>l'icona read-me.exe si nasconde mentre scorri e torna quando ti fermi.</li></ul>` },
      { id: "home", t: "♥ HOME", h: () => `<p>la lettera si apre e si chiude col bottone <b>apri / chiudi</b>.</p>` + (has("cookieBtn") ? `<p>sotto c'è il <b>biscotto della fortuna</b>: uno nuovo ogni giorno, toccalo per aprirlo 🥠</p>` : "") + (has("dmFab") || has("dailyMemePanel") ? `<p>c'è anche il bottone <b>daily meme</b>: ti fa vedere il meme del giorno, con audio e descrizione.</p>` : "") },
      { id: "mp3", t: "♫ MP3 e MEMORIES", h: () => `<p><b>MP3</b>: scegli un brano dalla lista, usa PREV / PLAY / NEXT e la barra per spostarti nel pezzo. col <b>+</b> aggiungi un tuo mp3 con titolo e copertina (anche una GIF).</p><p><b>MEMORIES</b>: sono le gallerie foto. tocca una galleria per vederla a schermo intero, scorri con le frecce o con lo swipe. col <b>+</b> ne crei una nuova, e dentro la galleria il <b>+</b> serve a modificarla, aggiungere foto o associare una canzone.</p>` },
      { id: "games", t: "XD GAMES", h: () => `<p>in alto scegli il gioco con i bottoni della scheda <span class="rm-tag">GAMES</span>.</p><ul><li><b>pac-man</b>: premi PLAY, muoviti con le frecce, i pulsanti o lo swipe sullo schermo.</li><li><b>bolle</b>: tocca o trascina il dito sul bubble wrap. antistress.</li><li>gli altri giochi si giocano toccando direttamente lo schermo.</li></ul>` },
      { id: "diary", t: "✎ DIARY", h: () => `<ul><li>scegli il <b>mood</b>, scrivi (il titolo è facoltativo) e premi <b>salva nota</b>.</li><li>non sai cosa scrivere? premi <b>✦ spunto</b>.</li><li>puoi cercare, filtrare per mood, mettere le note tra le <b>★ preferite</b> e usare <b>👁 privacy</b> per sfocare il testo se qualcuno guarda.</li><li><b>esporta .txt</b> scarica tutto il diario come file di testo.</li><li>puoi chiudere il diario con un <b>PIN</b> (pagina <b>🔒 PIN diario</b>).</li></ul>` },
      { id: "box1", t: "✉ BOX: todo e luoghi", h: () => `<p>la scheda <b>BOX</b> ha 4 sezioni: <span class="rm-tag">TODO</span> <span class="rm-tag">LUOGHI</span> <span class="rm-tag">SITES</span> <span class="rm-tag">SUONERIE</span></p><p><b>TODO</b>: appunti e cose da fare nella stessa lista. col <b>+</b> aggiungi un'attività, con data e ora se vuoi. <b>esporta calendario</b> crea un file .ics da aprire con Notion Calendar o Google Calendar.</p><p><b>LUOGHI</b>: le mappe con i posti da visitare.</p>` },
      { id: "suonerie", t: "♪ BOX: suonerie", h: () => `<ol><li>premi <b>SCEGLI UN AUDIO</b> (va bene anche un video).</li><li>trascina la zona chiara sull'onda o usa gli slider <b>inizio</b> e <b>durata</b> (massimo 29 secondi).</li><li>premi <b>ANTEPRIMA</b> per ascoltare, poi <b>CREA SUONERIA</b>.</li><li>su iPhone usa <b>SALVA SU IPHONE</b> e segui i passaggi che compaiono (GarageBand → Condividi → Suoneria).</li></ol><p>puoi usare file audio che hai già (mp3, m4a, wav), note vocali o un video girato da te. se il formato non è supportato, usa <b>CONVERTI AUDIO</b> e riprova.</p>` },
      { id: "install", t: "📲 sulla schermata Home", h: installHtml }
    );
    if (SS) {
      P.push(
        { id: "settings", t: "⚙ impostazioni", h: () => `<p>cambia l'aspetto del sito: <b>tema</b> (classico, notte, contrasto alto), <b>testo grande</b>, <b>meno animazioni</b> e <b>suoni e vibrazione</b>. vale solo su questo dispositivo.</p>`, init: initSettings },
        { id: "pin", t: "🔒 PIN diario", h: () => `<p>con un PIN il <b>diario</b> si apre solo digitandolo. si richiude quando esci dalla scheda o cambi app.</p><p class="rm-note">è un blocco sullo schermo per tenere lontani gli sguardi curiosi, non una cifratura: non protegge da chi sa smanettare con il browser. se lo dimentichi, il codice d'ingresso del sito lo toglie.</p>`, init: initPin }
      );
      if (SS.contact.any()) P.push({ id: "contact", t: "✉ scrivimi", h: () => `<p>${esc((SS.contact.cfg().intro) || "vuoi dirmi qualcosa? scegli un messaggio o scrivine uno.")}</p>`, init: initContact });
    }
    P.push({ id: "backup", t: "💾 backup", h: () => `<p>i tuoi dati stanno solo su questo dispositivo. con il backup crei un file da tenere al sicuro (in iCloud, Drive, o mandandotelo): serve se cambi telefono o se il browser cancella i dati.</p><p><b>esporta</b> salva diario, todo, gallerie, brani e foto aggiunti, più le impostazioni e il PIN. <b>importa</b> li rimette (sovrascrive quelli attuali).</p><p class="rm-note">se hai tante foto e mp3 il file può pesare parecchio.</p>`, init: initBackup });
    if (!unseen && SS && (SITE.changelog || []).length) P.push({ id: "news", t: "🆕 novità", h: newsHtml, on: () => { SS.news.markSeen(); paintBadge(); } });
    P.push({ id: "last", t: "☆ ultime cose", h: () => `<p>nel sito ci sono dei <b>segreti nascosti</b>... prova a toccare tante volte, di fila, le cose in alto vicino al titolo ★</p><p>buon divertimento ♥</p>` });
    return P;
  }

  /* ================= UI ================= */
  let PAGES = [], page = 0;
  const icon = el("button", "rm-icon");
  icon.type = "button"; icon.setAttribute("aria-label", "Apri read-me.exe");
  const iconImg = el("span", "rm-icon-img", "📄");
  const badge = el("span", "rm-badge"); badge.hidden = true; badge.setAttribute("aria-hidden", "true");
  iconImg.append(badge);
  icon.append(iconImg, el("span", "rm-icon-label", "read-me.exe"));
  function paintBadge() { badge.hidden = !(SS && SS.news.unseen()); }

  const overlay = el("div", "rm-overlay");
  overlay.hidden = true; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", "read-me.exe");
  const win = el("div", "rm-win");
  const head = el("div", "rm-head");
  head.append(el("span", "rm-title", "◈ READ-ME.EXE"));
  const headBtns = el("div", "rm-head-btns");
  const mkHead = (txt, label) => { const b = el("button", "rm-close", txt); b.type = "button"; b.setAttribute("aria-label", label); return b; };
  const setBtn = mkHead("⚙", "Impostazioni"), bkBtn = mkHead("💾", "Backup"), closeBtn = mkHead("✕", "Chiudi");
  headBtns.append(setBtn, bkBtn, closeBtn); head.append(headBtns);
  const body = el("div", "rm-body"), dots = el("div", "rm-dots"), foot = el("div", "rm-foot");
  const prev = el("button", "rm-btn", "◀ INDIETRO"); prev.type = "button";
  const count = el("span", "rm-count");
  const next = el("button", "rm-btn rm-next", "AVANTI ▶"); next.type = "button";
  foot.append(prev, count, next);
  win.append(head, el("div", "rm-strip"), body, dots, foot); overlay.append(win);

  function show(i) {
    page = Math.max(0, Math.min(PAGES.length - 1, i));
    const p = PAGES[page];
    body.innerHTML = "<h2></h2>" + p.h();
    body.firstChild.textContent = p.t;
    if (p.init) p.init(body);
    if (p.on) p.on();
    body.scrollTop = 0;
    count.textContent = `${page + 1}/${PAGES.length}`;
    prev.disabled = page === 0;
    next.textContent = page === PAGES.length - 1 ? "FINE ✓" : "AVANTI ▶";
    [...dots.children].forEach((d, k) => d.classList.toggle("on", k === page));
  }
  const goTo = (id) => { const i = PAGES.findIndex((p) => p.id === id); if (i >= 0) show(i); };

  // mentre il read-me è aperto, nasconde i tasti DAILY MEME e STYLE
  document.head.append(el("style", "", "body.rm-open #dmFab,body.rm-open #styleFab,body.rm-open #dailyMemeBtn{display:none!important}"));

  function open(id) {
    PAGES = buildPages();
    dots.innerHTML = "";
    PAGES.forEach((_, i) => { const d = el("button", "rm-dot"); d.type = "button"; d.setAttribute("aria-label", "Pagina " + (i + 1)); d.addEventListener("click", () => show(i)); dots.append(d); });
    overlay.hidden = false; document.body.classList.add("rm-open");
    if (id) goTo(id); else show(0);
    closeBtn.focus();
  }
  function close() { overlay.hidden = true; document.body.classList.remove("rm-open"); icon.focus(); paintBadge(); }

  icon.addEventListener("click", () => open());
  setBtn.addEventListener("click", () => goTo("settings"));
  bkBtn.addEventListener("click", () => goTo("backup"));
  closeBtn.addEventListener("click", close);
  prev.addEventListener("click", () => show(page - 1));
  next.addEventListener("click", () => (page === PAGES.length - 1 ? close() : show(page + 1)));
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", (e) => {
    if (overlay.hidden) return;
    const t = e.target && e.target.tagName;
    if (e.key === "Escape") close();
    else if (t !== "INPUT" && t !== "TEXTAREA" && e.key === "ArrowRight") next.click();
    else if (t !== "INPUT" && t !== "TEXTAREA" && e.key === "ArrowLeft") prev.click();
  });

  // l'icona si nasconde mentre scorri e torna quando ti fermi
  let awayT;
  window.addEventListener("scroll", () => { icon.classList.add("rm-away"); clearTimeout(awayT); awayT = setTimeout(() => icon.classList.remove("rm-away"), 700); }, { passive: true });

  document.body.append(icon, overlay);
  paintBadge();

  // prima volta: si apre da sola dopo codice d'accesso + intro (una volta sola)
  function autoOpen() {
    if (window.SSTour) return; // la prima volta parte il tour con le frecce
    if (lsGet(SEEN_KEY) === "1") return;
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      if (!document.querySelector(".boot") || tries > 40) {
        clearInterval(t);
        setTimeout(() => {
          if (!overlay.hidden || lsGet(SEEN_KEY) === "1") return;
          lsSet(SEEN_KEY, "1");
          if (SS) SS.news.markSeen();
          open();
        }, 500);
      }
    }, 300);
  }
  const lock = document.getElementById("lockScreen");
  if (!lock || lock.classList.contains("unlocked")) setTimeout(autoOpen, 800);
  else new MutationObserver((_, ob) => { if (!lock.classList.contains("unlocked")) return; ob.disconnect(); setTimeout(autoOpen, 600); }).observe(lock, { attributes: true, attributeFilter: ["class"] });
})();
