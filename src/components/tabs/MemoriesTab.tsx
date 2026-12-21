import { useEffect, useRef, useState } from 'react';
import { DEFAULT_MEMORIES, STORAGE_KEYS } from '../../data/defaults';
import { fileToImageBlob, lsGet, lsSet, resolveRef, storeBlob, uid } from '../../lib/storage';
import type { MemoryGallery, Track } from '../../types';

function GalleryImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [resolved, setResolved] = useState('');
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let alive = true;
    setBroken(false);
    if (!src) {
      setResolved('');
      return;
    }
    resolveRef(src).then((url) => {
      if (alive) setResolved(url);
    });
    return () => {
      alive = false;
    };
  }, [src]);

  if (!resolved || broken) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#d9c8fb]/55 to-[#22b3a0]/35 text-center text-[11px] font-bold text-[var(--ink)] ${
          className || ''
        }`}
      >
        <span className="text-xl">▣</span>
        <span className="mt-1 px-2 opacity-75">{alt || 'foto'}</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      className={className}
      onError={() => setBroken(true)}
    />
  );
}

export function MemoriesTab({
  tracks,
  onPlayTrackId,
}: {
  tracks: Track[];
  onPlayTrackId: (trackId: string) => void;
}) {
  const [customGalleries, setCustomGalleries] = useState<MemoryGallery[]>(() =>
    lsGet<MemoryGallery[]>(STORAGE_KEYS.galleries, []),
  );
  const allGalleries = [...DEFAULT_MEMORIES, ...customGalleries];

  const [addOpen, setAddOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Add form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [desc, setDesc] = useState('');
  const [trackId, setTrackId] = useState(tracks[0]?.id || 'song-1');
  const [urlInput, setUrlInput] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  const active = allGalleries.find((g) => g.id === activeId) || null;

  const persistCustom = (next: MemoryGallery[]) => {
    setCustomGalleries(next);
    lsSet(STORAGE_KEYS.galleries, next);
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
      if (e.key === 'ArrowRight') {
        setSlideIdx((i) => (i + 1) % Math.max(1, active.photos.length));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIdx((i) => (i - 1 + active.photos.length) % Math.max(1, active.photos.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const photos: string[] = [];
      for (const f of files) {
        const blob = await fileToImageBlob(f, 1400, 0.85);
        const ref = await storeBlob('mem', blob);
        photos.push(ref);
      }
      const urls = urlInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      photos.push(...urls);

      const created: MemoryGallery = {
        id: uid('mem'),
        title: title.trim(),
        date: date.trim(),
        description: desc.trim(),
        trackId,
        thumb: photos[0] || '',
        photos,
      };
      persistCustom([created, ...customGalleries]);
      setTitle('');
      setDate('');
      setDesc('');
      setUrlInput('');
      setFiles([]);
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAddPhotosToActive = async (newFiles: FileList | null) => {
    if (!active || active.isDefault || !newFiles?.length) return;
    const refs: string[] = [];
    for (const f of Array.from(newFiles)) {
      const blob = await fileToImageBlob(f, 1400, 0.85);
      refs.push(await storeBlob('mem', blob));
    }
    const next = customGalleries.map((g) => {
      if (g.id !== active.id) return g;
      const merged = [...g.photos, ...refs];
      return { ...g, photos: merged, thumb: g.thumb || merged[0] || '' };
    });
    persistCustom(next);
  };

  const handleRemoveCurrentPhoto = () => {
    if (!active || active.isDefault || active.photos.length === 0) return;
    const next = customGalleries.map((g) => {
      if (g.id !== active.id) return g;
      const filtered = g.photos.filter((_, i) => i !== slideIdx);
      return { ...g, photos: filtered, thumb: filtered[0] || '' };
    });
    persistCustom(next);
    setSlideIdx((i) => Math.max(0, i - 1));
  };

  const handleDeleteGallery = () => {
    if (!active || active.isDefault) return;
    persistCustom(customGalleries.filter((g) => g.id !== active.id));
    setActiveId(null);
    setEditOpen(false);
  };

  const updateActiveMeta = (patch: Partial<MemoryGallery>) => {
    if (!active || active.isDefault) return;
    persistCustom(customGalleries.map((g) => (g.id === active.id ? { ...g, ...patch } : g)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-[var(--font-title)] text-[13px] font-bold">
            GALLERIE ({allGalleries.length})
          </div>
          <p className="helper-text">tocca una galleria per aprire il carosello</p>
        </div>
        <button
          type="button"
          className={`plus-btn ${addOpen ? 'open' : ''}`}
          onClick={() => setAddOpen((v) => !v)}
          aria-label="Nuova galleria"
        >
          +
        </button>
      </div>

      {addOpen && (
        <form className="add-panel unfold" onSubmit={handleCreate}>
          <div className="font-[var(--font-title)] text-[12px] font-bold">
            + nuova galleria
          </div>
          <input
            type="text"
            className="retro-input"
            placeholder="titolo galleria *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="date"
            className="retro-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <textarea
            className="retro-textarea"
            rows={2}
            placeholder="descrizione (opzionale)"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <select
            className="retro-select"
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                ♪ {t.title} — {t.artist}
              </option>
            ))}
          </select>
          <input
            type="file"
            accept="image/*"
            multiple
            className="retro-input text-[12px]"
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
          />
          <textarea
            className="retro-textarea"
            rows={2}
            placeholder="oppure link foto (uno per riga)"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" className="retro-btn small-btn" onClick={() => setAddOpen(false)}>
              annulla
            </button>
            <button type="submit" className="retro-btn small-btn pink-accent" disabled={saving}>
              {saving ? 'salvo...' : 'CREA'}
            </button>
          </div>
        </form>
      )}

      {/* Gallery grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {allGalleries.map((g) => (
          <button
            key={g.id}
            type="button"
            className="retro-card cursor-pointer overflow-hidden p-0 text-left text-inherit transition-transform hover:-translate-y-0.5"
            onClick={() => {
              setActiveId(g.id);
              setSlideIdx(0);
              setEditOpen(false);
            }}
          >
            <div className="aspect-square w-full overflow-hidden border-b-2 border-[var(--border-dark)]">
              <GalleryImage
                src={g.thumb || g.photos[0] || ''}
                alt={g.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-2">
              <div className="truncate font-[var(--font-title)] text-[12px] font-bold">
                {g.title}
              </div>
              <div className="helper-text text-[10px]">
                {g.photos.length} foto{g.date ? ` · ${g.date}` : ''}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Fullscreen carousel modal */}
      {active && (
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-3"
          style={{ background: 'rgba(14, 10, 26, 0.85)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveId(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
        >
          <div className="panel max-h-[92vh] w-full max-w-[540px] overflow-y-auto unfold">
            <div className="window-header">
              <span className="truncate">{active.title.toUpperCase()}</span>
              <div className="flex items-center gap-1.5">
                {!active.isDefault && (
                  <button
                    type="button"
                    className="retro-btn small-btn"
                    onClick={() => setEditOpen((v) => !v)}
                  >
                    {editOpen ? 'fine' : '+ modifica'}
                  </button>
                )}
                <button
                  type="button"
                  className="retro-btn small-btn"
                  onClick={() => setActiveId(null)}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="panel-body space-y-3">
              {/* Carousel viewport */}
              <div
                className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border-2 border-[var(--border-dark)] bg-[#141021]"
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null || active.photos.length <= 1) return;
                  const diff = e.changedTouches[0].clientX - touchStartX.current;
                  if (Math.abs(diff) > 40) {
                    setSlideIdx((i) =>
                      diff < 0
                        ? (i + 1) % active.photos.length
                        : (i - 1 + active.photos.length) % active.photos.length,
                    );
                  }
                  touchStartX.current = null;
                }}
              >
                {active.photos.length > 0 ? (
                  <GalleryImage
                    src={active.photos[slideIdx] || ''}
                    alt={`${active.title} ${slideIdx + 1}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-white/70">
                    nessuna foto
                  </div>
                )}

                {active.photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="retro-btn small-btn absolute top-1/2 left-2 -translate-y-1/2"
                      onClick={() =>
                        setSlideIdx((i) => (i - 1 + active.photos.length) % active.photos.length)
                      }
                      aria-label="Foto precedente"
                    >
                      ◄
                    </button>
                    <button
                      type="button"
                      className="retro-btn small-btn absolute top-1/2 right-2 -translate-y-1/2"
                      onClick={() => setSlideIdx((i) => (i + 1) % active.photos.length)}
                      aria-label="Foto successiva"
                    >
                      ►
                    </button>
                  </>
                )}

                <span className="absolute right-2 bottom-2 rounded border border-white/30 bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                  {active.photos.length > 0 ? `${slideIdx + 1} / ${active.photos.length}` : '0 / 0'}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12px] text-[var(--ink-soft)]">
                  {active.date || 'ricordo salvato'}
                </div>
                {active.trackId && (
                  <button
                    type="button"
                    className="retro-btn small-btn green-accent"
                    onClick={() => onPlayTrackId(active.trackId)}
                  >
                    ♪ ascolta brano
                  </button>
                )}
              </div>

              {active.description && (
                <p className="m-0 text-[13px] leading-relaxed">{active.description}</p>
              )}

              {editOpen && !active.isDefault && (
                <div className="add-panel space-y-2">
                  <input
                    type="text"
                    className="retro-input"
                    value={active.title}
                    onChange={(e) => updateActiveMeta({ title: e.target.value })}
                  />
                  <input
                    type="date"
                    className="retro-input"
                    value={active.date}
                    onChange={(e) => updateActiveMeta({ date: e.target.value })}
                  />
                  <textarea
                    className="retro-textarea"
                    rows={2}
                    value={active.description}
                    onChange={(e) => updateActiveMeta({ description: e.target.value })}
                  />
                  <select
                    className="retro-select"
                    value={active.trackId}
                    onChange={(e) => updateActiveMeta({ trackId: e.target.value })}
                  >
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        ♪ {t.title}
                      </option>
                    ))}
                  </select>
                  <label className="text-[11px] font-bold">
                    aggiungi foto
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="retro-input mt-1 text-[12px]"
                      onChange={(e) => handleAddPhotosToActive(e.target.files)}
                    />
                  </label>
                  <div className="flex flex-wrap justify-between gap-2 pt-1">
                    <button
                      type="button"
                      className="retro-btn small-btn"
                      onClick={handleRemoveCurrentPhoto}
                      disabled={active.photos.length === 0}
                    >
                      rimuovi foto corrente
                    </button>
                    <button
                      type="button"
                      className="delete-note-btn"
                      onClick={handleDeleteGallery}
                    >
                      elimina galleria
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
