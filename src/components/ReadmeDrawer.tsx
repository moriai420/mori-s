import { useEffect, useState } from 'react';
import { CHANGELOG, STORAGE_KEYS } from '../data/defaults';
import { lsGet, lsSet } from '../lib/storage';
import type { AppSettings } from '../types';

export function ReadmeDrawer({
  settings,
  onUpdateSettings,
}: {
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [away, setAway] = useState(false);

  // Preserve auto-hide on scroll behavior from original readme.js
  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setAway(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAway(false), 650);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  const pages = [
    {
      title: '★ benvenuta',
      content: (
        <div className="space-y-2.5 text-[13px] leading-relaxed">
          <p>
            questo è il tuo spazio: musica, foto, Pac-Man anni ’80, diario privato e strumenti
            quotidiani.
          </p>
          <p>
            tutto resta salvato <strong>sul tuo dispositivo</strong>. ricorda di fare ogni tanto un{' '}
            <strong>backup</strong> dalle impostazioni (⚙).
          </p>
        </div>
      ),
    },
    {
      title: '★ la stella & barra rapida',
      content: (
        <div className="space-y-2.5 text-[13px] leading-relaxed">
          <p>
            il tasto <strong>stella</strong> accanto al titolo ora ha sfondo pieno e un piccolo
            brillio nell’angolo così è subito visibile. apre <strong>aura</strong>,{' '}
            <strong>habits</strong>, <strong>countdown</strong> e <strong>items wishlist</strong>.
          </p>
          <p>
            subito sotto la barra <strong>CHANNEL</strong> trovi la nuova striscia compatta{' '}
            <strong>WISHLIST · DAILY MEME · GENSHIN</strong>: integrata nella console, senza più
            bottoni flottanti ingombranti.
          </p>
        </div>
      ),
    },
    {
      title: 'XD pac-man anni ’80',
      content: (
        <div className="space-y-2.5 text-[13px] leading-relaxed">
          <p>
            ora Pac-Man <strong>non parte da solo</strong>: clicca il bottone giallo{' '}
            <strong>PLAY</strong> in mezzo allo schermo.
          </p>
          <p>
            parte il countdown <strong>READY! · 3 · 2 · 1 · GO!</strong> con la melodia originale
            anni ’80, il punteggio in alto (<strong>1UP</strong>, <strong>HIGH SCORE</strong>, vite),
            la sirena di sottofondo dinamica e i classici effetti <strong>waka-waka</strong>.
          </p>
        </div>
      ),
    },
    {
      title: '⚙ tema e accessibilità',
      content: (
        <div className="space-y-3 text-[13px]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[var(--border-dark)]">
            <span className="font-bold text-xs">tema</span>
            <div className="flex gap-1">
              {(['classico', 'notte', 'contrasto'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, theme: t })}
                  className={`retro-btn small-btn text-[10px] ${settings.theme === t ? 'active-sub' : ''}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[var(--border-dark)]">
            <span className="font-bold text-xs">dimensione testo</span>
            <div className="flex gap-1">
              {(['piccolo', 'normale', 'grande'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, size: sz })}
                  className={`retro-btn small-btn text-[10px] ${settings.size === sz ? 'active-sub' : ''}`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-[var(--border-dark)]">
            <span className="font-bold text-xs">meno animazioni</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, calm: !settings.calm })}
              className={`retro-btn small-btn text-[10px] ${settings.calm ? 'active-sub' : ''}`}
            >
              {settings.calm ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-xs">suoni &amp; musica</span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, sound: !settings.sound })}
              className={`retro-btn small-btn text-[10px] ${settings.sound ? 'active-sub' : ''}`}
            >
              {settings.sound ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      ),
    },
    {
      title: '🆕 novità',
      content: (
        <div className="space-y-2.5 text-[12px]">
          {CHANGELOG.map((entry) => (
            <div key={entry.v} className="retro-card p-2.5">
              <div className="font-bold mb-1">
                v{entry.v} · {entry.date}
              </div>
              <ul className="list-disc pl-4 space-y-1 m-0">
                {entry.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ),
    },
  ];

  const openModal = () => {
    setPage(0);
    setOpen(true);
    if (lsGet<string>(STORAGE_KEYS.readmeSeen, '') !== '1') {
      lsSet(STORAGE_KEYS.readmeSeen, '1');
    }
  };

  return (
    <>
      {/* Preserved bottom-left READ-ME.EXE button */}
      <button
        type="button"
        onClick={openModal}
        className={`rm-icon ${away && !open ? 'rm-away' : ''}`}
        aria-label="Apri read-me.exe"
      >
        <span className="rm-icon-img" aria-hidden="true">
          📄
        </span>
        <span className="rm-icon-label">read-me.exe</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[200] grid place-items-center bg-[#190f32]/65 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="read-me.exe"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="panel w-full max-w-[440px] max-h-[86dvh] flex flex-col">
            <div className="window-header">
              <span>◈ READ-ME.EXE</span>
              <button
                type="button"
                className="retro-btn small-btn pink-accent"
                onClick={() => setOpen(false)}
                aria-label="Chiudi read-me"
              >
                ✕
              </button>
            </div>

            <div className="panel-body overflow-y-auto">
              <h2 className="text-base font-bold mb-3 mt-0" style={{ fontFamily: 'var(--font-title)' }}>
                {pages[page].title}
              </h2>
              {pages[page].content}
            </div>

            <div className="flex justify-center gap-1.5 py-2 border-t border-[var(--border-dark)]/20">
              {pages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPage(idx)}
                  aria-label={`Pagina ${idx + 1}`}
                  className="w-2.5 h-2.5 rounded-full border border-[var(--border-dark)] cursor-pointer p-0"
                  style={{ background: idx === page ? 'var(--pink)' : '#fff' }}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1">
              <button
                type="button"
                className="retro-btn small-btn"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                ◀ INDIETRO
              </button>
              <span className="text-[11px] font-bold tabular-nums">
                {page + 1}/{pages.length}
              </span>
              <button
                type="button"
                className="retro-btn small-btn green-accent"
                onClick={() => {
                  if (page === pages.length - 1) setOpen(false);
                  else setPage((p) => Math.min(pages.length - 1, p + 1));
                }}
              >
                {page === pages.length - 1 ? 'FINE ✓' : 'AVANTI ▶'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
