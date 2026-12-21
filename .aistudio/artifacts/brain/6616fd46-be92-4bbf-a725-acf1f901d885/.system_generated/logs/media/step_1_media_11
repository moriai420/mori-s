// DAILY MEME // bottone opzionale: aggiunge un tasto fluttuante che apre il meme in una finestra.
// Per attivarlo basta UNA riga in index.html, prima di </body>:
//   <script src="daily-meme/bottone.js"></script>
// Per toglierlo cancella quella riga (o l'intera cartella daily-meme).
(() => {
  const base = document.currentScript ? document.currentScript.src.replace(/bottone\.js.*$/, "") : "daily-meme/";
  const st = document.createElement("style");
  st.textContent = `
    #dmFab{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:90;font-family:"Space Mono",monospace;font-weight:700;font-size:12px;background:#ff4fa3;color:#fff;border:2px solid #2c2f36;box-shadow:inset 1px 1px 0 #ffffff88,3px 3px 0 #2c2f36;border-radius:6px;padding:10px 12px;cursor:pointer}
    #dmFab:active{transform:translate(1px,1px);box-shadow:none}
    #dmModal{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.72);display:none;align-items:center;justify-content:center;padding:12px}
    #dmModal.open{display:flex}
    #dmModal .box{width:100%;max-width:480px;height:min(92vh,760px);background:#eceee9;border:2px solid #2c2f36;border-radius:8px;box-shadow:4px 4px 0 #000;display:flex;flex-direction:column;overflow:hidden}
    #dmModal .bar{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:#2c2f36;color:#a7f06b;font:700 11px "Space Mono",monospace}
    #dmModal .bar button{font:700 11px "Space Mono",monospace;background:#ff4fa3;color:#fff;border:1px solid #fff;border-radius:4px;padding:3px 8px;cursor:pointer}
    #dmModal iframe{flex:1;border:0;width:100%;background:transparent}`;
  document.head.appendChild(st);

  const fab = document.createElement("button");
  fab.id = "dmFab"; fab.type = "button"; fab.textContent = "☺ DAILY MEME";
  const modal = document.createElement("div");
  modal.id = "dmModal";
  modal.innerHTML = `<div class="box"><div class="bar"><span>DAILY_MEME.JPG</span><button type="button">CHIUDI ✕</button></div><iframe title="Daily meme"></iframe></div>`;
  const frame = modal.querySelector("iframe");
  const close = () => { modal.classList.remove("open"); frame.removeAttribute("src"); };
  fab.addEventListener("click", () => { frame.src = base + "daily-meme.html"; modal.classList.add("open"); });
  modal.querySelector("button").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.body.append(fab, modal);
})();
