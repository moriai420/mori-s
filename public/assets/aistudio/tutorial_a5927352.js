// tutorial.js: tour guidato con frecce. Si apre la prima volta sul dispositivo e dopo il primo setup.
// Tocca lo schermo per andare avanti. Si rilancia con window.SSTour.start() (o dal read-me).
(() => {
  "use strict";
  const KEY = "ss_tour_v1:" + location.pathname;
  const $ = (s) => document.querySelector(s);
  const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const set = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };

  // s = cosa illuminare, tab/box = scheda da aprire, menu = apre il menu della stella
  const STEPS = [
    { t: "★ benvenutə!", d: "ti faccio fare un giro veloce. tocca lo schermo per andare avanti." },
    { s: "#starFab", t: "la stella", d: "toccala per aprire il menu segreto con aura, habits, countdown e items wishlist." },
    { s: '[data-star="aura"]', menu: true, t: "aura", d: "la tua dashboard: ora, mp3, habits, countdown e scorciatoie. con edit sposti o nascondi i riquadri." },
    { s: '[data-star="habits"]', menu: true, t: "habits", d: "le abitudini da spuntare ogni giorno. col + ne aggiungi una e tieni la serie di giorni." },
    { s: '[data-star="countdown"]', menu: true, t: "countdown", d: "quanti giorni mancano a compleanni, viaggi ed eventi, anche con foto." },
    { s: '[data-star="style"]', menu: true, t: "items wishlist", d: "la lista delle cose che desideri: col + ne aggiungi una." },
    { s: "#openPrefBtn", t: "impostazioni", d: "nome, colori, sfondo, PIN e backup: cambi tutto da qui." },
    { s: ".signal-strip .lcd-screen", t: "channel", d: "mostra la sezione aperta e la canzone: toccala per play o pausa." },
    { s: '.tab-btn[data-tab="home"]', tab: "home", t: "home", d: "la tua lettera e le cose del giorno." },
    { s: "#playPauseBtn", tab: "playlist", t: "player mp3", d: "play e pausa; ai lati passi al brano prima o dopo." },
    { s: "#trackPlusBtn", tab: "playlist", t: "aggiungi musica", d: "col + carichi un tuo mp3 con titolo e copertina." },
    { s: "#galleryPlusBtn", tab: "memories", t: "memories", d: "le gallerie foto: toccane una per aprirla. col + ne crei una nuova." },
    { s: ".arcade-switcher", tab: "arcade", t: "games", d: "scegli qui il gioco, poi tocca lo schermo per giocare." },
    { s: "#dyPromptBtn", tab: "diary", t: "spunto", d: "non sai cosa scrivere? questo ti suggerisce una domanda." },
    { s: "#saveDiaryBtn", tab: "diary", t: "salva nota", d: "salva quello che hai scritto nel diario." },
    { s: "#exportDiaryBtn", tab: "diary", t: "esporta", d: "scarica tutto il diario come file di testo." },
    { s: "#dyBlurBtn", tab: "diary", t: "privacy", d: "sfoca il testo se qualcuno sta guardando." },
    { s: '[data-box="todo"]', tab: "box", box: "todo", t: "box: todo", d: "cose da fare e appunti, con data e ora se vuoi." },
    { s: "#todoPlusBtn", tab: "box", box: "todo", t: "nuovo todo", d: "col + aggiungi un’attività alla lista." },
    { s: '[data-box="sites"]', tab: "box", box: "sites", t: "sites", d: "salva i link ai siti che usi di più." },
    { s: '[data-box="places"]', tab: "box", box: "places", t: "luoghi", d: "le mappe e i posti da visitare." },
    { s: '[data-box="suonerie"]', tab: "box", box: "suonerie", t: "suonerie", d: "scegli un audio, tagliane un pezzo e crea la tua suoneria." },
    { s: "#dmFab, #dailyMemeBtn", t: "daily meme", d: "il meme del giorno." },
    { s: "#petGifBox", t: "mascotte", d: "la tua gif: col tasto ✎ la cambi." },
    { s: ".rm-icon", t: "read-me.exe", d: "la guida completa: la rileggi quando vuoi, e da lì puoi rifare questo tour." },
    { t: "fatto! ♥", d: "ora è tutto tuo. buon divertimento." },
  ];

  const css = `
#tour{position:fixed;inset:0;z-index:1000;cursor:pointer;-webkit-tap-highlight-color:transparent}
#tour.dim{background:rgba(10,6,20,.78)}
#tourHole{position:absolute;border:3px dashed var(--pink,#a98bec);border-radius:10px;box-shadow:0 0 0 200vmax rgba(10,6,20,.78);pointer-events:none}
#tourCard{position:absolute;left:50%;transform:translateX(-50%);width:min(330px,calc(100vw - 24px));box-sizing:border-box;padding:12px;background:var(--panel-bg,#eceee9);color:var(--ink,#2a2147);border:2px solid var(--border-dark,#3b2f63);border-radius:10px;box-shadow:inset 1px 1px 0 var(--border-light,#fff),4px 4px 0 var(--border-dark,#3b2f63);font-family:var(--font-title,monospace);font-size:13px;line-height:1.45}
#tourCard b{display:block;font-size:15px;margin-bottom:4px}
#tourCard p{margin:0 0 10px}
.tour-foot{display:flex;justify-content:space-between;align-items:center;gap:8px}
.tour-foot button{font:inherit;font-size:11px;cursor:pointer;padding:6px 10px;background:var(--pink,#a98bec);color:#fff;border:2px solid var(--border-dark,#3b2f63);border-radius:7px}
#tourArrow{position:absolute;font-size:34px;line-height:1;color:var(--pink,#a98bec);text-shadow:2px 2px 0 var(--border-dark,#3b2f63),0 0 10px #fff;pointer-events:none;animation:tourBob .8s ease-in-out infinite alternate}
@keyframes tourBob{to{margin-top:6px}}
@media (prefers-reduced-motion:reduce){#tourArrow{animation:none}}`;

  let root, list, i = 0, startTab;

  const visible = (n) => n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden";
  const openTab = (tab, box) => {
    const b = tab && $(`.tab-nav .tab-btn[data-tab="${tab}"]`);
    if (b && !b.classList.contains("active")) b.click();
    if (box) $(`[data-box="${box}"]`)?.click();
  };
  const menu = (open) => { const m = $("#starMenuPanel"); if (m) m.hidden = !open; };
  const prepare = (step) => { openTab(step.tab, step.box); menu(!!step.menu); };

  function paint(dir = 1) {
    // salta i passi che in questo sito non esistono
    let step, target;
    for (; i >= 0 && i < list.length; i += dir) {
      step = list[i]; prepare(step);
      target = step.s ? $(step.s) : null;
      if (!step.s || visible(target)) break;
    }
    if (i >= list.length) return end();
    if (i < 0) { i = 0; return paint(1); }

    const hole = root.querySelector("#tourHole"), card = root.querySelector("#tourCard"), arrow = root.querySelector("#tourArrow");
    card.querySelector("b").textContent = step.t;
    card.querySelector("p").textContent = step.d;
    card.querySelector("span").textContent = `${i + 1}/${list.length}`;
    root.classList.toggle("dim", !target);
    hole.hidden = arrow.hidden = !target;
    if (!target) { card.style.top = Math.max(12, (innerHeight - card.offsetHeight) / 2) + "px"; return; }

    target.scrollIntoView({ block: "center", behavior: "instant" });
    const r = target.getBoundingClientRect();
    Object.assign(hole.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" });
    const h = card.offsetHeight, below = innerHeight - r.bottom > h + 56;
    const top = below ? r.bottom + 50 : Math.max(12, r.top - h - 50);
    card.style.top = top + "px";
    arrow.textContent = below ? "▲" : "▼";
    arrow.style.left = Math.min(innerWidth - 40, Math.max(8, r.left + r.width / 2 - 16)) + "px";
    arrow.style.top = (below ? r.bottom + 10 : r.top - 46) + "px";
  }

  const go = (d) => { i += d; paint(d); };
  const key = (e) => {
    if (e.key === "Escape") end();
    else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") go(-1);
  };
  const resize = () => paint(1);

  function start() {
    if (root) return;
    $(".rm-overlay:not([hidden]) .rm-head-btns button:last-child")?.click();
    startTab = $(".tab-nav .tab-btn.active")?.dataset.tab;
    list = STEPS; i = 0;
    root = document.createElement("div");
    root.id = "tour";
    root.setAttribute("role", "dialog");
    root.innerHTML = `<div id="tourHole"></div><div id="tourArrow"></div>
      <div id="tourCard"><b></b><p></p><div class="tour-foot">
      <button type="button" data-a="back">◀</button><span></span>
      <button type="button" data-a="skip">salta</button><button type="button" data-a="next">▶</button></div></div>`;
    root.addEventListener("click", (e) => {
      e.stopPropagation();
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (a === "skip") end(); else go(a === "back" ? -1 : 1);
    });
    document.body.appendChild(root);
    document.addEventListener("keydown", key);
    addEventListener("resize", resize);
    paint(1);
  }

  function end() {
    set("1");
    menu(false);
    openTab(startTab);
    document.removeEventListener("keydown", key);
    removeEventListener("resize", resize);
    root?.remove();
    root = null;
    scrollTo(0, 0);
  }

  window.SSTour = { start };
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  // parte quando il sito è sbloccato e l'intro è finita
  function auto() {
    const t = setInterval(() => {
      const lock = $("#lockScreen");
      if (get() === "1") return clearInterval(t);
      if ((lock && !lock.classList.contains("unlocked") && visible(lock)) || document.body.classList.contains("is-locked") || $(".boot")) return;
      clearInterval(t);
      setTimeout(start, 500);
    }, 500);
  }
  // dopo il setup della personalizzazione il tour riparte
  $("#saveSetupBtn")?.addEventListener("click", () => { set(null); auto(); });
  setTimeout(auto, 800);
})();
