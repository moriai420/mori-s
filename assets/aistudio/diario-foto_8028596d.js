// DIARIO // foto nelle note: scelta, riduzione automatica, anteprima, galleria nelle note, zoom al tocco.
(() => {
  const MAX_FOTO = 4;                 // foto per nota
  const MAX_LATO = 1000;              // px del lato lungo dopo la riduzione
  const MAX_FOTO_CHARS = 180000;      // peso massimo di una foto (circa 130 KB)
  const MAX_NOTA_CHARS = 800000;      // peso massimo di tutte le foto di una nota
  let foto = [];

  const st = document.createElement("style");
  st.textContent = `
  .dy-photos{margin:8px 0}
  .dy-photo-preview,.dy-gallery{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .dy-photo-preview:empty{display:none}
  .dy-thumb{position:relative;width:78px;height:78px;border:2px solid #2c2f36;border-radius:6px;overflow:hidden;background:#1c1c1c}
  .dy-thumb img{width:100%;height:100%;object-fit:cover;display:block}
  .dy-thumb button{position:absolute;top:2px;right:2px;width:22px;height:22px;border:1px solid #fff;border-radius:50%;background:#9b79e8;color:#fff;font:700 12px/1 "Space Mono",monospace;cursor:pointer;padding:0}
  .dy-gallery{margin:8px 0}
  .dy-gallery img{width:96px;height:96px;object-fit:cover;border:2px solid #2c2f36;border-radius:6px;cursor:zoom-in;display:block}
  .dy-gallery.uno img{width:100%;max-width:320px;height:auto;max-height:340px;object-fit:contain;background:#1c1c1c}
  .dy-blurred .dy-gallery{filter:blur(14px)}
  .dy-blurred.dy-revealed .dy-gallery{filter:none}
  #dyLightbox{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.88);display:none;align-items:center;justify-content:center;padding:14px}
  #dyLightbox.open{display:flex}
  #dyLightbox img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}
  #dyLightbox button{position:absolute;top:12px;right:12px;font:700 12px "Space Mono",monospace;background:#9b79e8;color:#fff;border:1px solid #fff;border-radius:4px;padding:6px 10px;cursor:pointer}`;
  document.head.appendChild(st);

  const lb = document.createElement("div");
  lb.id = "dyLightbox";
  lb.innerHTML = '<button type="button">CHIUDI ✕</button><img alt="" />';
  const lbImg = lb.querySelector("img");
  lb.addEventListener("click", () => { lb.classList.remove("open"); lbImg.removeAttribute("src"); });
  document.body.appendChild(lb);
  const zoom = (src) => { lbImg.src = src; lb.classList.add("open"); };

  const save = document.getElementById("saveDiaryBtn");
  const actions = save && save.closest(".diary-actions");
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*"; input.multiple = true; input.hidden = true;
  const preview = document.createElement("div");
  preview.className = "dy-photo-preview";
  if (actions) {
    const box = document.createElement("div");
    box.className = "dy-photos";
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "retro-btn"; btn.textContent = "📷 aggiungi foto";
    btn.addEventListener("click", () => input.click());
    box.append(btn, input, preview);
    actions.parentNode.insertBefore(box, actions);
  }

  const size = (arr) => arr.reduce((a, s) => a + s.length, 0);

  function comprimi(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        let lato = MAX_LATO, q = 0.72, out = "";
        for (let i = 0; i < 8; i++) {
          const k = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.naturalWidth * k));
          c.height = Math.max(1, Math.round(img.naturalHeight * k));
          const g = c.getContext("2d");
          g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL("image/jpeg", q);
          if (out.length <= MAX_FOTO_CHARS) break;
          if (q > 0.45) q -= 0.09; else lato = Math.round(lato * 0.8);
        }
        resolve(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("immagine non leggibile")); };
      img.src = url;
    });
  }

  function disegnaAnteprima() {
    preview.innerHTML = "";
    foto.forEach((src, i) => {
      const t = document.createElement("div"); t.className = "dy-thumb";
      const im = document.createElement("img"); im.src = src; im.alt = "";
      const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", "togli foto");
      x.addEventListener("click", () => { foto.splice(i, 1); disegnaAnteprima(); });
      t.append(im, x); preview.appendChild(t);
    });
  }

  input.addEventListener("change", async () => {
    const files = Array.from(input.files || []);
    input.value = "";
    for (const f of files) {
      if (foto.length >= MAX_FOTO) { alert(`Massimo ${MAX_FOTO} foto per nota.`); break; }
      try {
        const d = await comprimi(f);
        if (size(foto) + d.length > MAX_NOTA_CHARS) { alert("Le foto di questa nota sono troppo pesanti: togline una."); break; }
        foto.push(d);
      } catch { alert("Non riesco a leggere questa foto."); }
    }
    disegnaAnteprima();
  });

  // Funzioni chiamate da app_mori.js
  window.dyFotoGet = () => foto.slice();
  window.dyFotoReset = () => { foto = []; disegnaAnteprima(); };
  window.dyFotoLoad = (arr) => { foto = Array.isArray(arr) ? arr.slice() : []; disegnaAnteprima(); };
  window.dyFotoRender = (card, arr) => {
    if (!Array.isArray(arr) || !arr.length) return;
    const g = document.createElement("div");
    g.className = "dy-gallery" + (arr.length === 1 ? " uno" : "");
    arr.forEach((src) => {
      const im = document.createElement("img"); im.src = src; im.alt = "foto della nota"; im.loading = "lazy";
      im.addEventListener("click", (ev) => { ev.stopPropagation(); if (card.classList.contains("dy-blurred") && !card.classList.contains("dy-revealed")) return; zoom(src); });
      g.appendChild(im);
    });
    const body = card.querySelector(".dy-body");
    if (body && body.nextSibling) card.insertBefore(g, body.nextSibling); else card.appendChild(g);
  };
})();