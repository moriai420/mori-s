import { useEffect, useState } from 'react';
import {
  COUNTDOWN_SUGGESTIONS,
  HABIT_SUGGESTIONS,
  STORAGE_KEYS,
} from '../data/defaults';
import { compressImageToDataUrl, daysBetween, lsGet, lsSet, todayKey, uid } from '../lib/storage';
import type {
  CountdownItem,
  HabitItem,
  MainTab,
  StarPanel,
  StyleConfig,
  Track,
  WishlistItem,
} from '../types';

export function StarHubButton({
  open,
  onToggle,
  onSelect,
}: {
  open: boolean;
  onToggle: () => void;
  onSelect: (panel: Exclude<StarPanel, null>) => void;
}) {
  return (
    <div className="relative flex-none">
      <button
        type="button"
        id="starFab"
        onClick={onToggle}
        className={`star-hub-btn ${open ? 'open' : ''}`}
        aria-label="Apri menu stella (Aura, Habits, Countdown, Wishlist)"
        aria-expanded={open}
        title="Menu Stella: Aura · Habits · Countdown · Wishlist"
      >
        <span className="star-hub-spark" aria-hidden="true" />
        <svg className="star-hub-svg" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.1l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9z"
            fill="#fff7c2"
            stroke="#3b2f63"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="star-dropdown unfold" role="menu">
          <button
            type="button"
            className="star-dropdown-item"
            role="menuitem"
            onClick={() => onSelect('aura')}
          >
            <span>(◕‿◕) aura</span>
            <span className="text-[10px] opacity-60">HUB</span>
          </button>
          <button
            type="button"
            className="star-dropdown-item"
            role="menuitem"
            onClick={() => onSelect('habits')}
          >
            <span>(•̀ᴗ•́)و habits</span>
            <span className="text-[10px] opacity-60">DAILY</span>
          </button>
          <button
            type="button"
            className="star-dropdown-item"
            role="menuitem"
            onClick={() => onSelect('countdown')}
          >
            <span>(｀・ω・´) countdown</span>
            <span className="text-[10px] opacity-60">DATE</span>
          </button>
          <button
            type="button"
            className="star-dropdown-item accent"
            role="menuitem"
            onClick={() => onSelect('wishlist')}
          >
            <span>✦ items wishlist</span>
            <span className="text-[10px] opacity-90">LIST</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function StarHubModal({
  panel,
  onClose,
  onOpenPanel,
  onGoTab,
  styleConfig,
  onUpdateStyle,
  currentTrack,
  isPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
}: {
  panel: StarPanel;
  onClose: () => void;
  onOpenPanel: (p: Exclude<StarPanel, null>) => void;
  onGoTab: (tab: MainTab) => void;
  styleConfig: StyleConfig;
  onUpdateStyle: (cfg: StyleConfig) => void;
  currentTrack: Track | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
}) {
  const [habits, setHabits] = useState<HabitItem[]>(() => lsGet(STORAGE_KEYS.habits, []));
  const [habitLog, setHabitLog] = useState<Record<string, Record<string, boolean>>>(() =>
    lsGet(STORAGE_KEYS.habitLog, {}),
  );
  const [countdowns, setCountdowns] = useState<CountdownItem[]>(() =>
    lsGet(STORAGE_KEYS.countdowns, []),
  );
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() =>
    lsGet(STORAGE_KEYS.wishlist, []),
  );
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
  );

  // Forms
  const [showHabitAdd, setShowHabitAdd] = useState(false);
  const [hName, setHName] = useState('');
  const [hEmoji, setHEmoji] = useState('(◕‿◕)');

  const [showCdAdd, setShowCdAdd] = useState(false);
  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState('');
  const [cdEmoji, setCdEmoji] = useState('(* ^ ω ^)');
  const [cdPhoto, setCdPhoto] = useState('');

  const [showWishAdd, setShowWishAdd] = useState(false);
  const [wishName, setWishName] = useState('');
  const [wishCost, setWishCost] = useState('');
  const [wishShop, setWishShop] = useState('');
  const [wishReason, setWishReason] = useState('');
  const [wishDesc, setWishDesc] = useState('');
  const [wishPhoto, setWishPhoto] = useState('');
  const [activeWish, setActiveWish] = useState<WishlistItem | null>(null);

  useEffect(() => {
    lsSet(STORAGE_KEYS.habits, habits);
  }, [habits]);
  useEffect(() => {
    lsSet(STORAGE_KEYS.habitLog, habitLog);
  }, [habitLog]);
  useEffect(() => {
    lsSet(STORAGE_KEYS.countdowns, countdowns);
  }, [countdowns]);
  useEffect(() => {
    lsSet(STORAGE_KEYS.wishlist, wishlist);
  }, [wishlist]);

  useEffect(() => {
    if (!panel) return;
    const t = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => window.clearInterval(t);
  }, [panel]);

  if (!panel) return null;

  const tKey = todayKey();
  const isDone = (id: string) => Boolean(habitLog[tKey]?.[id]);
  const toggleHabit = (id: string) => {
    setHabitLog((prev) => ({
      ...prev,
      [tKey]: { ...(prev[tKey] || {}), [id]: !prev[tKey]?.[id] },
    }));
  };
  const streakFor = (id: string) => {
    let n = 0;
    const d = new Date();
    if (!habitLog[todayKey(d)]?.[id]) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      if (habitLog[todayKey(d)]?.[id]) {
        n += 1;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return n;
  };

  const doneCount = habits.filter((h) => isDone(h.id)).length;
  const pct = habits.length ? Math.round((doneCount / habits.length) * 100) : 0;

  const sortedCds = [...countdowns].sort((a, b) => a.date.localeCompare(b.date));
  const now = new Date();
  const nextCd = sortedCds.find((c) => daysBetween(now, new Date(c.date + 'T12:00:00')) >= 0) || sortedCds[0];

  const titles: Record<Exclude<StarPanel, null>, string> = {
    aura: '(◕‿◕) AURA DASHBOARD',
    habits: '(•̀ᴗ•́)و HABITS',
    countdown: '(｀・ω・´) COUNTDOWN',
    wishlist: '✦ ITEMS WISHLIST',
  };

  const greeting = 'buongiorno';
  const displayOwner = (styleConfig.ownerName || 'mori').trim().toLowerCase();

  return (
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center bg-[#190f32]/72 p-3"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel w-full max-w-[540px] max-h-[88dvh] flex flex-col">
        <div className="window-header shrink-0">
          <span className="truncate">{titles[panel]}</span>
          <div className="flex items-center gap-1.5">
            {panel !== 'aura' && (
              <button
                type="button"
                className="retro-btn small-btn"
                onClick={() => {
                  setActiveWish(null);
                  onOpenPanel('aura');
                }}
              >
                ← AURA
              </button>
            )}
            <button
              type="button"
              className="retro-btn small-btn pink-accent"
              onClick={onClose}
              aria-label="Chiudi"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="panel-body overflow-y-auto space-y-3">
          {/* Quick switcher tabs inside Star Hub */}
          <div className="grid grid-cols-4 gap-1.5">
            {(['aura', 'habits', 'countdown', 'wishlist'] as Array<Exclude<StarPanel, null>>).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveWish(null);
                  onOpenPanel(key);
                }}
                className={`retro-btn small-btn text-[10px] ${panel === key ? 'active-sub' : ''}`}
              >
                {key === 'aura' ? 'AURA' : key === 'habits' ? 'HABITS' : key === 'countdown' ? 'DATE' : 'WISHLIST'}
              </button>
            ))}
          </div>

          {/* AURA DASHBOARD */}
          {panel === 'aura' && (
            <div className="space-y-3">
              <div
                className="rounded-xl border-2 border-[var(--border-dark)] p-4 text-white shadow-[3px_3px_0_var(--border-dark)]"
                style={{
                  background:
                    styleConfig.homeHeroColor === 'secondary' ? 'var(--green)' : 'var(--pink)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-bold" style={{ fontFamily: 'var(--font-title)' }}>
                      {greeting} {displayOwner}!
                    </div>
                    <div className="text-[11px] opacity-90 lowercase">
                      {new Date().toLocaleDateString('it-IT', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {(['primary', 'secondary'] as const).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => onUpdateStyle({ ...styleConfig, homeHeroColor: col })}
                        aria-label={`Colore hero ${col}`}
                        className="w-6 h-6 rounded-full border-2 border-white cursor-pointer"
                        style={{
                          background: col === 'primary' ? 'var(--pink)' : 'var(--green)',
                          boxShadow:
                            styleConfig.homeHeroColor === col ? '0 0 0 2px #2a2147' : 'none',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div
                  className="text-3xl font-bold mt-2 tabular-nums"
                  style={{ fontFamily: 'var(--font-title)' }}
                >
                  {clock}
                </div>
              </div>

              {/* Mini MP3 Player */}
              <div className="lcd-box p-3 flex items-center gap-3">
                <div className="w-14 h-14 rounded-lg border-2 border-white/70 bg-[#1a1829] flex items-center justify-center overflow-hidden shrink-0">
                  {currentTrack?.cover ? (
                    <img
                      src={currentTrack.cover}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <span className="text-lg">♫</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate">
                    {currentTrack?.title || 'nessun brano'}
                  </div>
                  <div className="text-[11px] opacity-80 truncate">
                    {currentTrack?.artist || 'soft.signal'}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button type="button" className="retro-btn small-btn px-2" onClick={onPrevTrack}>
                    ⏮
                  </button>
                  <button
                    type="button"
                    className="retro-btn small-btn pink-accent px-2.5"
                    onClick={onTogglePlay}
                  >
                    {isPlaying ? '⏸' : '▶'}
                  </button>
                  <button type="button" className="retro-btn small-btn px-2" onClick={onNextTrack}>
                    ⏭
                  </button>
                </div>
              </div>

              {/* 2-col Habits + Countdown summary */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="retro-card p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                      HABITS
                    </span>
                    <button
                      type="button"
                      className="delete-note-btn"
                      onClick={() => onOpenPanel('habits')}
                    >
                      apri
                    </button>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <svg className="w-16 h-16" viewBox="0 0 36 36">
                      <path
                        d="M18 2.08 a16 16 0 0 1 0 31.84 a16 16 0 0 1 0-31.84"
                        fill="none"
                        stroke="#d9dcd6"
                        strokeWidth="3.2"
                      />
                      <path
                        d="M18 2.08 a16 16 0 0 1 0 31.84 a16 16 0 0 1 0-31.84"
                        fill="none"
                        stroke="var(--green)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray={`${pct}, 100`}
                      />
                      <text
                        x="18"
                        y="20.5"
                        textAnchor="middle"
                        className="fill-[var(--ink)] text-[7px] font-bold"
                      >
                        {doneCount}/{habits.length}
                      </text>
                    </svg>
                    <span className="text-[11px] opacity-75">{pct}% oggi</span>
                  </div>
                </div>

                <div className="retro-card p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                      COUNTDOWN
                    </span>
                    <button
                      type="button"
                      className="delete-note-btn"
                      onClick={() => onOpenPanel('countdown')}
                    >
                      apri
                    </button>
                  </div>
                  {nextCd ? (
                    <div className="text-center">
                      <div className="text-xl mb-0.5">{nextCd.emoji || '⏱'}</div>
                      <div
                        className="text-lg font-bold text-[var(--pink)] tabular-nums"
                        style={{ fontFamily: 'var(--font-title)' }}
                      >
                        {(() => {
                          const d = daysBetween(now, new Date(nextCd.date + 'T12:00:00'));
                          if (d === 0) return 'OGGI!';
                          if (d === 1) return 'DOMANI';
                          return d > 0 ? `${d} gg` : `${Math.abs(d)} gg fa`;
                        })()}
                      </div>
                      <div className="text-[11px] font-bold truncate">{nextCd.title}</div>
                    </div>
                  ) : (
                    <p className="helper-text text-center my-auto">nessun evento</p>
                  )}
                </div>
              </div>

              {/* Shortcuts */}
              <div className="retro-card p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-70 mb-2">
                  SCORCIATOIE
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    [
                      ['♫', 'MP3', 'playlist'],
                      ['▣', 'FOTO', 'memories'],
                      ['XD', 'GIOCHI', 'arcade'],
                      ['✎', 'DIARY', 'diary'],
                      ['✉', 'BOX', 'box'],
                    ] as Array<[string, string, MainTab]>
                  ).map(([ico, lbl, tab]) => (
                    <button
                      key={tab}
                      type="button"
                      className="retro-btn small-btn flex flex-col items-center justify-center py-2 px-1"
                      onClick={() => {
                        onGoTab(tab);
                        onClose();
                      }}
                    >
                      <span className="text-sm">{ico}</span>
                      <span className="text-[9px] mt-0.5">{lbl}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* HABITS */}
          {panel === 'habits' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold m-0" style={{ fontFamily: 'var(--font-title)' }}>
                    (•̀ᴗ•́)و abitudini giornaliere
                  </h3>
                  <p className="helper-text">spunta ogni giorno e costruisci la tua serie</p>
                </div>
                <button
                  type="button"
                  className={`plus-btn ${showHabitAdd ? 'open' : ''}`}
                  onClick={() => setShowHabitAdd((s) => !s)}
                  aria-label="Nuova abitudine"
                >
                  +
                </button>
              </div>

              {showHabitAdd && (
                <div className="add-panel unfold">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="retro-input w-24 shrink-0"
                      value={hEmoji}
                      onChange={(e) => setHEmoji(e.target.value)}
                      placeholder="emoji"
                    />
                    <input
                      type="text"
                      className="retro-input flex-1"
                      value={hName}
                      onChange={(e) => setHName(e.target.value)}
                      placeholder="nome abitudine..."
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {HABIT_SUGGESTIONS.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--pink-soft)] text-[#2a2147] border border-[var(--border-dark)] cursor-pointer"
                        onClick={() => {
                          setHName(s.name);
                          setHEmoji(s.emoji);
                        }}
                      >
                        {s.emoji} {s.name}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="retro-btn green-accent"
                    onClick={() => {
                      if (!hName.trim()) return;
                      setHabits((prev) => [
                        ...prev,
                        { id: uid('hb'), name: hName.trim(), emoji: hEmoji.trim() || '✓' },
                      ]);
                      setHName('');
                      setShowHabitAdd(false);
                    }}
                  >
                    + AGGIUNGI
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {habits.length === 0 ? (
                  <p className="helper-text">nessuna abitudine ancora: premi + per aggiungerne una.</p>
                ) : (
                  habits.map((h) => {
                    const done = isDone(h.id);
                    const st = streakFor(h.id);
                    return (
                      <div
                        key={h.id}
                        className={`retro-card p-2.5 flex items-center gap-3 ${done ? 'opacity-75' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleHabit(h.id)}
                          className="w-8 h-8 rounded-lg border-2 border-[var(--border-dark)] font-bold text-white cursor-pointer flex items-center justify-center shrink-0"
                          style={{ background: done ? 'var(--green)' : 'var(--shell-bg)' }}
                        >
                          {done ? '✓' : ''}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate">
                            {h.emoji} {h.name}
                          </div>
                          <div className="text-[11px] opacity-70">
                            {st > 0 ? `serie di ${st} giorni` : 'inizia oggi'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="delete-note-btn"
                          onClick={() => setHabits((prev) => prev.filter((x) => x.id !== h.id))}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* COUNTDOWNS */}
          {panel === 'countdown' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold m-0" style={{ fontFamily: 'var(--font-title)' }}>
                    (｀・ω・´) countdown eventi
                  </h3>
                  <p className="helper-text">giorni che mancano a ciò che conta</p>
                </div>
                <button
                  type="button"
                  className={`plus-btn ${showCdAdd ? 'open' : ''}`}
                  onClick={() => setShowCdAdd((s) => !s)}
                  aria-label="Nuovo countdown"
                >
                  +
                </button>
              </div>

              {showCdAdd && (
                <div className="add-panel unfold">
                  <input
                    type="text"
                    className="retro-input"
                    value={cdTitle}
                    onChange={(e) => setCdTitle(e.target.value)}
                    placeholder="nome evento..."
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      className="retro-input"
                      value={cdDate}
                      onChange={(e) => setCdDate(e.target.value)}
                    />
                    <input
                      type="text"
                      className="retro-input"
                      value={cdEmoji}
                      onChange={(e) => setCdEmoji(e.target.value)}
                      placeholder="kaomoji"
                    />
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="retro-input"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setCdPhoto(await compressImageToDataUrl(f, 500, 0.8));
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {COUNTDOWN_SUGGESTIONS.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--pink-soft)] text-[#2a2147] border border-[var(--border-dark)] cursor-pointer"
                        onClick={() => {
                          setCdTitle(s.title);
                          setCdEmoji(s.emoji);
                        }}
                      >
                        {s.emoji} {s.title}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="retro-btn green-accent"
                    onClick={() => {
                      if (!cdTitle.trim() || !cdDate) return;
                      setCountdowns((prev) => [
                        ...prev,
                        {
                          id: uid('cd'),
                          title: cdTitle.trim(),
                          date: cdDate,
                          emoji: cdEmoji.trim() || '⏱',
                          photo: cdPhoto,
                        },
                      ]);
                      setCdTitle('');
                      setCdDate('');
                      setCdPhoto('');
                      setShowCdAdd(false);
                    }}
                  >
                    + SALVA EVENTO
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {sortedCds.length === 0 ? (
                  <p className="helper-text">nessun countdown salvato.</p>
                ) : (
                  sortedCds.map((c) => {
                    const days = daysBetween(now, new Date(c.date + 'T12:00:00'));
                    const label =
                      days > 1
                        ? `${days} gg`
                        : days === 1
                          ? 'domani!'
                          : days === 0
                            ? 'oggi! ✦'
                            : `${Math.abs(days)} gg fa`;
                    return (
                      <div key={c.id} className="retro-card p-2.5 flex items-center gap-3">
                        {c.photo ? (
                          <img
                            src={c.photo}
                            alt={c.title}
                            className="w-11 h-11 rounded-lg object-cover border-2 border-[var(--border-dark)] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[var(--pink-soft)] border-2 border-[var(--border-dark)] grid place-items-center text-sm shrink-0">
                            {c.emoji || '⏱'}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold truncate">{c.title}</div>
                          <div className="text-[11px] opacity-70">
                            {new Date(c.date + 'T12:00:00').toLocaleDateString('it-IT', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </div>
                        </div>
                        <span
                          className="text-xs font-bold tabular-nums text-[var(--pink)]"
                          style={{ fontFamily: 'var(--font-title)' }}
                        >
                          {label}
                        </span>
                        <button
                          type="button"
                          className="delete-note-btn"
                          onClick={() =>
                            setCountdowns((prev) => prev.filter((x) => x.id !== c.id))
                          }
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* WISHLIST */}
          {panel === 'wishlist' && (
            <div className="space-y-3">
              {activeWish ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      className="retro-btn small-btn green-accent"
                      onClick={() => setActiveWish(null)}
                    >
                      ← INDIETRO
                    </button>
                    <button
                      type="button"
                      className="delete-note-btn"
                      onClick={() => {
                        setWishlist((prev) => prev.filter((x) => x.id !== activeWish.id));
                        setActiveWish(null);
                      }}
                    >
                      ELIMINA
                    </button>
                  </div>
                  <div className="retro-card p-3 grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
                    <div className="space-y-2 text-xs">
                      <h3 className="text-base font-bold m-0" style={{ fontFamily: 'var(--font-title)' }}>
                        {activeWish.name}
                      </h3>
                      <div>
                        <span className="font-bold opacity-60 block text-[10px]">COSTO</span>
                        {activeWish.cost || '—'}
                      </div>
                      <div>
                        <span className="font-bold opacity-60 block text-[10px]">DOVE COMPRARLO</span>
                        {activeWish.shop ? (
                          /^https?:\/\//i.test(activeWish.shop) ? (
                            <a
                              href={activeWish.shop}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline text-[var(--pink)] break-all"
                            >
                              ↗ {activeWish.shop}
                            </a>
                          ) : (
                            activeWish.shop
                          )
                        ) : (
                          '—'
                        )}
                      </div>
                      <div>
                        <span className="font-bold opacity-60 block text-[10px]">MOTIVAZIONE</span>
                        {activeWish.reason || '—'}
                      </div>
                      <div>
                        <span className="font-bold opacity-60 block text-[10px]">DESCRIZIONE</span>
                        {activeWish.desc || '—'}
                      </div>
                    </div>
                    {activeWish.photo && (
                      <img
                        src={activeWish.photo}
                        alt={activeWish.name}
                        className="w-full aspect-square object-cover rounded-lg border-2 border-[var(--border-dark)]"
                      />
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold m-0" style={{ fontFamily: 'var(--font-title)' }}>
                        ✦ items wishlist
                      </h3>
                      <p className="helper-text">salva vestiti, idee regalo e cose che desideri</p>
                    </div>
                    <button
                      type="button"
                      className={`plus-btn ${showWishAdd ? 'open' : ''}`}
                      onClick={() => setShowWishAdd((s) => !s)}
                      aria-label="Aggiungi item"
                    >
                      +
                    </button>
                  </div>

                  {showWishAdd && (
                    <div className="add-panel unfold">
                      <input
                        type="text"
                        className="retro-input"
                        value={wishName}
                        onChange={(e) => setWishName(e.target.value)}
                        placeholder="nome item..."
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          className="retro-input"
                          value={wishCost}
                          onChange={(e) => setWishCost(e.target.value)}
                          placeholder="costo (es. 35€)"
                        />
                        <input
                          type="text"
                          className="retro-input"
                          value={wishShop}
                          onChange={(e) => setWishShop(e.target.value)}
                          placeholder="negozio o link"
                        />
                      </div>
                      <input
                        type="text"
                        className="retro-input"
                        value={wishReason}
                        onChange={(e) => setWishReason(e.target.value)}
                        placeholder="perché lo vuoi..."
                      />
                      <textarea
                        rows={2}
                        className="retro-textarea"
                        value={wishDesc}
                        onChange={(e) => setWishDesc(e.target.value)}
                        placeholder="descrizione..."
                      />
                      <input
                        type="file"
                        accept="image/*"
                        className="retro-input"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) setWishPhoto(await compressImageToDataUrl(f, 700, 0.82));
                        }}
                      />
                      <button
                        type="button"
                        className="retro-btn green-accent"
                        onClick={() => {
                          if (!wishName.trim()) return;
                          setWishlist((prev) => [
                            {
                              id: uid('wl'),
                              name: wishName.trim(),
                              cost: wishCost.trim(),
                              shop: wishShop.trim(),
                              reason: wishReason.trim(),
                              desc: wishDesc.trim(),
                              photo: wishPhoto,
                            },
                            ...prev,
                          ]);
                          setWishName('');
                          setWishCost('');
                          setWishShop('');
                          setWishReason('');
                          setWishDesc('');
                          setWishPhoto('');
                          setShowWishAdd(false);
                        }}
                      >
                        + SALVA ITEM
                      </button>
                    </div>
                  )}

                  {wishlist.length === 0 ? (
                    <p className="helper-text">nessun capo salvato ancora: premi + per aggiungerne uno.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {wishlist.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveWish(item)}
                          className="retro-card p-2 text-left cursor-pointer flex flex-col gap-1.5 hover:-translate-y-0.5 transition-transform"
                        >
                          <div className="w-full aspect-square rounded-md bg-[var(--pink-soft)] border border-[var(--border-dark)] overflow-hidden grid place-items-center text-lg">
                            {item.photo ? (
                              <img
                                src={item.photo}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              '✦'
                            )}
                          </div>
                          <div className="text-xs font-bold truncate">{item.name}</div>
                          {item.cost && (
                            <div className="text-[10px] opacity-70 truncate">{item.cost}</div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
