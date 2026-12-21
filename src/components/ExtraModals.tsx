import { useEffect, useRef, useState } from 'react';
import { SITE_INFO, STORAGE_KEYS } from '../data/defaults';
import { hashPin, lsGet } from '../lib/storage';

export function LockScreenModal({
  open,
  onUnlock,
}: {
  open: boolean;
  onUnlock: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [bakaFlash, setBakaFlash] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = code.trim();
    const customHash = lsGet<string>(STORAGE_KEYS.pinSite, '');
    const ok = customHash
      ? (await hashPin('site', entered)) === customHash
      : entered === SITE_INFO.unlockCode;

    if (ok) {
      setError('');
      setCode('');
      onUnlock();
      return;
    }

    setError('CODICE ERRATO!');
    setCode('');
    setBakaFlash(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setBakaFlash(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{
        background: 'rgba(12, 18, 28, 0.82)',
        backdropFilter: 'blur(8px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Blocco accesso"
    >
      <div className="panel w-full max-w-[360px] unfold">
        <div className="window-header">
          <span>ACCESS_CODE.EXE</span>
          <span className="win-tag">LOCKED</span>
        </div>
        <div className="panel-body space-y-3 text-center">
          <div className="lcd-box p-3 text-center">
            <div className="arcade-font text-[11px] tracking-wider text-[#fff7c2]">
              {SITE_INFO.name}
            </div>
            <div className="mt-1 text-[11px] opacity-90">
              inserisci il codice per accedere
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={8}
              className="retro-input text-center font-bold tracking-[0.35em]"
              placeholder="••••"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-label="Codice di sblocco"
            />
            {error && (
              <div className="text-[12px] font-bold text-[#c92a5e]">{error}</div>
            )}
            <button type="submit" className="retro-btn pink-accent w-full">
              SBLOCCA
            </button>
          </form>

          <p className="helper-text">
            codice predefinito: <b>{SITE_INFO.unlockCode}</b>
          </p>
        </div>
      </div>

      {bakaFlash && (
        <div
          className="fixed inset-0 z-[220] flex flex-col items-center justify-center gap-3 p-6 text-center"
          style={{ background: 'rgba(201, 42, 94, 0.94)' }}
        >
          <div className="arcade-font text-4xl text-[#fff7c2] arcade-blink sm:text-5xl">
            BAKA!!
          </div>
          <div className="font-mono text-sm font-bold text-white">
            (╬▔皿▔)╯ codice sbagliato!
          </div>
        </div>
      )}
    </div>
  );
}

export function DailyMemeModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [showEmbed, setShowEmbed] = useState(false);

  if (!open) return null;

  const todayLabel = new Date().toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-3"
      style={{ background: 'rgba(18, 12, 34, 0.72)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Daily Meme"
    >
      <div className="panel w-full max-w-[460px] unfold">
        <div className="window-header">
          <span>DAILY_MEME.JPG</span>
          <button
            type="button"
            className="retro-btn small-btn"
            onClick={onClose}
            aria-label="Chiudi Daily Meme"
          >
            ✕
          </button>
        </div>
        <div className="panel-body space-y-3">
          <div className="lcd-box flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
            <span>☺ meme del giorno</span>
            <span className="text-[#fff7c2]">{todayLabel}</span>
          </div>

          {!showEmbed ? (
            <div className="retro-card space-y-3 p-4 text-center">
              <div className="text-3xl" aria-hidden="true">
                (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧
              </div>
              <p className="m-0 text-[13px] font-bold">
                daily meme collegato a google drive
              </p>
              <p className="helper-text leading-relaxed">
                quando pubblichi il sito con la cartella <b>daily-meme/daily-meme.html</b>,
                qui dentro si apre direttamente il meme casuale del giorno dalla tua libreria.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  className="retro-btn green-accent small-btn"
                  onClick={() => setShowEmbed(true)}
                >
                  APRI PAGINA LOCALE
                </button>
                <button
                  type="button"
                  className="retro-btn small-btn"
                  onClick={onClose}
                >
                  CHIUDI
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <iframe
                title="Daily Meme"
                src="./daily-meme/daily-meme.html"
                className="h-[360px] w-full rounded-lg border-2 border-[var(--border-dark)] bg-white"
              />
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  className="retro-btn small-btn"
                  onClick={() => setShowEmbed(false)}
                >
                  ← info
                </button>
                <a
                  href="./daily-meme/daily-meme.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="retro-btn small-btn pink-accent no-underline"
                >
                  apri in scheda ↗
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MascotTag({ visible }: { visible: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [imgError, setImgError] = useState(false);
  const dragRef = useRef<{ dx: number; dy: number; dragging: boolean }>({
    dx: 0,
    dy: 0,
    dragging: false,
  });

  if (!visible) return null;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      dragging: true,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const x = Math.max(6, Math.min(window.innerWidth - 82, e.clientX - dragRef.current.dx));
    const y = Math.max(6, Math.min(window.innerHeight - 92, e.clientY - dragRef.current.dy));
    setPos({ x, y });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current.dragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="pet-gif-box"
      style={
        pos
          ? {
              left: pos.x,
              top: pos.y,
              right: 'auto',
            }
          : undefined
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title="Trascinami dove vuoi!"
    >
      <div className="mt-1 flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-dark)] bg-white/80">
        {!imgError ? (
          <img
            src="assets/foto/icona-sito.gif"
            alt="Mascot"
            className="h-full w-full object-cover"
            draggable={false}
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="select-none text-[13px] font-bold text-[var(--ink)]">
            (◕‿◕)
          </span>
        )}
      </div>
      <div className="mt-1 text-center text-[9px] font-bold tracking-wider text-[var(--ink-soft)]">
        MORI
      </div>
    </div>
  );
}

export function EggModal({
  message,
  onClose,
}: {
  message: string | null;
  onClose: () => void;
}) {
  if (!message) return null;

  return (
    <div
      className="fixed inset-0 z-[180] flex items-center justify-center p-4"
      style={{ background: 'rgba(18, 12, 34, 0.72)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Messaggio segreto"
    >
      <div className="panel w-full max-w-[340px] unfold">
        <div className="window-header">
          <span>SECRET.EXE</span>
          <span className="win-tag">★</span>
        </div>
        <div className="panel-body space-y-3 text-center">
          <div className="text-2xl">✦ ( ˘ ³˘)♥ ✦</div>
          <p className="m-0 text-[13px] font-bold leading-relaxed">{message}</p>
          <button type="button" className="retro-btn pink-accent w-full" onClick={onClose}>
            aww ok ♥
          </button>
        </div>
      </div>
    </div>
  );
}
