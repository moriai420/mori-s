import { useMemo, useState } from 'react';
import {
  ASCII_ART,
  FORTUNES,
  LETTER_PARAGRAPHS,
  SITE_INFO,
  STORAGE_KEYS,
} from '../../data/defaults';
import { daysBetween, lsGet, lsSet, todayKey } from '../../lib/storage';

function getDailyFortune(): { date: string; text: string } {
  const today = todayKey();
  const saved = lsGet<{ date: string; text: string } | null>(STORAGE_KEYS.cookie, null);
  if (saved && saved.date === today && saved.text) return saved;
  const seed = today.split('-').reduce((acc, part) => acc + parseInt(part, 10), 0);
  const text = FORTUNES[seed % FORTUNES.length];
  const entry = { date: today, text };
  lsSet(STORAGE_KEYS.cookie, entry);
  return entry;
}

export function HomeTab({ ownerName }: { ownerName: string }) {
  const [letterOpen, setLetterOpen] = useState(false);
  const [cookieOpen, setCookieOpen] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [fortune] = useState(() => getDailyFortune());

  const stats = useMemo(() => {
    const now = new Date();
    const [fy, fm, fd] = SITE_INFO.friendSince.split('-').map(Number);
    const friendDays = Math.max(0, daysBetween(new Date(fy, fm - 1, fd), now));

    let nextBday = new Date(now.getFullYear(), SITE_INFO.birthday.month - 1, SITE_INFO.birthday.day);
    if (daysBetween(now, nextBday) < 0) {
      nextBday = new Date(now.getFullYear() + 1, SITE_INFO.birthday.month - 1, SITE_INFO.birthday.day);
    }
    const bdayDays = daysBetween(now, nextBday);
    return { friendDays, bdayDays };
  }, []);

  const handleOpenCookie = () => {
    setShaking(false);
    window.requestAnimationFrame(() => setShaking(true));
    window.setTimeout(() => {
      setShaking(false);
      setCookieOpen(true);
    }, 360);
  };

  return (
    <div className="space-y-4">
      {/* Greeting + counters */}
      <div className="lcd-box p-3.5 text-center sm:p-4">
        <div className="text-[11px] uppercase tracking-[0.14em] opacity-85">
          welcome back
        </div>
        <div className="mt-1 font-[var(--font-title)] text-lg font-bold text-[#fff7c2] sm:text-xl">
          {ownerName ? `ciao, ${ownerName}!` : 'ciao! ✦'}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-white/30 bg-black/20 p-2.5">
            <div className="arcade-font text-base text-[#fff7c2] sm:text-lg">
              {stats.friendDays}
            </div>
            <div className="mt-1 text-[10px] tracking-wide opacity-90">
              giorni insieme
            </div>
          </div>
          <div className="rounded-lg border border-white/30 bg-black/20 p-2.5">
            <div className="arcade-font text-base text-[#fff7c2] sm:text-lg">
              {stats.bdayDays === 0 ? 'OGGI!' : stats.bdayDays}
            </div>
            <div className="mt-1 text-[10px] tracking-wide opacity-90">
              {stats.bdayDays === 0 ? 'buon compleanno!!' : 'al 27 aprile'}
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Christmas letter */}
      <div className="retro-card overflow-hidden">
        <button
          type="button"
          className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent p-3.5 text-left"
          onClick={() => setLetterOpen((v) => !v)}
          aria-expanded={letterOpen}
        >
          <div className="min-w-0">
            <div className="font-[var(--font-title)] text-[13px] font-bold">
              ✉ letter.txt
            </div>
            <div className="helper-text">una lettera tutta per te</div>
          </div>
          <span className="retro-btn small-btn pink-accent">
            {letterOpen ? 'chiudi ▲' : 'apri ▼'}
          </span>
        </button>

        {letterOpen && (
          <div className="unfold border-t-2 border-dashed border-[var(--border-dark)]/30 p-4 space-y-3">
            {LETTER_PARAGRAPHS.map((paragraph, i) => (
              <p key={i} className="m-0 text-[13px] leading-relaxed">
                {paragraph}
              </p>
            ))}
            <pre
              className="m-0 overflow-x-auto rounded-md border border-[var(--border-dark)]/20 bg-black/5 p-2.5 text-center text-[10px] leading-[1.15] sm:text-[11px]"
              aria-label="ASCII art"
            >
              {ASCII_ART}
            </pre>
            <p className="m-0 text-right font-[var(--font-title)] text-[13px] font-bold text-[var(--pink)]">
              ti voglio bene, serena☆
            </p>
          </div>
        )}
      </div>

      {/* Daily fortune cookie */}
      <div className="retro-card space-y-3 p-4 text-center">
        <div className="flex items-center justify-between">
          <span className="font-[var(--font-title)] text-[12px] font-bold">
            ✦ biscotto del giorno
          </span>
          <span className="helper-text">{fortune.date}</span>
        </div>

        <button
          type="button"
          onClick={handleOpenCookie}
          className={`mx-auto flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--border-dark)] bg-[#f7d99c] text-3xl shadow-[3px_3px_0_var(--border-dark)] transition-transform active:translate-y-0.5 ${
            shaking ? 'cookie-shake' : ''
          }`}
          aria-label="Apri il biscotto della fortuna"
        >
          🥠
        </button>

        {!cookieOpen ? (
          <p className="helper-text">tocca il biscotto per il messaggio di oggi</p>
        ) : (
          <div className="unfold rounded-lg border-2 border-dashed border-[var(--pink)] bg-[#f8f5ff] p-3 text-[13px] font-medium leading-relaxed text-[#2a2147]">
            “{fortune.text}”
          </div>
        )}
      </div>
    </div>
  );
}
