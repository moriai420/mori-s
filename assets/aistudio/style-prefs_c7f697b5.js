// STYLE + PIN + OFFLINE + BACKUP (rotellina ⚙ accanto all'orologio)
(() => {
  "use strict";

  const STYLE_KEY = "soft_signal_style_v1";
  const PIN_RECORD_KEY = "soft_signal_pin_v1";
  const SESSION_UNLOCK_KEY =
    (window.SITE && window.SITE.id ? window.SITE.id : "mori") + "_unlocked_session_v1";

  const DEFAULT_STYLE = {
    ownerName: "",
    primaryColor: (window.SITE && window.SITE.colors && window.SITE.colors.pink) || "#a98bec",
    secondaryColor: (window.SITE && window.SITE.colors && window.SITE.colors.green) || "#22b3a0",
    bgMode: "image",
    bgRef: "",
    showPetGif: true,
    petPos: null, // { left, top } in px, or null = default top-right
  };

  /** legge lo stile salvato; prova anche chiavi vecchie così non perdi i colori già impostati */
  function loadSavedStyle() {
    const candidates = [
      STYLE_KEY,
      "soft_signal_style_v1",
      "mori_style_v1",
      "ss_style_prefs",
      "soft-signal-style",
    ];
    for (const k of candidates) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const v = JSON.parse(raw);
        if (v && typeof v === "object") {
          // normalizza eventuali chiavi alternative
          if (v.primary && !v.primaryColor) v.primaryColor = v.primary;
          if (v.secondary && !v.secondaryColor) v.secondaryColor = v.secondary;
          if (v.name && !v.ownerName) v.ownerName = v.name;
          if (v.color1 && !v.primaryColor) v.primaryColor = v.color1;
          if (v.color2 && !v.secondaryColor) v.secondaryColor = v.color2;
          return { ...DEFAULT_STYLE, ...v };
        }
      } catch {}
    }
    return { ...DEFAULT_STYLE };
  }

  const lsGet = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v == null ? d : v;
    } catch {
      return d;
    }
  };
  const lsSet = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  };
  const flash = (el, t) => {
    if (!el) return;
    el.textContent = t || "";
  };

  function formatBrandTitle(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return (window.SITE && window.SITE.name) || "SOFT.SIGNAL // MORI'S";
    const possessive = /['’]s$/i.test(clean) ? clean : `${clean}'s`;
    return `SOFT.SIGNAL // ${possessive.toUpperCase()}`;
  }
  function formatShortName(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "MORI'S";
    const possessive = /['’]s$/i.test(clean) ? clean : `${clean}'s`;
    return possessive.toUpperCase();
  }

  function applyPetVisibility(show) {
    const box = document.getElementById("petGifBox");
    if (!box) return;
    box.classList.toggle("pet-hidden", !show);
  }

  function applyPetPosition(pos) {
    const box = document.getElementById("petGifBox");
    if (!box) return;
    if (pos && typeof pos.left === "number" && typeof pos.top === "number") {
      box.style.left = pos.left + "px";
      box.style.top = pos.top + "px";
      box.style.right = "auto";
      box.style.bottom = "auto";
    } else {
      box.style.left = "";
      box.style.top = "";
      box.style.right = "";
      box.style.bottom = "";
    }
  }

  function savePetPos(left, top) {
    const st = loadSavedStyle();
    st.petPos = { left: Math.round(left), top: Math.round(top) };
    lsSet(STYLE_KEY, st);
  }

  function initPetDrag() {
    const box = document.getElementById("petGifBox");
    if (!box || box.dataset.dragReady === "1") return;
    box.dataset.dragReady = "1";
    box.style.cursor = "grab";
    box.style.touchAction = "none";
    let dragging = false;
    let startX = 0, startY = 0, origL = 0, origT = 0;

    const onDown = (e) => {
      if (box.classList.contains("pet-hidden")) return;
      const pt = e.touches ? e.touches[0] : e;
      dragging = true;
      box.style.cursor = "grabbing";
      const rect = box.getBoundingClientRect();
      origL = rect.left;
      origT = rect.top;
      startX = pt.clientX;
      startY = pt.clientY;
      box.style.left = origL + "px";
      box.style.top = origT + "px";
      box.style.right = "auto";
      box.style.bottom = "auto";
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!dragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - startX;
      const dy = pt.clientY - startY;
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      let nl = origL + dx;
      let nt = origT + dy;
      nl = Math.max(0, Math.min(window.innerWidth - w, nl));
      nt = Math.max(0, Math.min(window.innerHeight - h, nt));
      box.style.left = nl + "px";
      box.style.top = nt + "px";
      e.preventDefault();
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      box.style.cursor = "grab";
      const rect = box.getBoundingClientRect();
      savePetPos(rect.left, rect.top);
    };
    box.addEventListener("mousedown", onDown);
    box.addEventListener("touchstart", onDown, { passive: false });
    window.addEventListener("mousemove", onMove, { passive: false });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);
  }

  function pushColorsToGameFrames(c1, c2, forceReload) {
    const primary = c1 || DEFAULT_STYLE.primaryColor;
    const secondary = c2 || DEFAULT_STYLE.secondaryColor;
    const payload = { type: "soft-signal-theme", primary, secondary };
    const themedSrc = (basePath) => {
      const base = String(basePath || "").split("?")[0];
      return `${base}?c1=${encodeURIComponent(primary)}&c2=${encodeURIComponent(secondary)}`;
    };
    const defaults = {
      tamaFrame: "tamagochi/pou_mori.html",
      extraFrame: "games/index.html",
    };
    Object.keys(defaults).forEach((id) => {
      const frame = document.getElementById(id);
      if (!frame) return;
      try {
        frame.contentWindow?.postMessage(payload, "*");
      } catch {}
      try {
        const win = frame.contentWindow;
        if (win && typeof win.SS_APPLY_THEME === "function") win.SS_APPLY_THEME(primary, secondary);
      } catch {}
      try {
        const doc = frame.contentDocument;
        if (doc) {
          let st = doc.getElementById("ss-theme-inject");
          if (!st) {
            st = doc.createElement("style");
            st.id = "ss-theme-inject";
            (doc.head || doc.documentElement).appendChild(st);
          }
          st.textContent = `:root{--pink:${primary};--green:${secondary};--rm-accent:${primary};--lcd-bg:${secondary};}`;
        }
      } catch {}
      const cur = frame.getAttribute("src") || defaults[id];
      const base = cur.split("?")[0] || defaults[id];
      const next = themedSrc(base);
      const curC1 = decodeURIComponent((cur.match(/[?&]c1=([^&]*)/) || [])[1] || "");
      const curC2 = decodeURIComponent((cur.match(/[?&]c2=([^&]*)/) || [])[1] || "");
      if (forceReload || curC1 !== primary || curC2 !== secondary) {
        if (frame.getAttribute("src") !== next) frame.setAttribute("src", next);
      }
    });
  }

  window.addEventListener("message", (e) => {
    const d = e.data || {};
    if (d.type !== "soft-signal-theme-request") return;
    const st = { ...DEFAULT_STYLE, ...lsGet(STYLE_KEY, DEFAULT_STYLE) };
    try {
      e.source?.postMessage(
        { type: "soft-signal-theme", primary: st.primaryColor, secondary: st.secondaryColor },
        "*"
      );
    } catch {}
  });

  let dynamicManifestUrl = "";
  function updateDynamicManifest(cfg) {
    const shortName = formatShortName(cfg.ownerName);
    const fullName = cfg.ownerName ? `SOFT.SIGNAL // ${shortName}` : "SOFT.SIGNAL // MORI'S";
    const manifest = {
      name: fullName,
      short_name: shortName,
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: cfg.secondaryColor || "#22b3a0",
      theme_color: cfg.primaryColor || "#a98bec",
      icons: [
        { src: "assets/foto/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "assets/foto/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
    };
    try {
      const blob = new Blob([JSON.stringify(manifest)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.getElementById("appManifestLink") || document.querySelector('link[rel="manifest"]');
      if (link) {
        if (dynamicManifestUrl) {
          try {
            URL.revokeObjectURL(dynamicManifestUrl);
          } catch {}
        }
        dynamicManifestUrl = url;
        link.setAttribute("href", url);
      }
    } catch {}
    const apple = document.getElementById("appleAppTitle");
    if (apple) apple.setAttribute("content", shortName);
    const themeMeta = document.getElementById("themeColorMeta");
    if (themeMeta) themeMeta.setAttribute("content", cfg.primaryColor || "#a98bec");
  }

  function paintBackground(bgValue) {
    document.body.style.background = bgValue;
    const lock = document.getElementById("lockScreen");
    if (lock) lock.style.background = bgValue;
  }

  async function resolveBgRef(ref) {
    if (!ref) return "";
    if (!String(ref).startsWith("idb:")) return ref;
    try {
      if (typeof resolveRef === "function") return await resolveRef(ref);
    } catch {}
    return "";
  }

  async function applyStyleConfig(styleCfg) {
    const cfg = { ...DEFAULT_STYLE, ...(styleCfg || {}) };
    const c1 = cfg.primaryColor;
    const c2 = cfg.secondaryColor;
    const root = document.documentElement.style;
    if (c1) {
      root.setProperty("--pink", c1);
      root.setProperty("--rm-accent", c1);
    }
    if (c2) {
      root.setProperty("--green", c2);
      root.setProperty("--lcd-bg", c2);
      root.setProperty("--rm-next-bg", c2);
      root.setProperty("--bg-fallback", c2);
    }
    const brand = formatBrandTitle(cfg.ownerName);
    const titleEl = document.getElementById("siteBrandTitle");
    if (titleEl) titleEl.textContent = brand;
    document.title = brand;
    updateDynamicManifest(cfg);
    applyPetVisibility(cfg.showPetGif !== false);
    applyPetPosition(cfg.petPos || null);
    pushColorsToGameFrames(c1, c2, false);

    if (cfg.bgMode === "color" && c1 && c2) {
      paintBackground(`linear-gradient(135deg, ${c1}, ${c2})`);
      return;
    }
    if (cfg.bgMode === "custom-image" && cfg.bgRef) {
      try {
        const resolved = await resolveBgRef(cfg.bgRef);
        if (resolved) {
          paintBackground(`url("${resolved}") center / cover fixed no-repeat`);
          return;
        }
      } catch {}
    }
    paintBackground(`url("assets/foto/sfondo.jpg") center / cover fixed no-repeat`);
  }

  // ---- PIN personalizzato (opzionale, sostituisce il codice fisso se presente) ----
  function cyrb53Hash(str) {
    let h1 = 0xdeadbeef,
      h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }
  async function computePinHash(salt, pinValue) {
    const payload = `${salt}:${pinValue}`;
    if (window.crypto && window.crypto.subtle && window.isSecureContext !== false) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
    return cyrb53Hash(payload);
  }
  function getSavedPinRecord() {
    const rec = lsGet(PIN_RECORD_KEY, null);
    return rec && typeof rec === "object" && rec.hash && rec.salt ? rec : null;
  }
  async function saveNewPin(pinValue) {
    const salt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const hash = await computePinHash(salt, pinValue);
    return lsSet(PIN_RECORD_KEY, { salt, hash });
  }
  async function verifySavedPin(pinValue) {
    const rec = getSavedPinRecord();
    if (!rec) return false;
    return (await computePinHash(rec.salt, pinValue)) === rec.hash;
  }
  function siteUnlockCode() {
    return String((window.SITE && window.SITE.unlockCode) || "1102");
  }

  // override unlock: accetta PIN personalizzato OPPURE codice sito
  function wireUnlockOverride() {
    const input = document.getElementById("secretCodeInput");
    const btn = document.getElementById("unlockBtn");
    if (!input || !btn) return;

    const doUnlock = async () => {
      const val = input.value.trim();
      const okCustom = await verifySavedPin(val);
      const okFixed = val === siteUnlockCode();
      if (okCustom || okFixed) {
        try {
          sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
          // anche chiave usata da app_mori se diversa
          sessionStorage.setItem("francesca_unlocked_session_v1", "1");
        } catch {}
        document.body.classList.remove("is-locked");
        const lock = document.getElementById("lockScreen");
        if (lock) {
          lock.classList.add("unlocked");
          lock.style.display = "none";
        }
      } else {
        input.value = "";
        input.focus();
        const baka = document.getElementById("bakaFlash");
        if (baka) {
          baka.classList.add("show");
          setTimeout(() => baka.classList.remove("show"), 2000);
        }
      }
    };

    btn.addEventListener("click", (e) => {
      e.stopImmediatePropagation();
      doUnlock();
    }, true);
    input.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter") {
          e.stopImmediatePropagation();
          doUnlock();
        }
      },
      true
    );
  }

  // ---- UI modal ----
  function prefMsgEl() { return document.getElementById("prefMsg"); }

  function openPref() {
    const prefModal = document.getElementById("prefModal");
    if (!prefModal) {
      console.warn("[soft-signal] prefModal non trovato");
      return;
    }
    const st = loadSavedStyle();
    const name = document.getElementById("prefNameInput");
    const c1 = document.getElementById("prefColor1");
    const c2 = document.getElementById("prefColor2");
    const bg = document.getElementById("prefBgMode");
    const pet = document.getElementById("prefShowPetGif");
    if (name) name.value = st.ownerName || "";
    if (c1) c1.value = st.primaryColor || DEFAULT_STYLE.primaryColor;
    if (c2) c2.value = st.secondaryColor || DEFAULT_STYLE.secondaryColor;
    if (bg) bg.value = st.bgMode || "image";
    if (pet) pet.checked = st.showPetGif !== false;
    ["curPinChangeInput", "newPinChangeInput", "confirmPinChangeInput"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const prefMsg = prefMsgEl();
    if (prefMsg) prefMsg.textContent = "";
    const offlineStatus = document.getElementById("offlineStatusText");
    if (offlineStatus && window.SS && SS.offline) {
      SS.offline.count().then((n) => {
        offlineStatus.textContent = n ? `stato cache: ${n} file` : "stato cache: vuota";
      }).catch(() => {});
    }
    prefModal.classList.remove("hidden");
    prefModal.style.display = "flex";
  }
  function closePref() {
    const prefModal = document.getElementById("prefModal");
    if (!prefModal) return;
    prefModal.classList.add("hidden");
    prefModal.style.display = "none";
  }

  function wirePrefUi() {
    const btn = document.getElementById("openPrefBtn");
    if (btn && btn.dataset.ssWired !== "1") {
      btn.dataset.ssWired = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPref();
      });
    }
    const closeBtn = document.getElementById("closePrefModalBtn");
    if (closeBtn && closeBtn.dataset.ssWired !== "1") {
      closeBtn.dataset.ssWired = "1";
      closeBtn.addEventListener("click", (e) => {
        e.preventDefault();
        closePref();
      });
    }
    const modal = document.getElementById("prefModal");
    if (modal && modal.dataset.ssWired !== "1") {
      modal.dataset.ssWired = "1";
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closePref();
      });
    }
  }
  wirePrefUi();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wirePrefUi);
  } else {
    setTimeout(wirePrefUi, 0);
  }

  document.getElementById("saveStylePrefBtn")?.addEventListener("click", async () => {
    const prev = loadSavedStyle();
    const bgMode = document.getElementById("prefBgMode")?.value || "image";
    let bgRef = prev.bgRef || "";
    const file = document.getElementById("prefBgFileInput")?.files?.[0];
    if (file && typeof storeBlob === "function" && typeof fileToImageBlob === "function") {
      try {
        const blob = await fileToImageBlob(file, 1600, 0.85);
        const newRef = await storeBlob("bg", blob);
        bgRef = newRef;
      } catch (err) {
        flash(prefMsgEl(), "errore salvataggio immagine");
        return;
      }
    }
    const showPet = document.getElementById("prefShowPetGif");
    const updated = {
      ownerName: (document.getElementById("prefNameInput")?.value || "").trim(),
      primaryColor: document.getElementById("prefColor1")?.value || DEFAULT_STYLE.primaryColor,
      secondaryColor: document.getElementById("prefColor2")?.value || DEFAULT_STYLE.secondaryColor,
      bgMode,
      bgRef,
      showPetGif: showPet ? !!showPet.checked : true,
      petPos: prev.petPos || null,
    };
    lsSet(STYLE_KEY, updated);
    await applyStyleConfig(updated);
    pushColorsToGameFrames(updated.primaryColor, updated.secondaryColor, true);
    const fi = document.getElementById("prefBgFileInput");
    if (fi) fi.value = "";
    flash(prefMsgEl(), "stile salvato ✓");
  });

  document.getElementById("changePinBtn")?.addEventListener("click", async () => {
    const cur = (document.getElementById("curPinChangeInput")?.value || "").trim();
    const next = (document.getElementById("newPinChangeInput")?.value || "").trim();
    const conf = (document.getElementById("confirmPinChangeInput")?.value || "").trim();
    const hasCustom = !!getSavedPinRecord();
    const curOk = hasCustom ? await verifySavedPin(cur) : cur === siteUnlockCode();
    if (!curOk) return flash(prefMsgEl(), "PIN attuale non valido");
    if (!/^\d{4,6}$/.test(next)) return flash(prefMsgEl(), "il nuovo PIN deve avere 4-6 cifre");
    if (next !== conf) return flash(prefMsgEl(), "i due PIN non coincidono");
    await saveNewPin(next);
    flash(prefMsgEl(), "PIN cambiato ✓");
  });

  document.getElementById("saveOfflineBtn")?.addEventListener("click", async () => {
    const st = document.getElementById("offlineStatusText");
    if (!window.SS || !SS.offline || !SS.offline.supported()) {
      flash(prefMsgEl(), "offline non disponibile qui");
      return;
    }
    try {
      flash(prefMsgEl(), "scarico offline...");
      await SS.offline.save((done, total) => {
        if (st) st.textContent = `scarico... ${Math.round((done / Math.max(1, total)) * 100)}% (${done}/${total})`;
      });
      const n = await SS.offline.count();
      if (st) st.textContent = `salvati: ${n} file ✓`;
      flash(prefMsgEl(), "offline salvato ✓");
    } catch {
      flash(prefMsgEl(), "salvataggio offline non riuscito");
    }
  });
  document.getElementById("clearOfflineBtn")?.addEventListener("click", async () => {
    if (window.SS && SS.offline) await SS.offline.clear();
    try {
      await caches.delete("ss-manuale");
    } catch {}
    flash(prefMsgEl(), "cache offline liberata");
    const st = document.getElementById("offlineStatusText");
    if (st) st.textContent = "stato cache: vuota";
  });

  // backup semplificato (localStorage)
  document.getElementById("exportBackupBtn")?.addEventListener("click", () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (/^(mori_|moris_|nfc_|francesca_|soft_signal_|rm_)/.test(k)) data[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify({ app: "soft-signal-backup", site: (window.SITE && SITE.id) || "mori", ls: data, created: new Date().toISOString() }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `backup-mori-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    flash(prefMsgEl(), "backup esportato ✓");
  });
  document.getElementById("importBackupBtn")?.addEventListener("click", () => {
    document.getElementById("importBackupFile")?.click();
  });
  document.getElementById("importBackupFile")?.addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const ls = data.ls || data;
      Object.entries(ls).forEach(([k, v]) => {
        if (typeof v === "string") localStorage.setItem(k, v);
      });
      flash(prefMsgEl(), "importato ✓ ricarico...");
      setTimeout(() => location.reload(), 900);
    } catch {
      flash(prefMsgEl(), "file backup non valido");
    }
  });

  // boot
  wireUnlockOverride();
  const bootStyle = loadSavedStyle();
  // se non c'è niente di salvato, non forzare i colori (restano quelli del CSS)
  if (localStorage.getItem(STYLE_KEY) || bootStyle.ownerName || bootStyle.petPos || (bootStyle.primaryColor && bootStyle.primaryColor !== DEFAULT_STYLE.primaryColor) || (bootStyle.secondaryColor && bootStyle.secondaryColor !== DEFAULT_STYLE.secondaryColor) || bootStyle.bgMode !== "image" || bootStyle.showPetGif === false) {
    applyStyleConfig(bootStyle);
  } else {
    // solo pet + titolo default, senza toccare i colori del foglio CSS
    applyPetVisibility(true);
    applyPetPosition(null);
    initPetDrag();
  }
  // sempre: drag GIF
  setTimeout(initPetDrag, 50);
})();
