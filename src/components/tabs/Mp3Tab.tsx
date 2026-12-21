import { useEffect, useState } from 'react';
import { resolveRef } from '../../lib/storage';
import type { Track } from '../../types';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function Mp3Tab({
  tracks,
  currentTrackIdx,
  isPlaying,
  currentTime,
  duration,
  onSelectTrack,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onAddTrack,
  onDeleteTrack,
  onUpdateCover,
}: {
  tracks: Track[];
  currentTrackIdx: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onSelectTrack: (idx: number, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onAddTrack: (payload: {
    title: string;
    artist: string;
    audioFile: File;
    coverFile?: File;
    coverUrl?: string;
  }) => Promise<void>;
  onDeleteTrack: (track: Track) => Promise<void>;
  onUpdateCover: (trackId: string, file?: File, url?: string) => Promise<void>;
}) {
  const current = tracks[currentTrackIdx] || null;
  const [resolvedCover, setResolvedCover] = useState('');
  const [coverErr, setCoverErr] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [coverEditOpen, setCoverEditOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setCoverErr(false);
    if (!current?.cover) {
      setResolvedCover('');
      return;
    }
    resolveRef(current.cover).then((url) => {
      if (active) setResolvedCover(url);
    });
    return () => {
      active = false;
    };
  }, [current?.cover]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioFile) {
      setStatus('seleziona un file audio (.mp3, .m4a, .wav)');
      return;
    }
    setSaving(true);
    setStatus('salvataggio...');
    try {
      await onAddTrack({
        title: title.trim() || audioFile.name.replace(/\.[^/.]+$/, ''),
        artist: artist.trim() || 'sconosciuto',
        audioFile,
        coverFile: coverFile || undefined,
        coverUrl: coverUrl.trim() || undefined,
      });
      setTitle('');
      setArtist('');
      setAudioFile(null);
      setCoverFile(null);
      setCoverUrl('');
      setAddOpen(false);
      setStatus('brano aggiunto ✓');
    } catch {
      setStatus('errore durante il salvataggio');
    } finally {
      setSaving(false);
    }
  };

  const handleCoverFile = async (file: File | undefined) => {
    if (!file || !current) return;
    await onUpdateCover(current.id, file);
    setCoverEditOpen(false);
    setStatus('copertina aggiornata ✓');
  };

  const handleCoverUrlSave = async () => {
    if (!editCoverUrl.trim() || !current) return;
    await onUpdateCover(current.id, undefined, editCoverUrl.trim());
    setEditCoverUrl('');
    setCoverEditOpen(false);
    setStatus('copertina aggiornata ✓');
  };

  return (
    <div className="space-y-4">
      {/* Main LCD player */}
      <div className="lcd-box p-3.5 sm:p-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-20 w-20 flex-none items-center justify-center overflow-hidden rounded-lg border-2 border-white/50 bg-black/25 sm:h-24 sm:w-24">
            {resolvedCover && !coverErr ? (
              <img
                src={resolvedCover}
                alt={current?.title || 'cover'}
                className="h-full w-full object-cover"
                onError={() => setCoverErr(true)}
              />
            ) : (
              <span className="arcade-font text-lg text-[#fff7c2]">♪</span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="truncate font-[var(--font-title)] text-[14px] font-bold text-[#fff7c2] sm:text-[15px]">
              {current?.title || 'nessun brano'}
            </div>
            <div className="truncate text-[12px] opacity-90">
              {current?.artist || '—'}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                className="rounded border border-white/40 bg-black/25 px-2 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                onClick={() => setCoverEditOpen((v) => !v)}
              >
                {coverEditOpen ? 'chiudi cover' : '✎ cover'}
              </button>
            </div>
          </div>
        </div>

        {/* Seek bar */}
        <div className="mt-3 space-y-1">
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 100}
            step={0.1}
            value={Math.min(currentTime, duration > 0 ? duration : 100)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="retro-slider w-full"
            aria-label="Posizione brano"
          />
          <div className="flex justify-between text-[11px] font-bold tabular-nums opacity-90">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Transport buttons */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            className="retro-btn small-btn"
            onClick={onPrev}
            disabled={tracks.length === 0}
          >
            ◄◄ PREV
          </button>
          <button
            type="button"
            className="retro-btn small-btn pink-accent"
            onClick={onTogglePlay}
            disabled={tracks.length === 0}
          >
            {isPlaying ? '❚❚ PAUSE' : '► PLAY'}
          </button>
          <button
            type="button"
            className="retro-btn small-btn"
            onClick={onNext}
            disabled={tracks.length === 0}
          >
            NEXT ►►
          </button>
        </div>
      </div>

      {/* Inline cover editor */}
      {coverEditOpen && current && (
        <div className="add-panel unfold">
          <div className="font-[var(--font-title)] text-[12px] font-bold">
            cambia copertina di “{current.title}”
          </div>
          <input
            type="file"
            accept="image/*"
            className="retro-input text-[12px]"
            onChange={(e) => handleCoverFile(e.target.files?.[0])}
          />
          <div className="flex gap-2">
            <input
              type="url"
              className="retro-input"
              placeholder="oppure incolla link immagine..."
              value={editCoverUrl}
              onChange={(e) => setEditCoverUrl(e.target.value)}
            />
            <button
              type="button"
              className="retro-btn small-btn green-accent"
              onClick={handleCoverUrlSave}
            >
              SALVA
            </button>
          </div>
        </div>
      )}

      {/* Playlist header + add button */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-[var(--font-title)] text-[13px] font-bold">
            PLAYLIST ({tracks.length})
          </div>
          <p className="helper-text">carica brani dal dispositivo (salvati localmente)</p>
        </div>
        <button
          type="button"
          className={`plus-btn ${addOpen ? 'open' : ''}`}
          onClick={() => setAddOpen((v) => !v)}
          aria-label="Aggiungi brano"
          title="Aggiungi brano"
        >
          +
        </button>
      </div>

      {status && <p className="helper-text font-bold">{status}</p>}

      {addOpen && (
        <form className="add-panel unfold" onSubmit={handleAddSubmit}>
          <div className="font-[var(--font-title)] text-[12px] font-bold">
            + nuovo brano
          </div>
          <input
            type="text"
            className="retro-input"
            placeholder="titolo canzone"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="text"
            className="retro-input"
            placeholder="artista"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
          />
          <label className="text-[11px] font-bold">
            file audio *
            <input
              type="file"
              accept="audio/*"
              className="retro-input mt-1 text-[12px]"
              onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
            />
          </label>
          <label className="text-[11px] font-bold">
            copertina (opzionale)
            <input
              type="file"
              accept="image/*"
              className="retro-input mt-1 text-[12px]"
              onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
            />
          </label>
          <input
            type="url"
            className="retro-input"
            placeholder="oppure URL copertina"
            value={coverUrl}
            onChange={(e) => setCoverUrl(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="retro-btn small-btn"
              onClick={() => setAddOpen(false)}
            >
              annulla
            </button>
            <button
              type="submit"
              className="retro-btn small-btn pink-accent"
              disabled={saving}
            >
              {saving ? 'salvo...' : 'AGGIUNGI'}
            </button>
          </div>
        </form>
      )}

      {/* Tracklist */}
      <div className="space-y-2">
        {tracks.map((track, idx) => {
          const active = idx === currentTrackIdx;
          return (
            <div
              key={track.id}
              className={`retro-card flex items-center justify-between gap-2 p-2.5 ${
                active ? 'ring-2 ring-[var(--pink)]' : ''
              }`}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left text-inherit"
                onClick={() => onSelectTrack(idx, true)}
              >
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded border border-[var(--border-dark)] bg-[var(--pink)] text-[11px] font-bold text-white">
                  {active && isPlaying ? '❚❚' : idx + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold">
                    {track.title}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--ink-soft)]">
                    {track.artist}
                  </span>
                </span>
              </button>
              {track.custom && (
                <button
                  type="button"
                  className="delete-note-btn"
                  onClick={() => onDeleteTrack(track)}
                  aria-label={`Elimina ${track.title}`}
                >
                  elimina
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
