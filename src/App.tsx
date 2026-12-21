import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STYLE,
  DEFAULT_TRACKS,
  EGG_MESSAGES,
  SITE_INFO,
  STORAGE_KEYS,
} from './data/defaults';
import { dropRef, fileToImageBlob, lsGet, lsSet, resolveRef, storeBlob, uid } from './lib/storage';
import { DailyMemeModal, EggModal, LockScreenModal, MascotTag } from './components/ExtraModals';
import { ReadmeDrawer } from './components/ReadmeDrawer';
import { SettingsModal } from './components/SettingsModal';
import { StarHubButton, StarHubModal } from './components/StarHub';
import { BoxTab } from './components/tabs/BoxTab';
import { DiaryTab } from './components/tabs/DiaryTab';
import { GamesTab } from './components/tabs/GamesTab';
import { HomeTab } from './components/tabs/HomeTab';
import { MemoriesTab } from './components/tabs/MemoriesTab';
import { Mp3Tab } from './components/tabs/Mp3Tab';
import type { AppSettings, MainTab, StarPanel, StyleConfig, Track } from './types';

const TAB_LABELS: { id: MainTab; label: string; header: string; tag: string }[] = [
  { id: 'letter', label: 'HOME', header: 'HOME.EXE', tag: 'HOME' },
  { id: 'playlist', label: 'MP3', header: 'PLAYER.MP3', tag: 'AUDIO' },
  { id: 'memories', label: 'MEMORIES', header: 'MEMORIES.DIR', tag: 'FOTO' },
  { id: 'arcade', label: 'GAMES', header: 'ARCADE.ROM', tag: '80S' },
  { id: 'diary', label: 'DIARY', header: 'DIARY.TXT', tag: 'PRIVATO' },
  { id: 'box', label: 'BOX', header: 'TOOLBOX.SYS', tag: 'EXTRA' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('letter');
  const [styleConfig, setStyleConfig] = useState<StyleConfig>(() => ({
    ...DEFAULT_STYLE,
    ...lsGet<Partial<StyleConfig>>(STORAGE_KEYS.style, {}),
  }));
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...lsGet<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));

  const [customTracks, setCustomTracks] = useState<Track[]>(() =>
    lsGet<Track[]>(STORAGE_KEYS.tracks, []),
  );
  const [coverOverrides, setCoverOverrides] = useState<Record<string, string>>(() =>
    lsGet<Record<string, string>>(STORAGE_KEYS.coverOverrides, {}),
  );

  const tracks: Track[] = [...DEFAULT_TRACKS, ...customTracks].map((t) => ({
    ...t,
    cover: coverOverrides[t.id] || t.cover,
  }));

  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [starMenuOpen, setStarMenuOpen] = useState(false);
  const [starPanel, setStarPanel] = useState<StarPanel>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [memeOpen, setMemeOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [eggMsg, setEggMsg] = useState<string | null>(null);
  const titleTapRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
  );

  // Live clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Apply theme, typography scale, calm mode, custom colors and background
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.ssTheme = settings.theme;
    root.dataset.ssSize = settings.size;
    root.dataset.ssCalm = settings.calm ? '1' : '0';
  }, [settings]);

  useEffect(() => {
    let alive = true;
    const root = document.documentElement;
    root.style.setProperty('--pink', styleConfig.primaryColor || DEFAULT_STYLE.primaryColor);
    root.style.setProperty('--green', styleConfig.secondaryColor || DEFAULT_STYLE.secondaryColor);
    root.style.setProperty('--lcd-bg', styleConfig.secondaryColor || DEFAULT_STYLE.secondaryColor);
    document.title = styleConfig.ownerName
      ? `SOFT.SIGNAL // ${styleConfig.ownerName.toUpperCase()}`
      : SITE_INFO.name;

    if (styleConfig.bgMode === 'color') {
      root.style.setProperty(
        '--custom-bg-image',
        `linear-gradient(135deg, ${styleConfig.primaryColor}, ${styleConfig.secondaryColor})`,
      );
    } else if (styleConfig.bgMode === 'custom-image' && styleConfig.bgRef) {
      resolveRef(styleConfig.bgRef).then((url) => {
        if (!alive) return;
        if (url) root.style.setProperty('--custom-bg-image', `url("${url}")`);
        else root.style.removeProperty('--custom-bg-image');
      });
    } else {
      root.style.removeProperty('--custom-bg-image');
    }

    return () => {
      alive = false;
    };
  }, [styleConfig]);

  // Subtle floating heart clicks when calm mode is off
  useEffect(() => {
    if (settings.calm) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, canvas')) return;
      const el = document.createElement('span');
      el.className = 'fx-heart';
      el.textContent = Math.random() > 0.5 ? '✦' : '♥';
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      el.style.color = Math.random() > 0.5 ? styleConfig.primaryColor : '#fff7c2';
      el.style.fontSize = `${12 + Math.random() * 6}px`;
      el.style.setProperty('--dx', `${(Math.random() - 0.5) * 44}px`);
      document.body.appendChild(el);
      window.setTimeout(() => el.remove(), 920);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [settings.calm, styleConfig.primaryColor]);

  // Close star dropdown on outside click
  useEffect(() => {
    if (!starMenuOpen) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t?.closest('#starFab') && !t?.closest('.star-dropdown')) {
        setStarMenuOpen(false);
      }
    };
    window.addEventListener('click', onClick);
    return () => window.removeEventListener('click', onClick);
  }, [starMenuOpen]);

  // Resolve and load active audio track into single persistent <audio>
  const currentTrack = tracks[currentTrackIdx] || null;
  useEffect(() => {
    let alive = true;
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    resolveRef(currentTrack.src).then((url) => {
      if (!alive || !audioRef.current) return;
      if (audioRef.current.getAttribute('data-src') !== url) {
        audioRef.current.src = url;
        audioRef.current.setAttribute('data-src', url);
        setCurrentTime(0);
        setDuration(0);
      }
      if (isPlaying && url) {
        audioRef.current.play().catch(() => setIsPlaying(false));
      }
    });

    return () => {
      alive = false;
    };
  }, [currentTrack?.src, isPlaying]);

  const handleUpdateStyle = useCallback((cfg: StyleConfig) => {
    setStyleConfig(cfg);
    lsSet(STORAGE_KEYS.style, cfg);
  }, []);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    lsSet(STORAGE_KEYS.settings, next);
  }, []);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || tracks.length === 0) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [isPlaying, tracks.length]);

  const handleSelectTrack = useCallback((idx: number, autoPlay = true) => {
    setCurrentTrackIdx(idx);
    if (autoPlay) setIsPlaying(true);
  }, []);

  const handlePrevTrack = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentTrackIdx((i) => (i - 1 + tracks.length) % tracks.length);
  }, [tracks.length]);

  const handleNextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentTrackIdx((i) => (i + 1) % tracks.length);
  }, [tracks.length]);

  const handleSeek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  const handleAddTrack = async (payload: {
    title: string;
    artist: string;
    audioFile: File;
    coverFile?: File;
    coverUrl?: string;
  }) => {
    const audioRefKey = await storeBlob('aud', payload.audioFile);
    let coverVal = payload.coverUrl || '';
    if (payload.coverFile) {
      const imgBlob = await fileToImageBlob(payload.coverFile, 800, 0.85);
      coverVal = await storeBlob('cov', imgBlob);
    }
    const newTrack: Track = {
      id: uid('trk'),
      title: payload.title,
      artist: payload.artist,
      src: audioRefKey,
      cover: coverVal,
      custom: true,
      audioRef: audioRefKey,
      coverRef: coverVal.startsWith('idb:') ? coverVal : undefined,
    };
    const next = [...customTracks, newTrack];
    setCustomTracks(next);
    lsSet(STORAGE_KEYS.tracks, next);
  };

  const handleDeleteTrack = async (track: Track) => {
    await dropRef(track.audioRef);
    await dropRef(track.coverRef);
    const next = customTracks.filter((t) => t.id !== track.id);
    setCustomTracks(next);
    lsSet(STORAGE_KEYS.tracks, next);
    if (currentTrackIdx >= DEFAULT_TRACKS.length + next.length) {
      setCurrentTrackIdx(0);
      setIsPlaying(false);
    }
  };

  const handleUpdateCover = async (trackId: string, file?: File, url?: string) => {
    let val = url || '';
    if (file) {
      const blob = await fileToImageBlob(file, 800, 0.85);
      val = await storeBlob('cov', blob);
    }
    if (!val) return;
    const next = { ...coverOverrides, [trackId]: val };
    setCoverOverrides(next);
    lsSet(STORAGE_KEYS.coverOverrides, next);
  };

  const handlePlayTrackId = (trackId: string) => {
    const idx = tracks.findIndex((t) => t.id === trackId);
    if (idx >= 0) {
      setCurrentTrackIdx(idx);
      setIsPlaying(true);
    }
  };

  const handleTitleTap = () => {
    const now = Date.now();
    if (now - titleTapRef.current.last > 2400) {
      titleTapRef.current.count = 0;
    }
    titleTapRef.current.last = now;
    titleTapRef.current.count += 1;
    if (titleTapRef.current.count >= 7) {
      titleTapRef.current.count = 0;
      setEggMsg(EGG_MESSAGES.title);
    }
  };

  const currentTabMeta = TAB_LABELS.find((t) => t.id === activeTab) || TAB_LABELS[0];

  return (
    <div className="device-shell">
      {/* Persistent audio element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={handleNextTrack}
      />

      {/* Top console bar: solid high-visibility Star button + title | clock + settings */}
      <header className="top-bar">
        <div className="brand-block">
          <StarHubButton
            open={starMenuOpen}
            onToggle={() => setStarMenuOpen((v) => !v)}
            onSelect={(p) => {
              setStarMenuOpen(false);
              setStarPanel(p);
            }}
          />
          <h1 className="main-title" onClick={handleTitleTap} title={SITE_INFO.name}>
            {styleConfig.ownerName
              ? `SOFT.SIGNAL // ${styleConfig.ownerName.toUpperCase()}`
              : SITE_INFO.name}
          </h1>
        </div>

        <div className="flex flex-none items-center gap-1.5">
          <div className="lcd-pill" aria-label="Ora locale">
            {clock}
          </div>
          <button
            type="button"
            className="retro-btn small-btn px-2.5"
            onClick={() => setSettingsOpen(true)}
            aria-label="Impostazioni"
            title="Impostazioni"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* Signal LCD channel bar */}
      <div className="lcd-screen">
        <span className="truncate font-bold">CHANNEL: {currentTabMeta.header}</span>
        <button
          type="button"
          className="lcd-track"
          onClick={handleTogglePlay}
          title="Riproduci / Pausa"
        >
          {isPlaying ? '♪ ' : '▸ '}
          {currentTrack ? currentTrack.title : 'NO TRACK'}
        </button>
      </div>

      {/* Integrated Quick Dock (replaces the old bulky floating EXTRA button) */}
      <nav className="quick-dock" aria-label="Scorciatoie rapide">
        <button
          type="button"
          className="quick-dock-btn is-wishlist"
          onClick={() => setStarPanel('wishlist')}
        >
          <span aria-hidden="true">✦</span>
          <span>WISHLIST</span>
        </button>
        <button
          type="button"
          className="quick-dock-btn is-meme"
          onClick={() => setMemeOpen(true)}
        >
          <span aria-hidden="true">☺</span>
          <span>DAILY MEME</span>
        </button>
        <a
          href="./genshin/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="quick-dock-btn is-genshin"
        >
          <span aria-hidden="true">◆</span>
          <span>GENSHIN</span>
        </a>
      </nav>

      {/* Primary 6-tab navigation */}
      <nav className="tab-nav" aria-label="Sezioni principali">
        {TAB_LABELS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Main content panel */}
      <main className="panel">
        <div className="window-header">
          <span>{currentTabMeta.header}</span>
          <span className="win-tag">{currentTabMeta.tag}</span>
        </div>
        <div className="panel-body">
          {activeTab === 'letter' && <HomeTab ownerName={styleConfig.ownerName} />}
          {activeTab === 'playlist' && (
            <Mp3Tab
              tracks={tracks}
              currentTrackIdx={currentTrackIdx}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              onSelectTrack={handleSelectTrack}
              onTogglePlay={handleTogglePlay}
              onPrev={handlePrevTrack}
              onNext={handleNextTrack}
              onSeek={handleSeek}
              onAddTrack={handleAddTrack}
              onDeleteTrack={handleDeleteTrack}
              onUpdateCover={handleUpdateCover}
            />
          )}
          {activeTab === 'memories' && (
            <MemoriesTab tracks={tracks} onPlayTrackId={handlePlayTrackId} />
          )}
          {activeTab === 'arcade' && <GamesTab soundEnabled={settings.sound} />}
          {activeTab === 'diary' && <DiaryTab />}
          {activeTab === 'box' && <BoxTab />}
        </div>
      </main>

      {/* Global overlays */}
      <StarHubModal
        panel={starPanel}
        onClose={() => setStarPanel(null)}
        onOpenPanel={(p) => setStarPanel(p)}
        onGoTab={(tab) => {
          setStarPanel(null);
          setActiveTab(tab);
        }}
        styleConfig={styleConfig}
        onUpdateStyle={handleUpdateStyle}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onPrevTrack={handlePrevTrack}
        onNextTrack={handleNextTrack}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        styleConfig={styleConfig}
        onUpdateStyle={handleUpdateStyle}
        onLockNow={() => {
          setSettingsOpen(false);
          setLocked(true);
        }}
      />

      <DailyMemeModal open={memeOpen} onClose={() => setMemeOpen(false)} />
      <LockScreenModal open={locked} onUnlock={() => setLocked(false)} />
      <EggModal message={eggMsg} onClose={() => setEggMsg(null)} />
      <MascotTag visible={styleConfig.showPetGif} />
      <ReadmeDrawer settings={settings} onUpdateSettings={handleUpdateSettings} />
    </div>
  );
}
