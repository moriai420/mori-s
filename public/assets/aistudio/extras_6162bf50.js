// EXTRAS // logica comune a tutti i siti: impostazioni (tema, testo grande, meno animazioni, suoni),
// PIN del diario, "scrivimi", novità. Si configura da site-config.js (window.SITE).
// Espone window.SS, usato da readme/readme.js per disegnare le pagine.
(() => {
  "use strict";
  const SITE = window.SITE || {};
  const K_SET = "rm_settings_v1", K_PIN = "rm_diary_pin_v1", K_VER = "rm_seen_ver_v1";
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch {} };
  const parse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ================= IMPOSTAZIONI ================= */
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const THEMES = ["classico", "notte", "contrasto"];
  const SIZES = ["piccolo", "normale", "grande"];
  const saved = parse(lsGet(K_SET), {});
  let S = Object.assign({ theme: "classico", size: "normale", calm: reduced, sound: true }, saved);
  if (!THEMES.includes(S.theme)) S.theme = "classico";
  // vecchie impostazioni: "testo grande" (big) diventa size "grande"
  if (!saved.size && saved.big) S.size = "grande";
  if (!SIZES.includes(S.size)) S.size = "normale";
  delete S.big;
  const root = document.documentElement;
  function apply() {
    root.dataset.ssTheme = S.theme;
    root.dataset.ssSize = S.size;
    root.dataset.ssBig = S.size === "grande" ? "1" : "0";
    root.dataset.ssCalm = S.calm ? "1" : "0";
    root.dataset.ssSound = S.sound ? "1" : "0";
  }
  apply();
  const settings = {
    themes: THEMES,
    sizes: SIZES,
    get: () => Object.assign({}, S),
    set(k, v) { S[k] = v; lsSet(K_SET, JSON.stringify(S)); apply(); },
  };

  // suoni: tutti gli effetti del sito usano oscillatori Web Audio; con "suoni off" non partono (e niente vibrazione)
  try {
    if (window.OscillatorNode) {
      const P = window.OscillatorNode.prototype, st = P.start, sp = P.stop;
      P.start = function (...a) { if (!S.sound) return; return st.apply(this, a); };
      P.stop = function (...a) { try { return sp.apply(this, a); } catch {} };
    }
    if (navigator.vibrate) {
      const v = navigator.vibrate.bind(navigator);
      navigator.vibrate = (p) => (S.sound ? v(p) : false);
    }
  } catch {}


  /* ================= TOCCHI PULITI =================
     Su iPhone/iPad lo stato :active (e il focus) dei bottoni a volte "rimane appiccicato" e lascia
     pezzi di colore sui bottoni toccati prima. Qui l'effetto di pressione e' gestito a mano con la
     classe .ss-press, che viene sempre tolta quando il dito si alza, scorre o la pagina cambia. */
  (function touchClean() {
    const PRESS = ".retro-btn,.rm-btn,.rm-close,.rm-dot,.tab-btn,.plus-btn,.ss-key,.ss-ok,.style-card,.site-card,.memory-card,.track-item,#styleFab";
    const on = new Set();
    const clear = () => { on.forEach((e) => e.classList.remove("ss-press")); on.clear(); };
    let t = 0;
    document.addEventListener("pointerdown", (e) => {
      clear(); clearTimeout(t);
      const b = e.target && e.target.closest ? e.target.closest(PRESS) : null;
      if (!b) return;
      b.classList.add("ss-press"); on.add(b);
      t = setTimeout(clear, 600);
    }, { passive: true, capture: true });
    ["pointerup", "pointercancel", "touchend", "touchcancel", "scroll", "dragstart", "contextmenu", "pagehide"].forEach((n) => {
      window.addEventListener(n, () => setTimeout(clear, 50), { passive: true, capture: true });
    });
    document.addEventListener("visibilitychange", clear);
    // dopo un tocco o un click col mouse il bottone perde il focus (con la tastiera no)
    document.addEventListener("click", (e) => {
      if (!e.detail) return;
      const b = e.target && e.target.closest ? e.target.closest("button") : null;
      if (b) requestAnimationFrame(() => { try { if (document.activeElement === b) b.blur(); } catch {} clear(); });
    }, true);
  })();

  /* ================= PIN DIARIO ================= */
  const cyrb = (s) => {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  };
  const canSubtle = () => !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false);
  async function hashWith(m, str) {
    if (m === "s") {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
    }
    return cyrb(str);
  }
  const pin = {
    has: () => !!parse(lsGet(K_PIN), null),
    len: () => { const p = parse(lsGet(K_PIN), null); return p ? p.n : 0; },
    async set(code) {
      const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const m = canSubtle() ? "s" : "c";
      lsSet(K_PIN, JSON.stringify({ s: salt, h: await hashWith(m, salt + code), n: code.length, m }));
      if (SS.lock) SS.lock.unlockNow();
    },
    async verify(code) {
      const p = parse(lsGet(K_PIN), null);
      if (!p) return true;
      try { return (await hashWith(p.m || "c", p.s + code)) === p.h; } catch { return false; }
    },
    remove() { lsDel(K_PIN); if (SS.lock) SS.lock.sync(); },
  };

  function initLock() {
    const sec = document.getElementById("tab-diary");
    if (!sec) return null;
    sec.classList.add("ss-lockhost");
    let unlocked = false, buf = "", fails = 0, until = 0, wasLocked = false;
    const ov = el("div", "ss-lock");
    ov.hidden = true;
    ov.innerHTML =
      '<div class="ss-lock-card">' +
      '<div class="ss-lock-title">🔒 DIARIO</div>' +
      '<div class="ss-dots" aria-hidden="true"></div>' +
      '<p class="ss-lock-msg" role="status">inserisci il PIN</p>' +
      '<div class="ss-pad"></div>' +
      '<button type="button" class="ss-forgot">ho dimenticato il PIN</button>' +
      '<div class="ss-reset" hidden><input type="password" inputmode="numeric" autocomplete="off" placeholder="codice d\'ingresso del sito" />' +
      '<button type="button" class="ss-ok">OK</button></div>' +
      "</div>";
    sec.append(ov);
    const dotsEl = ov.querySelector(".ss-dots"), msg = ov.querySelector(".ss-lock-msg"), pad = ov.querySelector(".ss-pad");
    const forgot = ov.querySelector(".ss-forgot"), reset = ov.querySelector(".ss-reset");
    const resetIn = reset.querySelector("input"), resetOk = reset.querySelector("button");

    const paintDots = () => {
      dotsEl.innerHTML = "";
      const n = pin.len() || 4;
      for (let i = 0; i < n; i++) dotsEl.append(el("i", i < buf.length ? "on" : ""));
    };
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "x"];
    keys.forEach((k) => {
      if (!k) { pad.append(el("span")); return; }
      const b = el("button", "ss-key", k === "x" ? "⌫" : k);
      b.type = "button"; b.dataset.k = k;
      b.setAttribute("aria-label", k === "x" ? "cancella" : k);
      b.addEventListener("click", () => press(k));
      pad.append(b);
    });

    async function press(k) {
      if (Date.now() < until) { msg.textContent = "troppi tentativi, aspetta un attimo"; return; }
      if (k === "x") { buf = buf.slice(0, -1); paintDots(); return; }
      if (buf.length >= pin.len()) return;
      buf += k; paintDots();
      if (buf.length === pin.len()) {
        const ok = await pin.verify(buf);
        buf = "";
        if (ok) { unlocked = true; fails = 0; sync(); }
        else {
          fails++;
          msg.textContent = "PIN sbagliato";
          ov.classList.add("shake"); setTimeout(() => ov.classList.remove("shake"), 400);
          if (fails >= 5) { until = Date.now() + 30000; fails = 0; msg.textContent = "troppi tentativi: riprova tra 30 secondi"; }
          paintDots();
        }
      }
    }

    forgot.addEventListener("click", () => {
      if (!SITE.unlockCode) { msg.textContent = "chiedi a chi ha creato il sito di toglierlo"; return; }
      reset.hidden = false; resetIn.focus();
    });
    resetOk.addEventListener("click", () => {
      if (String(resetIn.value).trim() === String(SITE.unlockCode)) { pin.remove(); unlocked = true; resetIn.value = ""; reset.hidden = true; sync(); }
      else { msg.textContent = "codice sbagliato"; resetIn.value = ""; }
    });
    document.addEventListener("keydown", (e) => {
      if (ov.hidden || e.target === resetIn) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("x");
    });

    function sync() {
      const active = sec.classList.contains("active");
      if (!active) unlocked = false;
      const locked = active && pin.has() && !unlocked;
      ov.hidden = !locked;
      sec.classList.toggle("ss-locked", locked);
      if (locked && !wasLocked) { buf = ""; reset.hidden = true; msg.textContent = "inserisci il PIN"; paintDots(); }
      wasLocked = locked;
    }
    new MutationObserver(sync).observe(sec, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", () => { if (document.hidden) { unlocked = false; sync(); } });
    paintDots(); sync();
    return { sync, unlockNow() { unlocked = true; sync(); } };
  }

  /* ================= DATI AL SICURO =================
     1) chiede al browser di NON cancellare i dati del sito (localStorage e IndexedDB) quando non lo apri da tanto.
        Su iPhone/iPad e' il sito aggiunto alla schermata Home a essere protetto davvero.
     2) la funzione offline e' stata tolta: se in passato era stato installato un service worker o una cache,
        qui li togliamo, cosi' non restano pagine vecchie. Non tocca i dati del sito. */
  (function keepData() {
    const ask = () => { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {} };
    ask();
    window.addEventListener("pointerdown", ask, { once: true, passive: true });
    try {
      if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
      if ("caches" in window) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
    } catch {}
  })();

  /* ================= SCRIVIMI ================= */
  const contact = {
    cfg: () => SITE.contact || {},
    hasWa() { return String(this.cfg().whatsapp || "").replace(/\D/g, "").length > 5; },
    hasTg() { return !!String(this.cfg().telegram || "").replace(/^@/, ""); },
    any() { return this.hasWa() || this.hasTg(); },
    waUrl(text) { return "https://wa.me/" + String(this.cfg().whatsapp).replace(/\D/g, "") + "?text=" + encodeURIComponent(text || ""); },
    tgUrl() { return "https://t.me/" + String(this.cfg().telegram).replace(/^@/, ""); },
  };

  /* ================= NOVITA' ================= */
  const news = {
    version: Number(SITE.version || 0),
    seen: () => Number(lsGet(K_VER) || 0),
    // chi non ha mai aperto il read-me vede prima il tutorial, non il pallino
    unseen() { return !!lsGet("rm_seen_v1") && news.version > news.seen() && (SITE.changelog || []).length > 0; },
    markSeen() { lsSet(K_VER, String(news.version)); },
    entries(n = 3) { return (SITE.changelog || []).slice().sort((a, b) => b.v - a.v).slice(0, n); },
  };

  const SS = { site: SITE, settings, pin, contact, news, lock: null };
  window.SS = SS;
  const boot = () => { SS.lock = initLock(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
