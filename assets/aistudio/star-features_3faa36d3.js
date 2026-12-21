// star-features.js — Aura dashboard, Habits, Countdown + diary extras
// Portabile: funziona su tutti i siti soft.signal con style_mori.css
(() => {
  "use strict";

  // ── Storage keys ──────────────────────────────────────────────────────────
  const K = {
    habits:    "soft_signal_habits_v1",
    habitLog:  "soft_signal_habit_log_v1",
    countdown: "soft_signal_countdowns_v1",
    diary:     "soft_signal_diary_entries_v1",
    style:     "soft_signal_style_v1",
    layout:    "soft_signal_home_layout_v1",
    todo:      "soft_signal_todos_v1",
  };

  // ── Utilities ─────────────────────────────────────────────────────────────
  const lsGet = (key, fb) => { try { const v = localStorage.getItem(key); return v == null ? fb : JSON.parse(v); } catch { return fb; } };
  const lsSet = (key, v)  => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
  const el    = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc   = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const daysBetween = (a, b) => Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate()) - new Date(a.getFullYear(),a.getMonth(),a.getDate())) / 86400000);
  const cssVar = (name, fb) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb;

  // ── Labels ────────────────────────────────────────────────────────────────
  const L = {
    aura:      "(◕‿◕) aura",
    habits:    "(•̀ᴗ•́)و habits",
    countdown: "(｀・ω・´) countdown",
    style:     "✦ items wishlist",
  };

  // ── Habit helpers ─────────────────────────────────────────────────────────
  const getHabits   = () => { const h = lsGet(K.habits, []); return Array.isArray(h) ? h : []; };
  const getHabitLog = () => { const l = lsGet(K.habitLog, {}); return l && typeof l === "object" ? l : {}; };
  const isDoneToday = (id) => !!(getHabitLog()[today()] || {})[id];
  const toggleToday = (id) => {
    const log = getHabitLog(), d = today();
    if (!log[d]) log[d] = {};
    log[d][id] = !log[d][id];
    lsSet(K.habitLog, log);
  };
  const streakFor = (id) => {
    const log = getHabitLog();
    let n = 0, d = new Date();
    if (!(log[today()] || {})[id]) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      if ((log[k] || {})[id]) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  };

  // ── Countdown helpers ─────────────────────────────────────────────────────
  const getCountdowns = () => { const c = lsGet(K.countdown, []); return Array.isArray(c) ? c : []; };

  // ── Panel state ───────────────────────────────────────────────────────────
  let currentPanel = null, panelStack = [];

  // ═══════════════════════════════════════════════════════════════════════════
  //  INJECT UI
  // ═══════════════════════════════════════════════════════════════════════════
  function injectUI() {
    if (document.getElementById("starMenu")) return;

    // ── Star button ── inserita PRIMA del titolo, dentro .brand-block ────────
    const starWrap = el("div", "star-menu");
    starWrap.id = "starMenu";
    starWrap.innerHTML = `
      <button type="button" id="starFab" class="star-fab" aria-label="Menu stella" aria-expanded="false">
        <svg class="star-fab-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2l2.9 6.1 6.7.9-4.9 4.7 1.2 6.7L12 17.2 6.1 20.4l1.2-6.7L2.4 9l6.7-.9z"/>
        </svg>
      </button>
      <div id="starMenuPanel" class="star-panel-menu" hidden>
        <button type="button" class="star-panel-item" data-star="aura">${L.aura}</button>
        <button type="button" class="star-panel-item" data-star="habits">${L.habits}</button>
        <button type="button" class="star-panel-item" data-star="countdown">${L.countdown}</button>
        <button type="button" class="star-panel-item" data-star="style">${L.style}</button>
      </div>`;

    // cerca il titolo anche se il sito non ha l'id "siteBrandTitle"
    const title = document.getElementById("siteBrandTitle")
      || document.querySelector(".brand-block .main-title, .top-bar .main-title, .top-bar h1");
    const host  = title ? title.parentElement : document.querySelector(".brand-block, .top-bar");
    if (host) {
      host.insertBefore(starWrap, title || host.firstChild);
    } else {
      document.body.appendChild(starWrap);
    }

    // ── Main overlay ──────────────────────────────────────────────────────────
    const overlay = el("div", "star-overlay star-overlay--hidden");
    overlay.id = "starOverlay";
    overlay.innerHTML = `
      <div class="star-shell">
        <div class="window-header">
          <span class="win-title" id="starPanelTitle">★ EXTRA</span>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" id="starPanelBack" class="retro-btn small-btn" hidden>←</button>
            <button type="button" id="starPanelClose" class="retro-btn small-btn pink-accent">✕</button>
          </div>
        </div>
        <div class="star-body" id="starPanelBody"></div>
      </div>`;
    document.body.appendChild(overlay);

    // footer gif bar (invariato)
    if (!document.getElementById("footerGifBar")) {
      const bar = el("div","footer-gif-bar"); bar.id="footerGifBar"; bar.hidden=true;
      bar.innerHTML=`<img id="footerGifImg" alt=""/>`;
      document.body.appendChild(bar);
    }
  }

  // ── Footer gif (invariato) ─────────────────────────────────────────────────
  function applyFooterGif() {
    const st  = lsGet(K.style, {}) || {};
    const bar = document.getElementById("footerGifBar");
    const img = document.getElementById("footerGifImg");
    if (!bar || !img) return;
    const url  = String(st.footerGifUrl || "").trim();
    const show = st.showFooterGif !== false && !!url;
    if (!show) { bar.hidden=true; img.removeAttribute("src"); document.body.classList.remove("has-footer-gif"); return; }
    img.onload  = () => { bar.hidden=false; document.body.classList.add("has-footer-gif"); };
    img.onerror = () => { bar.hidden=true;  document.body.classList.remove("has-footer-gif"); };
    if (img.getAttribute("src") !== url) img.src = url;
    else { bar.hidden=false; document.body.classList.add("has-footer-gif"); }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  HABITS PANEL
  // ═══════════════════════════════════════════════════════════════════════════
  const HABIT_SUGG = [
    { name:"Drink water",        emoji:"(￣▽￣)ノ" },
    { name:"Read",               emoji:"(｀・ω・´)" },
    { name:"Move / sport",       emoji:"(ง•̀•́)ง" },
    { name:"Skincare",           emoji:"(◕‿◕)" },
    { name:"Meditate",           emoji:"( ˘▾˘)" },
    { name:"Write in diary",     emoji:"(✍️·_·)" },
    { name:"Sleep before 11pm",  emoji:"(∪｡∪)zzz" },
    { name:"No social 1h",       emoji:"(¬_¬)" },
    { name:"3 things grateful",  emoji:"q(≧▽≦q)" },
    { name:"Walk outside",       emoji:"(〜￣▽￣)〜" },
  ];

  function renderHabitsPanel(body) {
    body.innerHTML = "";
    const head = el("div","add-bar");
    head.innerHTML = `<div><h3 class="box-title" style="margin:0">${L.habits}</h3>
      <span class="helper-text" style="margin:0">check daily · build your streak</span></div>`;
    const plusBtn = el("button","plus-btn"); plusBtn.type="button"; plusBtn.textContent="+";
    head.appendChild(plusBtn); body.appendChild(head);

    const addPanel = el("div","add-panel"); addPanel.hidden=true;
    addPanel.innerHTML=`
      <div class="add-panel-title">+ NEW HABIT</div>
      <input type="text" id="hNameInput" class="retro-select" maxlength="40" placeholder="habit name…"/>
      <p class="helper-text" style="margin:0">or pick one:</p>
      <div class="star-chips" id="hSugg"></div>
      <button type="button" id="hAddBtn" class="retro-btn green-accent">+ ADD</button>
      <p id="hMsg" class="form-msg" role="status"></p>`;
    body.appendChild(addPanel);

    const list = el("div","habit-list"); body.appendChild(list);

    HABIT_SUGG.forEach(s => {
      const c=el("button","star-chip"); c.type="button"; c.textContent=`${s.emoji} ${s.name}`;
      c.addEventListener("click",()=>{ const i=addPanel.querySelector("#hNameInput"); if(i) i.value=`${s.emoji} ${s.name}`; i?.focus(); });
      addPanel.querySelector("#hSugg").appendChild(c);
    });

    const paint = () => {
      list.innerHTML="";
      const all=getHabits();
      if(!all.length){ list.appendChild(el("p","helper-text","no habits yet.")); return; }
      all.forEach((h,idx)=>{
        const done=isDoneToday(h.id), st=streakFor(h.id);
        const row=el("div",`habit-item${done?" done":""}`);
        const chk=el("button",`habit-check${done?" on":""}`); chk.type="button"; chk.textContent=done?"✓":"";
        chk.addEventListener("click",()=>{ toggleToday(h.id); paint(); });
        const main=el("div","habit-main");
        const t=el("div","habit-title"); t.textContent=`${h.emoji?h.emoji+" ":""}${h.name}`;
        const m=el("div","habit-meta"); m.textContent=st>0?`(•̀ᴗ•́)و ${st} day streak`:"start your streak today";
        main.append(t,m);
        const del=el("button","delete-note-btn"); del.type="button"; del.textContent="✕";
        del.addEventListener("click",()=>{ lsSet(K.habits,getHabits().filter((_,i)=>i!==idx)); paint(); });
        row.append(chk,main,del); list.appendChild(row);
      });
    };

    plusBtn.addEventListener("click",()=>{
      const open=addPanel.hidden; addPanel.hidden=!open;
      plusBtn.classList.toggle("open",open);
      if(open) addPanel.querySelector("#hNameInput")?.focus();
    });
    addPanel.querySelector("#hAddBtn").addEventListener("click",()=>{
      const inp=addPanel.querySelector("#hNameInput");
      const raw=(inp?.value||"").trim(), msg=addPanel.querySelector("#hMsg");
      // il kaomoji si salva a parte, così non compare due volte nella lista
      const picked=HABIT_SUGG.find(s=>raw.startsWith(s.emoji));
      const name=picked?raw.slice(picked.emoji.length).trim():raw;
      if(!name){ if(msg) msg.textContent="type a name first."; return; }
      const match=picked||HABIT_SUGG.find(s=>s.name.toLowerCase()===name.toLowerCase());
      lsSet(K.habits,[...getHabits(),{ id:`hb_${Date.now().toString(36)}`, name, emoji:match?match.emoji:"✓" }]);
      if(inp) inp.value="";
      if(msg) msg.textContent="added ✓";
      paint();
    });
    paint();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  COUNTDOWN PANEL
  // ═══════════════════════════════════════════════════════════════════════════
  const CD_SUGG = [
    { title:"Birthday",       emoji:"(* ^ ω ^)" },
    { title:"Trip",           emoji:"(≧∇≦)/" },
    { title:"Exam",           emoji:"(；一_一)" },
    { title:"Anniversary",    emoji:"(♥ω♥*)" },
    { title:"School start",   emoji:"(•̀ᴗ•́)و" },
    { title:"Concert",        emoji:"(ﾉ◕ヮ◕)ﾉ*:･ﾟ" },
    { title:"Special event",  emoji:"q(≧▽≦q)" },
    { title:"End of chapter", emoji:"(｡•́︿•̀｡)" },
  ];

  function renderCountdownPanel(body) {
    body.innerHTML=""; let editId=null;
    const head=el("div","add-bar");
    head.innerHTML=`<div><h3 class="box-title" style="margin:0">${L.countdown}</h3>
      <span class="helper-text" style="margin:0">days left until what matters</span></div>`;
    const plusBtn=el("button","plus-btn"); plusBtn.type="button"; plusBtn.textContent="+";
    head.appendChild(plusBtn); body.appendChild(head);

    const addPanel=el("div","add-panel"); addPanel.hidden=true;
    addPanel.innerHTML=`
      <div class="add-panel-title" id="cdFormTitle">+ NEW COUNTDOWN</div>
      <input type="text" id="cdTitle" class="retro-select" maxlength="48" placeholder="name…"/>
      <label class="helper-text" style="margin:0">date<input type="date" id="cdDate" class="retro-select" style="width:100%;margin-top:4px"/></label>
      <label class="helper-text" style="margin:0">kaomoji / emoji<input type="text" id="cdEmoji" class="retro-select" maxlength="8" placeholder="(* ^ ω ^)" style="width:100%;margin-top:4px"/></label>
      <label class="helper-text" style="margin:0">photo URL<input type="url" id="cdPhoto" class="retro-select" placeholder="https://…" style="width:100%;margin-top:4px"/></label>
      <input type="file" id="cdFile" accept="image/*" class="retro-select"/>
      <p class="helper-text" style="margin:0">quick:</p>
      <div class="star-chips" id="cdSugg"></div>
      <div style="display:flex;gap:8px;margin-top:6px">
        <button type="button" id="cdAddBtn" class="retro-btn green-accent">+ ADD</button>
        <button type="button" id="cdCancelBtn" class="retro-btn" hidden>cancel</button>
      </div>
      <p id="cdMsg" class="form-msg" role="status"></p>`;
    body.appendChild(addPanel);
    const list=el("div","cd-list"); body.appendChild(list);

    CD_SUGG.forEach(s=>{
      const c=el("button","star-chip"); c.type="button"; c.textContent=`${s.emoji} ${s.title}`;
      c.addEventListener("click",()=>{
        const t=addPanel.querySelector("#cdTitle"), e=addPanel.querySelector("#cdEmoji");
        if(t) t.value=s.title; if(e) e.value=s.emoji; t?.focus();
      });
      addPanel.querySelector("#cdSugg").appendChild(c);
    });

    const reset=()=>{
      editId=null;
      addPanel.querySelector("#cdFormTitle").textContent="+ NEW COUNTDOWN";
      addPanel.querySelector("#cdAddBtn").textContent="+ ADD";
      addPanel.querySelector("#cdCancelBtn").hidden=true;
      ["#cdTitle","#cdDate","#cdEmoji","#cdPhoto"].forEach(s=>{ const n=addPanel.querySelector(s); if(n) n.value=""; });
      const f=addPanel.querySelector("#cdFile"); if(f) f.value="";
    };
    const openForm=(item)=>{
      addPanel.hidden=false; plusBtn.classList.add("open");
      if(!item){ reset(); addPanel.querySelector("#cdTitle")?.focus(); return; }
      editId=item.id;
      addPanel.querySelector("#cdFormTitle").textContent="✎ EDIT";
      addPanel.querySelector("#cdAddBtn").textContent="SAVE";
      addPanel.querySelector("#cdCancelBtn").hidden=false;
      const t=addPanel.querySelector("#cdTitle"), d=addPanel.querySelector("#cdDate"),
            e=addPanel.querySelector("#cdEmoji"), p=addPanel.querySelector("#cdPhoto");
      if(t) t.value=item.title||""; if(d) d.value=item.date||"";
      if(e) e.value=item.emoji||""; if(p) p.value=(item.photo&&!item.photo.startsWith("data:"))?item.photo:"";
      t?.focus();
    };

    const paint=()=>{
      list.innerHTML="";
      const items=getCountdowns().slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
      if(!items.length){ list.appendChild(el("p","helper-text","no countdowns yet.")); return; }
      const now=new Date();
      items.forEach(item=>{
        const target=new Date(item.date+"T12:00:00"), days=daysBetween(now,target);
        const label=days>1?`${days} days`:days===1?"tomorrow!":days===0?"today! ✦":`${Math.abs(days)} days ago`;
        const card=el("div","cd-card");
        if(item.photo){ const img=el("img","cd-photo"); img.src=item.photo; img.alt=""; card.appendChild(img); }
        else if(item.emoji){ const em=el("div","cd-emoji"); em.textContent=item.emoji; card.appendChild(em); }
        const dEl=el("div",`cd-days${days<0?" past":days===0?" today":""}`); dEl.textContent=label;
        const main=el("div","cd-main");
        const tEl=el("div","cd-title"); tEl.textContent=item.title||"";
        const dteEl=el("div","cd-date"); dteEl.textContent=new Date(item.date+"T12:00:00").toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"long",year:"numeric"});
        main.append(tEl,dteEl); card.append(dEl,main);
        const acts=el("div","cd-acts");
        const eBtn=el("button","dy-link"); eBtn.type="button"; eBtn.textContent="edit";
        eBtn.addEventListener("click",(ev)=>{ ev.stopPropagation(); openForm(item); });
        const dBtn=el("button","delete-note-btn"); dBtn.type="button"; dBtn.textContent="✕";
        dBtn.addEventListener("click",(ev)=>{ ev.stopPropagation(); lsSet(K.countdown,getCountdowns().filter(x=>x.id!==item.id)); if(editId===item.id) reset(); paint(); });
        acts.append(eBtn,dBtn); card.appendChild(acts); list.appendChild(card);
      });
    };

    plusBtn.addEventListener("click",()=>{
      if(!addPanel.hidden&&!editId){ addPanel.hidden=true; plusBtn.classList.remove("open"); return; }
      openForm(null);
    });
    addPanel.querySelector("#cdCancelBtn").addEventListener("click",()=>{ reset(); addPanel.hidden=true; plusBtn.classList.remove("open"); });
    addPanel.querySelector("#cdAddBtn").addEventListener("click",async()=>{
      const title=(addPanel.querySelector("#cdTitle")?.value||"").trim();
      const date=addPanel.querySelector("#cdDate")?.value||"";
      let emoji=(addPanel.querySelector("#cdEmoji")?.value||"").trim();
      let photo=(addPanel.querySelector("#cdPhoto")?.value||"").trim();
      const file=addPanel.querySelector("#cdFile")?.files?.[0];
      const msg=addPanel.querySelector("#cdMsg");
      if(!title){ if(msg) msg.textContent="enter a name."; return; }
      if(!date){  if(msg) msg.textContent="pick a date.";  return; }
      if(file){ try{ const r=new FileReader(); photo=await new Promise((res,rej)=>{ r.onload=()=>res(String(r.result||"")); r.onerror=rej; r.readAsDataURL(file); }); }catch{ if(msg) msg.textContent="can't read photo."; return; } }
      if(!emoji&&!photo){ const m=CD_SUGG.find(s=>s.title.toLowerCase()===title.toLowerCase()); emoji=m?m.emoji:"⏱"; }
      const all=getCountdowns();
      if(editId){
        const i=all.findIndex(x=>x.id===editId);
        if(i>=0){ const p=all[i]; all[i]={...p,title,date,emoji:emoji||p.emoji||"",photo:photo||(file?"":p.photo||"")}; }
        if(msg) msg.textContent="updated ✓";
      } else {
        all.push({ id:`cd_${Date.now().toString(36)}`, title, date, emoji, photo:photo||"" });
        if(msg) msg.textContent="added ✓";
      }
      lsSet(K.countdown,all); reset(); addPanel.hidden=true; plusBtn.classList.remove("open"); paint();
    });
    paint();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  AURA DASHBOARD
  // ═══════════════════════════════════════════════════════════════════════════
  // Widget disponibili (todo/mood/diary rimossi)
  const WIDGETS_DEFAULT = ["player","habits","countdown","quick"];

  function getLayout() {
    const saved=lsGet(K.layout,null);
    if(!saved||typeof saved!=="object") return { order:[...WIDGETS_DEFAULT], hidden:[] };
    const order=(Array.isArray(saved.order)?saved.order:[]).filter(x=>WIDGETS_DEFAULT.includes(x));
    WIDGETS_DEFAULT.forEach(id=>{ if(!order.includes(id)) order.push(id); });
    return { order, hidden:(Array.isArray(saved.hidden)?saved.hidden:[]).filter(x=>WIDGETS_DEFAULT.includes(x)) };
  }
  function saveLayout(l) { lsSet(K.layout,{ order:l.order, hidden:l.hidden }); }

  // Player singleton — evita il bug di edit mode (listener audio non si ricostruiscono)
  let _player = null;

  function buildPlayer() {
    const audio   = document.getElementById("audioPlayer");
    const playing = !!(audio && !audio.paused && !audio.ended && audio.src);

    if (_player && document.body.contains(_player)) {
      // aggiorna solo l'UI visiva, non ricrea i listener
      _syncPlayer(_player, audio);
      return _player;
    }

    const p = el("div","aw-player"); p.dataset.widget="player";
    p.innerHTML = `
      <div class="aw-cover-wrap">
        <img id="awCover" class="aw-cover" src="${esc(document.getElementById("mp3Cover")?.src||"assets/foto/cover1.gif")}" alt="cover" onerror="this.style.opacity=.3"/>
        <div class="aw-cover-spin${playing?" active":""}"></div>
      </div>
      <div class="aw-meta">
        <div class="aw-title" id="awTitle">${esc(document.getElementById("mp3Title")?.textContent||"select a track")}</div>
        <div class="aw-artist" id="awArtist">${esc(document.getElementById("mp3Artist")?.textContent||"soft.signal")}</div>
        <div class="aw-progress">
          <input type="range" id="awSeek" class="aw-seek" min="0" max="100" value="0" step="0.1"/>
          <div class="aw-times"><span id="awCur">0:00</span><span id="awDur">0:00</span></div>
        </div>
        <div class="aw-controls">
          <button type="button" class="retro-btn aw-btn" id="awPrev" aria-label="Precedente">⏮</button>
          <button type="button" class="retro-btn aw-btn aw-btn-play" id="awPlay" aria-label="Play/Pause">${playing?"⏸":"▶"}</button>
          <button type="button" class="retro-btn aw-btn" id="awNext" aria-label="Successivo">⏭</button>
        </div>
      </div>`;

    const fmt = s => { if(!Number.isFinite(s)||s<0) return "0:00"; return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`; };

    function syncUI() { _syncPlayer(p, audio); }
    function syncSeek() {
      const seek=p.querySelector("#awSeek"), cur=p.querySelector("#awCur"), dur=p.querySelector("#awDur");
      if(!audio||!seek) return;
      if(dur) dur.textContent=fmt(audio.duration);
      if(cur) cur.textContent=fmt(audio.currentTime);
      if(Number.isFinite(audio.duration)&&audio.duration>0){
        seek.max=String(audio.duration);
        if(document.activeElement!==seek) seek.value=String(audio.currentTime||0);
      }
    }

    p.querySelector("#awPlay").addEventListener("click", async()=>{
      if(!audio) return;
      audio.paused ? (await audio.play().catch(()=>{})) : audio.pause();
      syncUI();
    });
    p.querySelector("#awPrev").addEventListener("click",()=>{ document.getElementById("prevTrackBtn")?.click(); setTimeout(syncUI,80); });
    p.querySelector("#awNext").addEventListener("click",()=>{ document.getElementById("nextTrackBtn")?.click(); setTimeout(syncUI,80); });
    const seek=p.querySelector("#awSeek");
    seek?.addEventListener("input",()=>{ if(audio&&Number.isFinite(audio.duration)) audio.currentTime=parseFloat(seek.value)||0; });

    if(audio){
      const handlers={ timeupdate:syncSeek, loadedmetadata:syncSeek, play:syncUI, pause:syncUI };
      Object.entries(handlers).forEach(([ev,fn])=>audio.addEventListener(ev,fn));
      // pulizia quando il player viene rimosso dal DOM
      new MutationObserver((_,obs)=>{
        if(!document.body.contains(p)){ Object.entries(handlers).forEach(([ev,fn])=>audio.removeEventListener(ev,fn)); obs.disconnect(); _player=null; }
      }).observe(document.body,{childList:true,subtree:true});
    }
    syncSeek(); syncUI();
    _player = p;
    return p;
  }

  function _syncPlayer(p, audio) {
    const cover  = p.querySelector("#awCover");
    const tEl    = p.querySelector("#awTitle");
    const aEl    = p.querySelector("#awArtist");
    const playBtn= p.querySelector("#awPlay");
    const spin   = p.querySelector(".aw-cover-spin");
    const srcCover=document.getElementById("mp3Cover")?.src;
    if(cover&&srcCover) cover.src=srcCover;
    if(tEl)  tEl.textContent  = document.getElementById("mp3Title")?.textContent||"select a track";
    if(aEl)  aEl.textContent  = document.getElementById("mp3Artist")?.textContent||"soft.signal";
    const playing = !!(audio&&!audio.paused&&!audio.ended&&audio.src);
    if(playBtn) playBtn.textContent = playing?"⏸":"▶";
    if(spin) spin.classList.toggle("active", playing);
  }

  function buildHabits() {
    const habits=getHabits(), done=habits.filter(h=>isDoneToday(h.id)).length;
    const pct=habits.length?Math.round((done/habits.length)*100):0;
    const c=el("div","aw-tile aw-tile-habits"); c.dataset.widget="habits";
    c.innerHTML=`
      <div class="aw-tile-top">
        <span class="aw-tile-label">${L.habits}</span>
        <button type="button" class="retro-btn small-btn" data-go="habits">open</button>
      </div>
      <div class="aw-habit-body">
        <svg class="aw-ring" viewBox="0 0 36 36" aria-hidden="true">
          <path class="aw-ring-bg" d="M18 2.08 a16 16 0 0 1 0 31.84 a16 16 0 0 1 0-31.84"/>
          <path class="aw-ring-fg" stroke-dasharray="${pct},100" d="M18 2.08 a16 16 0 0 1 0 31.84 a16 16 0 0 1 0-31.84"/>
          <text x="18" y="21" class="aw-ring-txt">${done}/${habits.length}</text>
        </svg>
        <div class="aw-hchips" id="awHChips"></div>
      </div>`;
    const chips=c.querySelector("#awHChips");
    if(!habits.length){ chips.appendChild(el("p","helper-text","tap + in habits")); }
    else { habits.slice(0,5).forEach(h=>{ const b=el("button",`aw-hchip${isDoneToday(h.id)?" on":""}`); b.type="button"; b.textContent=`${h.emoji||"✓"} ${h.name}`; b.addEventListener("click",()=>{ toggleToday(h.id); openPanel("aura",{replace:true}); }); chips.appendChild(b); }); }
    c.querySelector("[data-go=habits]")?.addEventListener("click",()=>openPanel("habits"));
    return c;
  }

  function buildCountdown() {
    const items=getCountdowns().slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
    const now=new Date(), next=items.find(it=>daysBetween(now,new Date(it.date+"T12:00:00"))>=0)||items[0];
    const c=el("div","aw-tile aw-tile-cd"); c.dataset.widget="countdown";
    if(!next){
      c.innerHTML=`<div class="aw-tile-top"><span class="aw-tile-label">${L.countdown}</span><button type="button" class="retro-btn small-btn" data-go="countdown">open</button></div><p class="helper-text" style="margin:0">no countdowns · <button class="dy-link" data-go="countdown" type="button">add</button></p>`;
    } else {
      const days=daysBetween(now,new Date(next.date+"T12:00:00"));
      const label=days>1?`${days} days`:days===1?"tomorrow":days===0?"today!!":`${Math.abs(days)} ago`;
      const media=next.photo?`<img class="aw-cd-photo" src="${esc(next.photo)}" alt=""/>`:`<div class="aw-cd-emoji">${esc(next.emoji||"⏱")}</div>`;
      c.innerHTML=`
        <div class="aw-tile-top"><span class="aw-tile-label">${L.countdown}</span><button type="button" class="retro-btn small-btn" data-go="countdown">all</button></div>
        <div class="aw-cd-focus">${media}<div class="aw-cd-num">${label}</div><div class="aw-cd-name">${esc(next.title||"")}</div></div>`;
    }
    c.querySelectorAll("[data-go=countdown]").forEach(b=>b.addEventListener("click",()=>openPanel("countdown")));
    return c;
  }

  function buildQuick() {
    const c=el("div","aw-tile aw-tile-quick aw-full"); c.dataset.widget="quick";
    c.innerHTML=`<div class="aw-tile-label">shortcuts</div><div class="aw-quick-row"></div>`;
    const row=c.querySelector(".aw-quick-row");
    [["♫","MP3","playlist"],["▣","Photos","memories"],["XD","Games","arcade"],["✎","Diary","diary"],["✉","Box","box"]].forEach(([icon,t,tab])=>{
      const b=el("button","retro-btn aw-quick-btn"); b.type="button";
      b.innerHTML=`<span style="font-size:16px">${icon}</span><small>${t}</small>`;
      b.addEventListener("click",()=>{ closePanel(); document.querySelector(`.tab-nav .tab-btn[data-tab="${tab}"]`)?.click(); });
      row.appendChild(b);
    });
    return c;
  }

  const BUILDERS = { player:buildPlayer, habits:buildHabits, countdown:buildCountdown, quick:buildQuick };

  function renderAura(body) {
    body.innerHTML="";
    try {
      const layout=getLayout();
      let editMode=false;

      // ── Hero ───────────────────────────────────────────────────────────────
      const st=lsGet(K.style,{})||{}, name=(st.ownerName||"").trim();
      const hour=new Date().getHours();
      const greet=hour<12?"good morning":hour<18?"good afternoon":"good evening";
      // sempre i colori di QUESTO sito (quelli scelti dall'utente, se li ha cambiati)
      const heroBg=st.homeHeroColor==="secondary" ? "var(--green)" : "var(--pink)";

      const hero=el("div","aw-hero");
      hero.style.background=heroBg;
      const now=new Date();
      hero.innerHTML=`
        <div class="aw-hero-top">
          <div>
            <div class="aw-greet">${greet}${name?`, ${esc(name)}`:""}</div>
            <div class="aw-date">${now.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})}</div>
          </div>
          <button type="button" class="retro-btn small-btn aw-edit-btn" id="awEditToggle">edit</button>
        </div>
        <div class="aw-clock" id="awClock"></div>
        <div class="aw-color-row" id="awColorRow">
          <span class="aw-color-label">color</span>
          <button type="button" class="aw-swatch${st.homeHeroColor!=="secondary"?" on":""}" data-pick="primary" style="background:var(--pink)"></button>
          <button type="button" class="aw-swatch${st.homeHeroColor==="secondary"?" on":""}" data-pick="secondary" style="background:var(--green)"></button>
        </div>`;
      body.appendChild(hero);

      // color picker
      hero.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{
        lsSet(K.style,{...lsGet(K.style,{}),homeHeroColor:b.getAttribute("data-pick")});
        openPanel("aura",{replace:true});
      }));

      // orologio
      const clockEl=hero.querySelector("#awClock");
      const tick=()=>{ if(clockEl) clockEl.textContent=new Date().toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"}); };
      tick();
      const timer=setInterval(()=>{ if(!document.getElementById("awClock")){ clearInterval(timer); return; } tick(); },1000);

      // ── Grid ───────────────────────────────────────────────────────────────
      const grid=el("div","aw-grid"); grid.id="awGrid";

      const paint=()=>{
        // stacca player senza distruggerlo
        if(_player && _player.parentNode===grid) grid.removeChild(_player);
        grid.innerHTML="";
        const vis=layout.order.filter(id=>!layout.hidden.includes(id));
        const hid=layout.order.filter(id=>layout.hidden.includes(id));
        vis.forEach((id,idx)=>{
          const build=BUILDERS[id]; if(!build) return;
          const node=build();
          if(editMode){
            node.classList.add("aw-editing");
            const bar=el("div","aw-edit-bar");
            bar.innerHTML=`
              <button type="button" class="retro-btn small-btn" data-act="up"  ${idx===0?"disabled":""}>↑</button>
              <button type="button" class="retro-btn small-btn" data-act="down"${idx===vis.length-1?"disabled":""}>↓</button>
              <button type="button" class="retro-btn small-btn" data-act="hide">✕</button>`;
            bar.querySelectorAll("[data-act]").forEach(b=>b.addEventListener("click",e=>{
              e.stopPropagation();
              const act=b.getAttribute("data-act"), ord=layout.order.slice();
              const v=ord.filter(x=>!layout.hidden.includes(x));
              if(act==="hide"){ if(!layout.hidden.includes(id)) layout.hidden.push(id); saveLayout(layout); paint(); return; }
              const vi=v.indexOf(id), swap=act==="up"?v[vi-1]:v[vi+1]; if(!swap) return;
              const ia=ord.indexOf(id), ib=ord.indexOf(swap); if(ia<0||ib<0) return;
              ord[ia]=swap; ord[ib]=id; layout.order=ord; saveLayout(layout); paint();
            }));
            node.insertBefore(bar,node.firstChild);
          }
          grid.appendChild(node);
        });
        if(editMode && hid.length){
          const box=el("div","aw-hidden-box aw-full");
          box.innerHTML=`<div class="aw-tile-label">hidden · tap to restore</div><div class="aw-hidden-row"></div>`;
          hid.forEach(id=>{
            const b=el("button","retro-btn small-btn"); b.type="button"; b.textContent=id;
            b.addEventListener("click",()=>{ layout.hidden=layout.hidden.filter(x=>x!==id); saveLayout(layout); paint(); });
            box.querySelector(".aw-hidden-row").appendChild(b);
          });
          grid.appendChild(box);
        }
      };
      paint();
      body.appendChild(grid);

      hero.querySelector("#awEditToggle").addEventListener("click",()=>{
        editMode=!editMode;
        hero.querySelector("#awEditToggle").textContent=editMode?"done":"edit";
        // mostra/nasconde color row solo in edit mode
        const cr=document.getElementById("awColorRow");
        if(cr) cr.style.display=editMode?"flex":"none";
        paint();
      });
      // color row nascosta di default
      const cr=document.getElementById("awColorRow"); if(cr) cr.style.display="none";

    } catch(err) {
      console.error("renderAura",err);
      body.innerHTML=`<div class="aw-hero"><div class="aw-greet">aura</div><p class="helper-text">something went wrong — try reopening ★</p></div>`;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PANEL OPEN / CLOSE
  // ═══════════════════════════════════════════════════════════════════════════
  function openPanel(which, opts={}) {
    const overlay=document.getElementById("starOverlay");
    const body=document.getElementById("starPanelBody");
    const titleEl=document.getElementById("starPanelTitle");
    if(!overlay||!body) return;
    if(!opts.replace && currentPanel && currentPanel!==which) panelStack.push(currentPanel);
    if(opts.replace) panelStack=[];
    currentPanel=which;
    overlay.classList.remove("star-overlay--hidden");
    document.body.classList.add("star-panel-open");
    const menuPanel=document.getElementById("starMenuPanel");
    const fab=document.getElementById("starFab");
    if(menuPanel) menuPanel.hidden=true;
    if(fab){ fab.setAttribute("aria-expanded","false"); fab.classList.remove("open"); }
    const back=document.getElementById("starPanelBack");
    if(back) back.hidden=panelStack.length===0;
    if(titleEl) titleEl.textContent=which==="aura"?L.aura:which==="habits"?L.habits:which==="countdown"?L.countdown:"★";
    body.innerHTML="";
    if(which==="aura")       renderAura(body);
    else if(which==="habits")    renderHabitsPanel(body);
    else if(which==="countdown") renderCountdownPanel(body);
    body.scrollTop=0;
  }

  function closePanel() {
    const overlay=document.getElementById("starOverlay");
    if(overlay) overlay.classList.add("star-overlay--hidden");
    document.body.classList.remove("star-panel-open");
    currentPanel=null; panelStack=[];
    const back=document.getElementById("starPanelBack");
    if(back) back.hidden=true;
  }

  function goBack() {
    const prev=panelStack.pop();
    if(prev){ const keep=panelStack.slice(); openPanel(prev,{replace:true}); panelStack=keep; const back=document.getElementById("starPanelBack"); if(back) back.hidden=panelStack.length===0; }
    else closePanel();
  }

  function openStylePopup() {
    // la wishlist è un pannello senza scheda nel menu in alto: lo attivo a mano
    // alcuni siti tengono la wishlist dentro BOX
    const inBox=document.querySelector('#tab-box [data-box="style"]');
    if(inBox){ closePanel(); document.querySelector('.tab-nav .tab-btn[data-tab="box"]')?.click(); inBox.click(); inBox.scrollIntoView({block:"start"}); return; }
    const wish=document.getElementById("tab-style");
    if(wish){
      closePanel();
      document.querySelectorAll("main.viewport .panel").forEach(x=>x.classList.toggle("active",x===wish));
      document.querySelectorAll(".tab-nav .tab-btn").forEach(b=>{ b.classList.remove("active"); b.setAttribute("aria-selected","false"); });
      document.getElementById("box-style")?.classList.add("active");
      // la finestra va direttamente dentro <main> e viene mostrata anche se il CSS la nasconde
      const main=document.querySelector("main.viewport");
      if(main && wish.parentElement!==main) main.appendChild(wish);
      const forced=[wish,document.getElementById("box-style")].filter(Boolean);
      forced.forEach(n=>{ n.hidden=false; n.style.setProperty("display","block","important"); n.style.setProperty("visibility","visible","important"); n.style.setProperty("opacity","1","important"); });
      // cambiando scheda torna nascosta
      document.querySelector(".tab-nav")?.addEventListener("click",()=>{ wish.classList.remove("active"); forced.forEach(n=>["display","visibility","opacity"].forEach(p=>n.style.removeProperty(p))); },{once:true});
      const ch=document.getElementById("activeChannelName"); if(ch) ch.textContent="ITEMS_WISHLIST.DIR";
      wish.scrollIntoView({block:"start"});
      return;
    }
    const p=document.getElementById("stylePopup");
    if(p){ p.classList.add("open"); p.querySelector("#styleCloseBtn")?.focus(); return; }
    document.getElementById("styleFab")?.click();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  DIARY EXTRAS (invariati)
  // ═══════════════════════════════════════════════════════════════════════════
  function enhanceDiary() {
    // stessa chiave usata dall'app.js del sito
    const diaryKey=()=>{ try{ return DIARY_KEY; }catch{ return "nfc_private_diary_v1"; } };
    const readDiary=()=>{ try{ const p=JSON.parse(localStorage.getItem(diaryKey())||"[]"); return Array.isArray(p)?p:[]; }catch{ return []; } };
    const cardEntry=card=>{ const title=card.querySelector(".dy-title")?.textContent||"", text=card.querySelector(".dy-body")?.textContent||""; return readDiary().find(e=>(e.title||"")===title&&String(e.text||"")===text); };

    // on-this-day
    function injectOnThisDay() {
      const entriesEl=document.getElementById("diaryEntries"); if(!entriesEl||document.getElementById("dyOnThisDay")) return;
      const box=el("div","dy-onthisday"); box.id="dyOnThisDay"; entriesEl.parentNode.insertBefore(box,entriesEl);
      const refresh=()=>{
        let entries=[]; try{ const p=JSON.parse(localStorage.getItem(diaryKey())||"[]"); if(Array.isArray(p)) entries=p; }catch{}
        const now=new Date(), matches=entries.filter(e=>{ const id=Number(e?.ts); if(!Number.isFinite(id)||id<1e11) return false; const d=new Date(id); return d.getDate()===now.getDate()&&d.getMonth()===now.getMonth()&&d.getFullYear()<now.getFullYear(); });
        if(!matches.length){ box.hidden=true; box.innerHTML=""; return; }
        box.hidden=false;
        const years=[...new Set(matches.map(e=>new Date(Number(e?.ts)).getFullYear()))].sort((a,b)=>b-a);
        box.innerHTML=`<div class="dy-onthisday-title">✦ on this day · ${years.join(", ")}</div>`;
        matches.slice(0,5).forEach(e=>{ const d=new Date(Number(e?.ts)); const card=el("div","dy-onthisday-card"); card.innerHTML=`<div class="dy-time">${d.toLocaleDateString("it-IT",{day:"2-digit",month:"short",year:"numeric"})}${e.mood?" · "+e.mood:""}</div>${e.title?`<div class="dy-title">${e.title}</div>`:""}<div class="dy-body">${String(e.text||"").slice(0,160)}${(e.text||"").length>160?"…":""}</div>`; box.appendChild(card); });
      };
      refresh();
      document.getElementById("saveDiaryBtn")?.addEventListener("click",()=>setTimeout(refresh,200));
    }
    injectOnThisDay();

    // tags
    const titleEl=document.getElementById("diaryTitle");
    if(titleEl&&!document.getElementById("diaryTags")){
      const t=document.createElement("input"); t.type="text"; t.id="diaryTags"; t.className="retro-select";
      t.placeholder="tags: school, 恋愛 — comma separated"; t.maxLength=120;
      titleEl.parentNode.insertBefore(t,titleEl.nextSibling);
    }
    const tagInput=document.getElementById("diaryTags");
    const parseTags=raw=>String(raw||"").split(/[,、，]/).map(t=>t.trim()).filter(Boolean).slice(0,12);
    const saveBtn=document.getElementById("saveDiaryBtn");
    if(saveBtn&&!saveBtn.dataset.tagPatch){ saveBtn.dataset.tagPatch="1"; saveBtn.addEventListener("click",()=>{
      if(window.SS_APP_TAGS) return;
      const tags=parseTags(tagInput?.value), before=readDiary().length, editing=window.__ssDiaryEditingId;
      setTimeout(()=>{ const entries=readDiary();
        // nota nuova: è la prima; in modifica: quella scelta
        const target=editing?entries.find(e=>e.id===editing):(entries.length>before?entries[0]:null);
        if(!target) return;
        target.tags=tags; localStorage.setItem(diaryKey(),JSON.stringify(entries));
        window.__ssDiaryEditingId=null; if(tagInput) tagInput.value="";
        window.renderDiaryEntries?.();
      },40);
    },true); }
    document.getElementById("diaryEntries")?.addEventListener("click",ev=>{
      const link=ev.target.closest(".dy-link"); if(!link) return;
      const entry=cardEntry(link.closest(".dy-note")); if(!entry) return;
      window.__ssDiaryEditingId=entry.id; if(tagInput) tagInput.value=(entry.tags||[]).join(", ");
    },true);
    document.getElementById("dyCancelBtn")?.addEventListener("click",()=>{ window.__ssDiaryEditingId=null; if(tagInput) tagInput.value=""; });

    function paintTags() {
      const entriesEl=document.getElementById("diaryEntries"); if(!entriesEl) return;
      entriesEl.querySelectorAll(".dy-note").forEach(card=>{
        if(card.querySelector(".dy-tags")) return;
        const tags=cardEntry(card)?.tags; if(!Array.isArray(tags)||!tags.length) return;
        const row=el("div","dy-tags"); tags.forEach(t=>{ const s=el("span","dy-tag"); s.textContent=t; row.appendChild(s); });
        const bn=card.querySelector(".dy-body"); if(bn) bn.after(row); else card.appendChild(row);
      });
    }
    const entriesEl=document.getElementById("diaryEntries");
    if(entriesEl&&!entriesEl.dataset.tagObs){ entriesEl.dataset.tagObs="1"; new MutationObserver(paintTags).observe(entriesEl,{childList:true,subtree:true}); paintTags(); }
    document.getElementById("tab-diary") && new MutationObserver(()=>{ if(document.getElementById("tab-diary")?.classList.contains("active")) paintTags(); }).observe(document.getElementById("tab-diary"),{attributes:true,attributeFilter:["class"]});
  }

  // ── Footer gif settings ───────────────────────────────────────────────────
  function injectFooterGifSettings() {
    const pet=document.getElementById("prefShowPetGif"); if(!pet||document.getElementById("prefShowFooterGif")) return;
    const row=pet.closest("label")||pet.parentElement; if(!row||!row.parentNode) return;
    const wrap=document.createElement("div"); wrap.style.cssText="display:flex;flex-direction:column;gap:6px;margin-top:6px";
    wrap.innerHTML=`<label class="helper-text" style="margin:0;display:flex;align-items:center;gap:8px"><input type="checkbox" id="prefShowFooterGif" checked style="width:18px;height:18px;accent-color:var(--pink)"/>show footer GIF</label><label class="helper-text" style="margin:0">Banner GIF URL:<input type="url" id="prefFooterGifUrl" class="retro-select" placeholder="https://…" style="width:100%;margin-top:4px"/></label>`;
    row.parentNode.insertBefore(wrap,row.nextSibling);
    document.getElementById("openPrefBtn")?.addEventListener("click",()=>setTimeout(()=>{ const st=lsGet(K.style,{})||{}; const cb=document.getElementById("prefShowFooterGif"); const u=document.getElementById("prefFooterGifUrl"); if(cb) cb.checked=st.showFooterGif!==false; if(u) u.value=st.footerGifUrl||""; },0));
    const saveBtn=document.getElementById("saveStylePrefBtn");
    if(saveBtn&&!saveBtn.dataset.footerBound){ saveBtn.dataset.footerBound="1"; saveBtn.addEventListener("click",()=>setTimeout(()=>{ const prev=lsGet(K.style,{})||{}; lsSet(K.style,{...prev,showFooterGif:!!document.getElementById("prefShowFooterGif")?.checked,footerGifUrl:(document.getElementById("prefFooterGifUrl")?.value||"").trim()}); applyFooterGif(); },50)); }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  CSS — tutto inline per portabilità
  // ═══════════════════════════════════════════════════════════════════════════
  function injectCSS() {
    const s=document.createElement("style");
    s.textContent = `
/* ── Nascondi stella durante lock/read-me/pannello aperto ── */
body.rm-open #starMenu,
body.is-locked #starMenu { display:none!important }
body.star-panel-open #starMenu { visibility:hidden; pointer-events:none }

/* ── Star button ─────────────────────────────────────────── */
.star-menu {
  position: relative;
  z-index: 50;
  flex: none;
  display: inline-flex;
  align-items: center;
}
.star-fab {
  width: 36px; height: 36px;
  padding: 0; border: 0;
  background: transparent;
  box-shadow: none;
  border-radius: 0;
  display: grid;
  place-items: center;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.star-fab-svg {
  width: 32px; height: 32px;
  display: block;
  filter: drop-shadow(1px 2px 0 var(--border-dark,#3b2f63));
  transition: transform .2s ease;
}
.star-fab-svg path {
  fill: var(--pink,#a98bec);
  stroke: var(--border-dark,#3b2f63);
  stroke-width: 1.2;
  stroke-linejoin: round;
}
.star-fab.open .star-fab-svg { transform: rotate(72deg); }
.star-fab.open .star-fab-svg path { fill: var(--panel-dark,#3b2f63); }
.star-fab:active { transform: scale(.9); }
.star-fab:focus-visible { outline: 2px dashed var(--border-dark,#3b2f63); outline-offset: 2px; }

/* stella sempre dritta e allineata al titolo, anche se altri CSS la spostano */
#starMenu, #starMenu > #starFab {
  position: relative !important; inset: auto !important;
  margin: 0 !important; transform: none !important; translate: none !important;
  align-self: center !important; float: none !important; animation: none !important;
}
#starMenu { z-index: 50; flex: none !important; width: 36px; height: 36px; }
#starMenu > #starFab { width: 36px !important; height: 36px !important; min-height: 0 !important; padding: 0 !important; }
#starFab > .star-fab-svg { position: static !important; margin: 0 !important; }

/* ── Star drop-down menu ─────────────────────────────────── */
.star-panel-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 190px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  background: var(--panel-bg,#eceee9);
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 10px;
  box-shadow: inset 1px 1px 0 var(--border-light,#fff), 3px 3px 0 var(--border-dark,#3b2f63);
  z-index: 60;
}
.star-panel-menu[hidden] { display: none; }
.star-panel-item {
  font-family: var(--font-title,monospace);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  min-height: 38px;
  padding: 7px 10px;
  color: var(--ink,#2a2147);
  background: var(--panel-bg,#e2e5df);
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 7px;
  box-shadow: inset 1px 1px 0 #fff, 2px 2px 0 var(--border-dark,#3b2f63);
  touch-action: manipulation;
}
.star-panel-item:active { transform: translate(1px,1px); box-shadow: inset 1px 1px 0 #aaa; }
.star-panel-item[data-star=style] { background: var(--pink,#a98bec); color: #fff; text-shadow: 1px 1px 0 var(--border-dark,#3b2f63); }

/* ── Overlay pannello principale ─────────────────────────── */
.star-overlay {
  position: fixed; inset: 0;
  z-index: 85;
  display: grid;
  place-items: center;
  padding: max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));
  background: rgba(25,15,50,.65);
}
.star-overlay--hidden { display: none; }
.star-shell {
  width: 100%; max-width: 520px; max-height: 90vh;
  display: flex; flex-direction: column;
  background: var(--panel-bg,#eceee9);
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 10px;
  overflow: hidden;
  box-shadow: inset 1px 1px 0 var(--border-light,#fff), 4px 4px 0 var(--border-dark,#3b2f63);
}
@supports(height:1dvh){ .star-shell { max-height: 90dvh; } }
.star-body {
  padding: 12px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  min-height: 0;
}
body.star-panel-open #stylePopup:not(.open) { display: none; }

/* ── Habit / countdown chips ─────────────────────────────── */
.star-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.star-chip {
  font-family: var(--font-title,monospace);
  font-size: 11px; padding: 5px 10px;
  border-radius: 999px; cursor: pointer;
  color: var(--ink,#2a2147);
  background: var(--pink-soft,#d9c8fb);
  border: 1px solid var(--border-dark,#3b2f63);
}
.habit-list, .cd-list { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.habit-item, .cd-card {
  display: flex; align-items: center; gap: 10px; padding: 10px;
  background: var(--panel-bg,#eceee9);
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 8px;
  box-shadow: 2px 2px 0 var(--border-dark,#3b2f63);
}
.habit-item.done { opacity: .7; }
.habit-check {
  width: 30px; height: 30px; flex: none;
  display: grid; place-items: center;
  padding: 0; font-size: 15px; font-weight: 700; cursor: pointer;
  color: #fff; background: var(--panel-bg,#eceee9);
  border: 2px solid var(--border-dark,#3b2f63); border-radius: 7px;
  box-shadow: inset 1px 1px 0 rgba(255,255,255,.5);
}
.habit-check.on { background: var(--green,#22b3a0); }
.habit-main, .cd-main { flex: 1; min-width: 0; }
.habit-title, .cd-title { font-family: var(--font-title,monospace); font-weight: 700; font-size: 13px; word-break: break-word; }
.habit-meta, .cd-date { font-size: 11px; color: var(--ink-soft,#5d5580); }
.cd-acts { display: flex; flex-direction: column; gap: 4px; align-items: flex-end; flex: none; }
.cd-photo { width: 40px; height: 40px; object-fit: cover; border-radius: 7px; border: 2px solid var(--border-dark,#3b2f63); flex: none; }
.cd-emoji { font-size: 26px; line-height: 1; flex: none; width: 40px; text-align: center; }
.cd-days { font-family: var(--font-title,monospace); font-weight: 700; font-size: 13px; flex: none; min-width: 72px; }
.cd-days.past { opacity: .55; }
.cd-days.today { color: var(--pink,#a98bec); }

/* ── AURA dashboard ──────────────────────────────────────── */
.aw-hero {
  padding: 14px 14px 12px;
  border-radius: 9px;
  border: 2px solid var(--border-dark,#3b2f63);
  box-shadow: inset 1px 1px 0 var(--border-light,#fff), 3px 3px 0 var(--border-dark,#3b2f63);
  color: #fff;
  position: relative;
  overflow: hidden;
  margin-bottom: 2px;
}
.aw-hero::after {
  content: "";
  position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
  background: repeating-linear-gradient(135deg, var(--green,#22b3a0) 0 6px, var(--pink,#a98bec) 6px 12px);
}
.aw-hero-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.aw-greet { font-family: var(--font-title,monospace); font-size: 18px; font-weight: 700; text-shadow: 1px 1px 0 rgba(0,0,0,.3); }
.aw-date  { font-family: var(--font-title,monospace); font-size: 11px; opacity: .88; margin-top: 3px; text-transform: capitalize; }
.aw-clock { font-family: var(--font-title,monospace); font-size: 28px; font-weight: 700; margin-top: 8px; letter-spacing: .04em; text-shadow: 0 0 10px rgba(255,255,255,.3); }
.aw-edit-btn { background: rgba(255,255,255,.18)!important; color: #fff!important; border-color: rgba(255,255,255,.5)!important; box-shadow: none!important; }
.aw-color-row { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.aw-color-label { font-family: var(--font-title,monospace); font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; opacity: .8; }
.aw-swatch { width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(255,255,255,.6); cursor: pointer; padding: 0; box-shadow: 1px 1px 0 rgba(0,0,0,.2); }
.aw-swatch.on { box-shadow: 0 0 0 2px #fff, 0 0 0 4px rgba(0,0,0,.3); }
.aw-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.aw-tile {
  background: var(--panel-bg,#eceee9);
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 9px;
  padding: 11px;
  box-shadow: inset 1px 1px 0 var(--border-light,#fff), 2px 2px 0 var(--border-dark,#3b2f63);
  min-width: 0; position: relative;
}
.aw-full { grid-column: 1 / -1; }
.aw-tile-label {
  font-family: var(--font-title,monospace);
  font-size: 9px; font-weight: 700;
  letter-spacing: .08em; text-transform: uppercase;
  color: var(--ink-soft,#5d5580);
  margin-bottom: 8px;
}
.aw-tile-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px; }
.aw-tile-top .aw-tile-label { margin: 0; }

/* player */
.aw-player {
  grid-column: 1 / -1;
  display: grid; grid-template-columns: 76px 1fr;
  gap: 12px; padding: 12px;
  background: #36363d;
  border: 2px solid var(--border-dark,#3b2f63);
  border-radius: 9px;
  box-shadow: inset 0 0 16px rgba(0,0,0,.55), inset 0 2px 0 rgba(255,255,255,.07), 2px 2px 0 var(--border-dark,#3b2f63);
  color: #f1f1f4;
}
.aw-cover-wrap {
  position: relative; width: 76px; height: 76px;
  border-radius: 8px; overflow: hidden;
  border: 2px solid var(--border-dark,#3b2f63);
  box-shadow: 2px 2px 0 var(--border-dark,#3b2f63);
}
.aw-cover { width: 100%; height: 100%; object-fit: cover; display: block; }
.aw-cover-spin {
  position: absolute; inset: 0;
  border-radius: 50%;
  border: 3px solid transparent;
  border-top-color: var(--pink,#a98bec);
  opacity: 0;
  pointer-events: none;
}
.aw-cover-spin.active { opacity: 1; animation: awSpin 1.4s linear infinite; }
@keyframes awSpin { to { transform: rotate(360deg); } }
.aw-meta { display: flex; flex-direction: column; justify-content: center; min-width: 0; gap: 4px; }
.aw-title { font-family: var(--font-title,monospace); font-weight: 700; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 0 8px currentColor; }
.aw-artist { font-size: 10px; opacity: .65; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: var(--font-title,monospace); letter-spacing: .04em; }
.aw-progress { margin-top: 4px; }
.aw-seek { width: 100%; accent-color: var(--green,#22b3a0); height: 3px; cursor: pointer; }
.aw-times { display: flex; justify-content: space-between; font-size: 9px; opacity: .6; margin-top: 2px; font-family: var(--font-title,monospace); }
.aw-controls { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 6px; }
.aw-btn { font-size: 12px!important; padding: 0!important; width: 30px!important; height: 30px!important; display: grid!important; place-items: center!important; }
.aw-btn-play { width: 36px!important; height: 36px!important; background: var(--pink,#a98bec)!important; color: #fff!important; font-size: 14px!important; }

/* habits tile */
.aw-habit-body { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.aw-ring { width: 68px; height: 68px; }
.aw-ring-bg { fill: none; stroke: rgba(0,0,0,.1); stroke-width: 3; }
.aw-ring-fg { fill: none; stroke: var(--green,#22b3a0); stroke-width: 3; stroke-linecap: round; }
.aw-ring-txt { fill: var(--ink,#2a2147); font-size: 7px; text-anchor: middle; font-family: var(--font-title,monospace); font-weight: 700; }
.aw-hchips { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
.aw-hchip { font-size: 10px; padding: 4px 7px; border-radius: 6px; border: 1px solid var(--border-dark,#3b2f63); background: var(--panel-bg,#eceee9); cursor: pointer; font-family: var(--font-title,monospace); box-shadow: 1px 1px 0 var(--border-dark,#3b2f63); }
.aw-hchip.on { background: var(--green,#22b3a0); color: #fff; }

/* countdown tile */
.aw-cd-focus { text-align: center; padding: 4px 0; }
.aw-cd-num { font-family: var(--font-title,monospace); font-size: 24px; font-weight: 700; color: var(--pink,#a98bec); line-height: 1.1; }
.aw-cd-name { font-family: var(--font-title,monospace); font-weight: 700; font-size: 12px; margin-top: 4px; }
.aw-cd-photo { width: 44px; height: 44px; border-radius: 8px; object-fit: cover; border: 2px solid var(--border-dark,#3b2f63); }
.aw-cd-emoji { font-size: 26px; }

/* shortcuts tile */
.aw-quick-row { display: grid; grid-template-columns: repeat(5,1fr); gap: 5px; }
.aw-quick-btn { display: flex!important; flex-direction: column!important; align-items: center!important; gap: 3px!important; padding: 8px 2px!important; font-size: 15px!important; height: auto!important; }
.aw-quick-btn small { font-size: 9px; font-family: var(--font-title,monospace); font-weight: 700; }

/* edit mode */
.aw-editing { outline: 2px dashed var(--pink,#a98bec); outline-offset: 2px; }
.aw-edit-bar { display: flex; gap: 4px; justify-content: flex-end; margin-bottom: 6px; }
/* nel player (che è una griglia) la barra occupa una riga tutta sua */
.aw-player > .aw-edit-bar { grid-column: 1 / -1; margin-bottom: 0; }
.aw-hidden-box { padding: 8px; border-radius: 8px; background: rgba(0,0,0,.04); }
.aw-hidden-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }

/* dashboard: solo cima, mp3, habits, countdown e shortcuts, anche se altri script aggiungono altro */
#awGrid > :not([data-widget=player]):not([data-widget=habits]):not([data-widget=countdown]):not([data-widget=quick]):not(.aw-hidden-box),
#starPanelBody:has(> #awGrid) > :not(.aw-hero):not(#awGrid) { display: none !important; }

/* niente preferiti nel diario */
#dyFavFilter, .diary-note .dy-icon-btn { display: none !important; }

/* notte theme */
html[data-ss-theme=notte] .aw-tile { background: var(--shell-bg,#2a2147); color: var(--ink,#f2eef9); }
html[data-ss-theme=notte] .aw-hchip, html[data-ss-theme=notte] .aw-quick-btn { background: var(--panel-bg,#3b2f63)!important; color: var(--ink,#f2eef9)!important; }
html[data-ss-theme=notte] .habit-item, html[data-ss-theme=notte] .cd-card { background: var(--shell-bg,#2a2147); color: var(--ink,#f2eef9); }

/* ── Diary extras ─────────────────────────────────────────── */
.dy-onthisday { margin: 0 0 12px; padding: 10px; border: 2px dashed var(--pink,#a98bec); border-radius: 8px; background: rgba(169,139,236,.08); }
.dy-onthisday-title { font-family: var(--font-title,monospace); font-weight: 700; font-size: 12px; margin-bottom: 6px; }
.dy-onthisday-card { padding: 8px; margin-top: 6px; border-radius: 6px; background: var(--panel-bg,#eceee9); border: 1px solid var(--border-dark,#3b2f63); font-size: 12px; }
html[data-ss-theme=notte] .dy-onthisday-card { background: var(--shell-bg,#2a2147); color: var(--ink,#f2eef9); }
.dy-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.dy-tag { font-size: 10px; font-family: var(--font-title,monospace); padding: 2px 7px; border-radius: 999px; background: var(--pink-soft,#d9c8fb); border: 1px solid var(--border-dark,#3b2f63); overflow-wrap: anywhere; }

/* ── Footer gif ───────────────────────────────────────────── */
.footer-gif-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: 56px; pointer-events: none; display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
.footer-gif-bar[hidden] { display: none!important; }
.footer-gif-bar img { width: 100%; height: 56px; object-fit: cover; display: block; opacity: .92; }
body.has-footer-gif { padding-bottom: calc(56px + env(safe-area-inset-bottom,0px)); }
body.has-footer-gif #petGifBox { bottom: calc(70px + env(safe-area-inset-bottom,0px)); }
body.has-footer-gif .rm-icon  { bottom: calc(70px + env(safe-area-inset-bottom,0px)); }
body.is-locked #footerGifBar  { display: none!important; }

/* vecchio fab style non serve */
#styleFab { display: none!important; }
    `;
    document.head.appendChild(s);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  INIT
  // ═══════════════════════════════════════════════════════════════════════════
  function init() {
    injectCSS();
    injectUI();
    injectFooterGifSettings();
    applyFooterGif();
    enhanceDiary();

    const fab      = document.getElementById("starFab");
    const menuPanel= document.getElementById("starMenuPanel");
    const overlay  = document.getElementById("starOverlay");

    // toggle menu a tendina
    fab?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!menuPanel) return;
      const open = menuPanel.hidden;
      menuPanel.hidden = !open;
      fab.setAttribute("aria-expanded", String(open));
      fab.classList.toggle("open", open);
    });

    // voci del menu
    menuPanel?.querySelectorAll("[data-star]").forEach(btn => {
      btn.addEventListener("click", () => {
        const which = btn.getAttribute("data-star");
        menuPanel.hidden = true;
        fab?.setAttribute("aria-expanded","false");
        fab?.classList.remove("open");
        if (which === "style") { openStylePopup(); return; }
        openPanel(which, { replace: true });
      });
    });

    document.getElementById("starPanelBack") ?.addEventListener("click", goBack);
    document.getElementById("starPanelClose")?.addEventListener("click", closePanel);
    overlay?.addEventListener("click", (e) => { if (e.target === overlay) closePanel(); });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && currentPanel) { panelStack.length ? goBack() : closePanel(); }
    });
    document.addEventListener("click", (e) => {
      if (!menuPanel || menuPanel.hidden) return;
      if (e.target.closest("#starMenu")) return;
      menuPanel.hidden = true;
      fab?.setAttribute("aria-expanded","false");
      fab?.classList.remove("open");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
