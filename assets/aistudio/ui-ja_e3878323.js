// app_mori UI → Japanese overlays (load AFTER app_mori.js)
// Covers: lock, HOME, MP3, Memories, Games, Diary, BOX, settings, style
(() => {
  "use strict";
  const map = [
    // ── LOCK / ACCESS ──
    ["inserisci codice.", "コードを入力してね。"],
    ["Codice segreto...", "秘密のコード…"],
    ["ENTRA", "入る"],

    // ── TOP BAR / NAV ──
    ["Impostazioni", "設定"],
    ["Sezioni", "セクション"],
    ["Stato segnale", "シグナル状態"],

    // ── HOME / LETTERA ──
    ["apri / chiudi", "開く / 閉じる"],
    ["buon natale mori", "メリークリスマス、mori"],
    ["ti voglio bene, serena☆", "大好きだよ、serena☆"],
    ["Apri il biscotto della fortuna", "フォーチュンクッキーを開く"],

    // ── MP3 / PLAYLIST ──
    ["sicuro????", "本当に？"],
   

    // ── MEMORIES / GALLERIE ──
    ["▣ GALLERIE", "▣ ギャラリー"],
    ["gallery", "ギャラリー"],

  

    // ── DIARY ──
    ["★ preferite", "★ お気に入り"],
    ["privacy", "プライバシー"],
    ["👁 privacy", "👁 プライバシー"],
    ["cerca nel diario", "日記を検索"],
    ["cerca nel diario...", "日記を検索…"],
    ["0 parole", "0 語"],
    [" parole", " 語"],

    // ── BOOT ──
    ["SOFT.SIGNAL v3.0 booting...", "SOFT.SIGNAL v3.0 起動中…"],
    ["carico i ricordi ........ <b>OK</b>", "思い出を読み込み中 …… <b>OK</b>"],
    ["cerco la persona preferita ... <b>trovata ♥</b>", "大好きな人を探しています … <b>見つけた ♥</b>"],
    ["sblocco il portachiavi ... <b>OK</b>", "キーホルダー解除中 … <b>OK</b>"],
    ["tocca per saltare", "タップでスキップ"],

    // ── PREFERENZE / SETTINGS ──
    ["Chiudi", "閉じる"],
    ["CHIUDI", "閉じる"],
    ["CHIUDI ✕", "閉じる ✕"],

    // ── GENERIC ──
    ["Errore", "エラー"],
    ["errore", "エラー"],
    ["eliminato", "削除したよ"],
  ];

  map.sort((a, b) => b[0].length - a[0].length);

  function translateText(t) {
    if (!t || typeof t !== "string") return t;
    let out = t;
    for (const [it, ja] of map) {
      if (out.includes(it)) out = out.split(it).join(ja);
    }
    return out;
  }

  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      const next = translateText(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") return;

    for (const attr of ["placeholder", "aria-label", "title", "alt"]) {
      const v = node.getAttribute?.(attr);
      if (!v) continue;
      const n = translateText(v);
      if (n !== v) node.setAttribute(attr, n);
    }

    if (tag === "OPTION" || tag === "BUTTON" || tag === "LABEL" || tag === "SPAN" || tag === "P" || tag === "H2" || tag === "H3" || tag === "EM" || tag === "SMALL" || tag === "DIV" || tag === "LI") {
      if (node.childNodes.length === 1 && node.childNodes[0].nodeType === 3) {
        walk(node.childNodes[0]);
        return;
      }
    }
    [...node.childNodes].forEach(walk);
  }

  let scheduled = false;
  function apply() {
    scheduled = false;
    walk(document.body);
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(apply);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      apply();
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });
  } else {
    apply();
    new MutationObserver(schedule).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
})();
