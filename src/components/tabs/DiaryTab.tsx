import { useEffect, useMemo, useState } from 'react';
import { DIARY_MOODS, DIARY_PROMPTS, SITE_INFO, STORAGE_KEYS } from '../../data/defaults';
import { compressImageToDataUrl, hashPin, lsDel, lsGet, lsSet, todayKey, uid } from '../../lib/storage';
import type { DiaryEntry } from '../../types';

interface DraftData {
  mood: string;
  title: string;
  text: string;
}

function moodClass(mood: string): string {
  const m = mood.toLowerCase();
  if (m.includes('chill')) return 'dy-m-chill';
  if (m.includes('happy')) return 'dy-m-happy';
  if (m.includes('overthink')) return 'dy-m-over';
  if (m.includes('power')) return 'dy-m-power';
  if (m.includes('tired')) return 'dy-m-tired';
  return '';
}

export function DiaryTab() {
  const [entries, setEntries] = useState<DiaryEntry[]>(() =>
    lsGet<DiaryEntry[]>(STORAGE_KEYS.diary, []),
  );
  const [pinHash, setPinHash] = useState<string>(() => lsGet<string>(STORAGE_KEYS.pinDiary, ''));
  const [unlocked, setUnlocked] = useState<boolean>(() => !lsGet<string>(STORAGE_KEYS.pinDiary, ''));
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSetupOpen, setPinSetupOpen] = useState(false);
  const [newPin, setNewPin] = useState('');

  const [blurred, setBlurred] = useState<boolean>(() => lsGet<boolean>(STORAGE_KEYS.diaryBlur, false));
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [favOnly, setFavOnly] = useState(false);

  // Compose state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [mood, setMood] = useState<string>(() => {
    const d = lsGet<DraftData | null>(STORAGE_KEYS.diaryDraft, null);
    return d?.mood || DIARY_MOODS[0];
  });
  const [title, setTitle] = useState<string>(() => {
    const d = lsGet<DraftData | null>(STORAGE_KEYS.diaryDraft, null);
    return d?.title || '';
  });
  const [text, setText] = useState<string>(() => {
    const d = lsGet<DraftData | null>(STORAGE_KEYS.diaryDraft, null);
    return d?.text || '';
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [lightbox, setLightbox] = useState<string | null>(null);

  // Autosave draft when composing a new note
  useEffect(() => {
    if (editingId) return;
    if (!title && !text) {
      lsDel(STORAGE_KEYS.diaryDraft);
      return;
    }
    lsSet<DraftData>(STORAGE_KEYS.diaryDraft, { mood, title, text });
  }, [mood, title, text, editingId]);

  const persistEntries = (next: DiaryEntry[]) => {
    setEntries(next);
    lsSet(STORAGE_KEYS.diary, next);
  };

  const toggleBlur = () => {
    setBlurred((v) => {
      lsSet(STORAGE_KEYS.diaryBlur, !v);
      return !v;
    });
    setRevealedIds({});
  };

  const liveWords = text.trim() ? text.trim().split(/\s+/).length : 0;

  const stats = useMemo(() => {
    const totalWords = entries.reduce(
      (sum, e) => sum + (e.text.trim() ? e.text.trim().split(/\s+/).length : 0),
      0,
    );
    const daySet = new Set(entries.map((e) => todayKey(new Date(e.ts))));
    let streak = 0;
    const cursor = new Date();
    while (daySet.has(todayKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    const moodCount = new Map<string, number>();
    entries.forEach((e) => moodCount.set(e.mood, (moodCount.get(e.mood) || 0) + 1));
    let topMood = '—';
    let max = 0;
    moodCount.forEach((cnt, m) => {
      if (cnt > max) {
        max = cnt;
        topMood = m.split(' ').slice(-1)[0] || m;
      }
    });
    return { count: entries.length, streak, totalWords, topMood: topMood.toLowerCase() };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => b.ts - a.ts)
      .filter((e) => {
        if (favOnly && !e.fav) return false;
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.text.toLowerCase().includes(q) ||
          e.mood.toLowerCase().includes(q)
        );
      });
  }, [entries, search, favOnly]);

  const grouped = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>();
    filtered.forEach((e) => {
      const k = new Date(e.ts)
        .toLocaleDateString('it-IT', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
        .toLowerCase();
      const list = map.get(k) || [];
      list.push(e);
      map.set(k, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = pinInput.trim();
    const h = await hashPin('diary', raw);
    if (h === pinHash || raw === SITE_INFO.unlockCode) {
      setUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('pin errato (puoi usare anche il codice sito)');
    }
  };

  const handleSavePin = async () => {
    const clean = newPin.trim();
    if (!clean) {
      lsDel(STORAGE_KEYS.pinDiary);
      setPinHash('');
      setPinSetupOpen(false);
      return;
    }
    const h = await hashPin('diary', clean);
    lsSet(STORAGE_KEYS.pinDiary, h);
    setPinHash(h);
    setNewPin('');
    setPinSetupOpen(false);
  };

  const handlePrompt = () => {
    const p = DIARY_PROMPTS[Math.floor(Math.random() * DIARY_PROMPTS.length)];
    setText((cur) => (cur.trim() ? `${cur.trim()}\n\n${p} ` : `${p} `));
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const slots = Math.max(0, 4 - photos.length);
    const chosen = Array.from(files).slice(0, slots);
    const urls: string[] = [];
    for (const f of chosen) {
      const url = await compressImageToDataUrl(f, 900, 0.78);
      if (url) urls.push(url);
    }
    setPhotos((prev) => [...prev, ...urls]);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setText('');
    setPhotos([]);
    lsDel(STORAGE_KEYS.diaryDraft);
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !title.trim() && photos.length === 0) return;

    if (editingId) {
      persistEntries(
        entries.map((item) =>
          item.id === editingId
            ? {
                ...item,
                mood,
                title: title.trim(),
                text: text.trim(),
                photos,
                edited: true,
              }
            : item,
        ),
      );
    } else {
      persistEntries([
        {
          id: uid('dy'),
          ts: Date.now(),
          mood,
          title: title.trim(),
          text: text.trim(),
          tags: [],
          photos,
          fav: false,
        },
        ...entries,
      ]);
    }
    resetForm();
  };

  const handleEdit = (entry: DiaryEntry) => {
    setEditingId(entry.id);
    setMood(entry.mood);
    setTitle(entry.title);
    setText(entry.text);
    setPhotos(entry.photos || []);
  };

  const handleToggleFav = (id: string) => {
    persistEntries(entries.map((e) => (e.id === id ? { ...e, fav: !e.fav } : e)));
  };

  const handleExport = () => {
    const content = [...entries]
      .sort((a, b) => a.ts - b.ts)
      .map((e) => {
        const dt = new Date(e.ts).toLocaleString('it-IT');
        return `[${dt}] ${e.mood}${e.title ? ` — ${e.title}` : ''}\n${e.text}\n`;
      })
      .join('\n---\n\n');
    const blob = new Blob([content || 'diario vuoto'], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `diario-mori-${todayKey()}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const todayLabel = new Date()
    .toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
    .toLowerCase();

  if (!unlocked) {
    return (
      <div className="retro-card space-y-3 p-5 text-center">
        <div className="font-[var(--font-title)] text-sm font-bold">
          🔒 diario protetto
        </div>
        <p className="helper-text">inserisci il PIN del diario per leggere o scrivere</p>
        <form onSubmit={handleUnlock} className="mx-auto max-w-[260px] space-y-2.5">
          <input
            type="password"
            inputMode="numeric"
            className="retro-input text-center tracking-[0.3em]"
            placeholder="PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
          />
          {pinError && <div className="text-[11px] font-bold text-[#c92a5e]">{pinError}</div>}
          <button type="submit" className="retro-btn pink-accent w-full">
            SBLOCCA
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="helper-text">
        resta salvato qui sul dispositivo e puoi modificare o eliminare qualsiasi nota quando vuoi.
      </p>

      {/* Original LCD stats strip */}
      <div className="dy-stats">
        <div className="dy-stat">
          <b>{stats.count}</b>
          <span>note</span>
        </div>
        <div className="dy-stat">
          <b>{stats.streak}</b>
          <span>streak</span>
        </div>
        <div className="dy-stat">
          <b>{stats.totalWords}</b>
          <span>parole</span>
        </div>
        <div className="dy-stat">
          <b className="dy-stat-mood">{stats.topMood}</b>
          <span>mood</span>
        </div>
      </div>

      {/* Original compose card with scotch tape on top */}
      <form className="dy-compose space-y-2.5" onSubmit={handleSaveEntry}>
        <div className="dy-compose-head">
          <span className="dy-today">
            {editingId ? '✎ modifica nota' : todayLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" className="dy-chip" onClick={handlePrompt}>
              ✦ spunto
            </button>
            <button
              type="button"
              className="dy-chip"
              onClick={() => setPinSetupOpen((v) => !v)}
              title="imposta o rimuovi PIN del diario"
            >
              {pinHash ? '🔒 PIN' : '🔓 PIN'}
            </button>
          </div>
        </div>

        {pinSetupOpen && (
          <div className="add-panel mb-0">
            <div className="text-[11px] font-bold">
              imposta PIN diario (lascia vuoto per rimuovere)
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                className="retro-input"
                placeholder="nuovo PIN"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
              <button type="button" className="retro-btn small-btn green-accent" onClick={handleSavePin}>
                salva
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 text-[12px]">
          <label htmlFor="diaryMood" className="shrink-0 font-bold">
            mood:
          </label>
          <select
            id="diaryMood"
            className="retro-select font-bold text-[#a98bec]"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
          >
            {DIARY_MOODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          className="retro-input"
          maxLength={60}
          placeholder="titolo (facoltativo)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <textarea
          className="retro-textarea dy-paper min-h-[126px] resize-y"
          rows={5}
          placeholder="scrivi qui quello che ti va..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div className="dy-count">
          <span>{liveWords} parole</span>
          <span>{!editingId && (title || text) ? 'bozza salvata' : ''}</span>
        </div>

        {/* Photo attachment button + previews (as in original diario-foto.js) */}
        <div className="space-y-2">
          <label className="retro-btn inline-flex items-center justify-center gap-1.5 text-[12px]">
            📷 aggiungi foto ({photos.length}/4)
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={photos.length >= 4}
              onChange={(e) => handlePhotos(e.target.files)}
            />
          </label>

          {photos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {photos.map((src, i) => (
                <div
                  key={i}
                  className="relative h-[74px] w-[74px] overflow-hidden rounded-md border-2 border-[var(--border-dark)] bg-[#1c1c1c]"
                >
                  <img src={src} alt="allegato" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    aria-label="togli foto"
                    className="absolute top-0.5 right-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white bg-[#a98bec] text-[10px] font-bold text-white"
                    onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-0.5 sm:flex sm:flex-wrap">
          <button type="submit" className="retro-btn green-accent flex-1">
            {editingId ? 'aggiorna nota' : 'salva nota'}
          </button>
          {editingId && (
            <button type="button" className="retro-btn flex-1" onClick={resetForm}>
              annulla
            </button>
          )}
          <button type="button" className="retro-btn pink-accent flex-1" onClick={handleExport}>
            esporta .txt
          </button>
        </div>
      </form>

      {/* Original tools bar: lens + preferite + privacy */}
      <div className="dy-tools">
        <button
          type="button"
          className={`dy-chip dy-lens ${searchOpen ? 'on' : ''}`}
          aria-label="cerca nel diario"
          aria-expanded={searchOpen}
          title="cerca"
          onClick={() => setSearchOpen((v) => !v)}
        >
          🔍
        </button>
        <button
          type="button"
          className={`dy-chip ${favOnly ? 'on' : ''}`}
          aria-pressed={favOnly}
          onClick={() => setFavOnly((v) => !v)}
        >
          ★ preferite
        </button>
        <button
          type="button"
          className={`dy-chip ${blurred ? 'on' : ''}`}
          aria-pressed={blurred}
          onClick={toggleBlur}
        >
          👁 privacy
        </button>
        {searchOpen && (
          <input
            type="search"
            className="retro-input col-span-full"
            placeholder="cerca nel diario..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
      </div>

      {pinHash && (
        <div className="flex justify-end">
          <button type="button" className="dy-link" onClick={() => setUnlocked(false)}>
            🔒 blocca diario
          </button>
        </div>
      )}

      {/* Entries grouped by day */}
      <div className="space-y-3">
        {grouped.length === 0 ? (
          <div className="retro-card p-5 text-center helper-text">
            {favOnly
              ? 'nessuna nota tra le preferite ☆'
              : 'nessuna nota ancora — inizia a scrivere qui sopra ✦'}
          </div>
        ) : (
          grouped.map(([day, list]) => (
            <div key={day} className="space-y-2.5">
              <div className="dy-day">{day}</div>
              {list.map((entry) => {
                const isBlurred = blurred && !revealedIds[entry.id];
                return (
                  <article
                    key={entry.id}
                    className={`retro-card dy-note ${entry.fav ? 'is-fav' : ''} ${
                      isBlurred ? 'dy-blurred' : ''
                    } ${blurred && revealedIds[entry.id] ? 'dy-revealed' : ''}`}
                    onClick={() => {
                      if (!blurred) return;
                      setRevealedIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }));
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="dy-meta">
                        <span className={`dy-mood ${moodClass(entry.mood)}`}>{entry.mood}</span>
                        <span className="dy-time">
                          {new Date(entry.ts).toLocaleTimeString('it-IT', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {entry.edited ? ' · mod.' : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`dy-icon-btn ${entry.fav ? 'on' : ''}`}
                        aria-label="preferita"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleToggleFav(entry.id);
                        }}
                      >
                        {entry.fav ? '★' : '☆'}
                      </button>
                    </div>

                    {entry.title && <h4 className="dy-title">{entry.title}</h4>}
                    {entry.text && <p className="dy-body m-0">{entry.text}</p>}

                    {entry.photos?.length > 0 && (
                      <div className={`dy-gallery ${entry.photos.length === 1 ? 'uno' : ''}`}>
                        {entry.photos.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            className="cursor-zoom-in border-0 bg-transparent p-0"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              if (isBlurred) return;
                              setLightbox(src);
                            }}
                          >
                            <img src={src} alt="foto della nota" loading="lazy" />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="dy-foot">
                      <span>{entry.text.trim() ? `${entry.text.trim().split(/\s+/).length} parole` : ''}</span>
                      <div className="dy-acts">
                        <button
                          type="button"
                          className="dy-link"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleEdit(entry);
                          }}
                        >
                          modifica
                        </button>
                        <button
                          type="button"
                          className="delete-note-btn"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            persistEntries(entries.filter((it) => it.id !== entry.id));
                          }}
                        >
                          elimina
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ))
        )}
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-[170] flex items-center justify-center p-4"
          style={{ background: 'rgba(12, 8, 22, 0.88)' }}
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            className="retro-btn small-btn pink-accent absolute top-4 right-4"
            onClick={() => setLightbox(null)}
          >
            CHIUDI ✕
          </button>
          <img
            src={lightbox}
            alt="zoom"
            className="max-h-[90vh] max-w-full rounded-lg border-2 border-white object-contain"
          />
        </div>
      )}
    </div>
  );
}
