import { useEffect, useRef, useState } from 'react';
import { SITE_INFO, STORAGE_KEYS } from '../../data/defaults';
import { compressImageToDataUrl, lsGet, lsSet, uid } from '../../lib/storage';
import type { BoxSubTab, SavedSite, TodoItem } from '../../types';

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numCh = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const len = buffer.length * numCh * 2;
  const out = new ArrayBuffer(44 + len);
  const view = new DataView(out);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numCh * 2, true);
  view.setUint16(32, numCh * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const s = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

function downloadIcs(item: TodoItem) {
  const datePart = (item.date || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const timePart = (item.time || '09:00').replace(':', '') + '00';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SOFT.SIGNAL//MORI//IT',
    'BEGIN:VEVENT',
    `UID:${item.id}@softsignal`,
    `DTSTART:${datePart}T${timePart}`,
    `SUMMARY:${item.text}`,
    `DESCRIPTION:${item.note || ''}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${item.text.slice(0, 20).replace(/\s+/g, '_')}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function googleCalUrl(item: TodoItem): string {
  const d = (item.date || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const t = (item.time || '09:00').replace(':', '') + '00';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.text,
    details: item.note || '',
    dates: `${d}T${t}/${d}T${t}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function BoxTab() {
  const [sub, setSub] = useState<BoxSubTab>('todo');

  // TODO state
  const [todos, setTodos] = useState<TodoItem[]>(() => lsGet<TodoItem[]>(STORAGE_KEYS.todo, []));
  const [todoText, setTodoText] = useState('');
  const [todoNote, setTodoNote] = useState('');
  const [todoDate, setTodoDate] = useState('');
  const [todoTime, setTodoTime] = useState('');

  // SITES state
  const [sites, setSites] = useState<SavedSite[]>(() => lsGet<SavedSite[]>(STORAGE_KEYS.sites, []));
  const [siteName, setSiteName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [siteIcon, setSiteIcon] = useState('');

  // MAPS lazy embeds
  const [showItMap, setShowItMap] = useState(false);
  const [showJpMap, setShowJpMap] = useState(false);

  // SUONERIE state
  const [audioBuf, setAudioBuf] = useState<AudioBuffer | null>(null);
  const [audioName, setAudioName] = useState('');
  const [startSec, setStartSec] = useState(0);
  const [lenSec, setLenSec] = useState(15);
  const [fade, setFade] = useState(true);
  const [ringStatus, setRingStatus] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<{ ctx: AudioContext; src: AudioBufferSourceNode } | null>(null);

  const persistTodos = (next: TodoItem[]) => {
    setTodos(next);
    lsSet(STORAGE_KEYS.todo, next);
  };

  const persistSites = (next: SavedSite[]) => {
    setSites(next);
    lsSet(STORAGE_KEYS.sites, next);
  };

  // Draw waveform when buffer/selection updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !audioBuf) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#181426';
    ctx.fillRect(0, 0, w, h);

    const dur = audioBuf.duration;
    const selX = (startSec / dur) * w;
    const selW = (Math.min(lenSec, dur - startSec) / dur) * w;
    ctx.fillStyle = 'rgba(169, 139, 236, 0.32)';
    ctx.fillRect(selX, 0, selW, h);

    const data = audioBuf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    ctx.fillStyle = '#22b3a0';
    for (let x = 0; x < w; x++) {
      let peak = 0;
      const offset = x * step;
      for (let i = 0; i < step && offset + i < data.length; i++) {
        const v = Math.abs(data[offset + i]);
        if (v > peak) peak = v;
      }
      const barH = Math.max(2, peak * (h - 8));
      ctx.fillRect(x, (h - barH) / 2, 1, barH);
    }

    ctx.strokeStyle = '#fff7c2';
    ctx.lineWidth = 2;
    ctx.strokeRect(selX, 1, Math.max(2, selW), h - 2);
  }, [audioBuf, startSec, lenSec]);

  useEffect(() => {
    return () => {
      try {
        previewRef.current?.src.stop();
        previewRef.current?.ctx.close();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleLoadAudio = async (file: File | undefined) => {
    if (!file) return;
    setRingStatus('decodifica audio...');
    try {
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      await ctx.close();
      setAudioBuf(buf);
      setAudioName(file.name.replace(/\.[^/.]+$/, ''));
      setStartSec(0);
      setLenSec(Math.min(29, Math.max(1, Math.round(buf.duration))));
      setRingStatus(`pronto (${buf.duration.toFixed(1)}s)`);
    } catch {
      setRingStatus('formato audio non supportato');
    }
  };

  const stopPreview = () => {
    try {
      previewRef.current?.src.stop();
      previewRef.current?.ctx.close();
    } catch {
      // ignore
    }
    previewRef.current = null;
  };

  const handlePreview = () => {
    if (!audioBuf) return;
    stopPreview();
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    const gain = ctx.createGain();
    const actualLen = Math.min(lenSec, Math.max(0.2, audioBuf.duration - startSec));
    if (fade) {
      gain.gain.setValueAtTime(0.01, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1, ctx.currentTime + Math.min(0.4, actualLen * 0.2));
      gain.gain.setValueAtTime(1, ctx.currentTime + Math.max(0.1, actualLen - 0.5));
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + actualLen);
    }
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0, startSec, actualLen);
    previewRef.current = { ctx, src };
    setRingStatus(`anteprima ${actualLen.toFixed(1)}s...`);
    src.onended = () => setRingStatus('pronto');
  };

  const handleDownloadWav = () => {
    if (!audioBuf) return;
    const sr = audioBuf.sampleRate;
    const actualLen = Math.min(lenSec, Math.max(0.2, audioBuf.duration - startSec));
    const frameStart = Math.floor(startSec * sr);
    const frameCount = Math.max(1, Math.floor(actualLen * sr));
    const offline = new AudioContext();
    const clipped = offline.createBuffer(audioBuf.numberOfChannels, frameCount, sr);
    const fadeFrames = fade ? Math.floor(Math.min(0.5, actualLen * 0.2) * sr) : 0;

    for (let ch = 0; ch < audioBuf.numberOfChannels; ch++) {
      const src = audioBuf.getChannelData(ch);
      const dst = clipped.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        let g = 1;
        if (fadeFrames > 0) {
          if (i < fadeFrames) g = i / fadeFrames;
          else if (i > frameCount - fadeFrames) g = (frameCount - i) / fadeFrames;
        }
        dst[i] = (src[frameStart + i] || 0) * g;
      }
    }
    offline.close();
    const wav = audioBufferToWav(clipped);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(wav);
    a.download = `${audioName || 'suoneria'}.wav`;
    a.click();
    URL.revokeObjectURL(a.href);
    setRingStatus('suoneria WAV scaricata ✓');
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!audioBuf || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const maxStart = Math.max(0, audioBuf.duration - 0.5);
    setStartSec(Math.min(maxStart, Math.round(ratio * audioBuf.duration * 10) / 10));
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoText.trim()) return;
    persistTodos([
      {
        id: uid('td'),
        text: todoText.trim(),
        note: todoNote.trim(),
        date: todoDate,
        time: todoTime,
        done: false,
      },
      ...todos,
    ]);
    setTodoText('');
    setTodoNote('');
    setTodoDate('');
    setTodoTime('');
  };

  const handleAddSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !siteUrl.trim()) return;
    const normalized = /^https?:\/\//i.test(siteUrl.trim())
      ? siteUrl.trim()
      : `https://${siteUrl.trim()}`;
    persistSites([
      ...sites,
      { id: uid('site'), name: siteName.trim(), url: normalized, icon: siteIcon.trim() },
    ]);
    setSiteName('');
    setSiteUrl('');
    setSiteIcon('');
  };

  const handleSiteIconFile = async (file: File | undefined) => {
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 128, 0.85);
    if (dataUrl) setSiteIcon(dataUrl);
  };

  const getFavicon = (url: string) => {
    try {
      const host = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(host)}`;
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            ['todo', 'TODO'],
            ['sites', 'SITES'],
            ['places', 'LUOGHI'],
            ['suonerie', 'SUONERIE'],
          ] as [BoxSubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`retro-btn small-btn px-1 text-[10px] sm:text-[11px] ${
              sub === id ? 'active-sub' : ''
            }`}
            onClick={() => setSub(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'todo' && (
        <div className="space-y-3">
          <form className="add-panel mb-0" onSubmit={handleAddTodo}>
            <input
              type="text"
              className="retro-input"
              placeholder="cosa devi fare? *"
              value={todoText}
              onChange={(e) => setTodoText(e.target.value)}
            />
            <input
              type="text"
              className="retro-input"
              placeholder="note (opzionale)"
              value={todoNote}
              onChange={(e) => setTodoNote(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className="retro-input"
                value={todoDate}
                onChange={(e) => setTodoDate(e.target.value)}
              />
              <input
                type="time"
                className="retro-input"
                value={todoTime}
                onChange={(e) => setTodoTime(e.target.value)}
              />
            </div>
            <button type="submit" className="retro-btn small-btn pink-accent">
              + aggiungi
            </button>
          </form>

          {todos.length === 0 ? (
            <div className="retro-card p-4 text-center helper-text">
              nessun impegno in lista ✦
            </div>
          ) : (
            <div className="space-y-2">
              {todos.map((item) => (
                <div key={item.id} className="retro-card space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 accent-[var(--pink)]"
                        checked={item.done}
                        onChange={() =>
                          persistTodos(
                            todos.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)),
                          )
                        }
                      />
                      <span className={item.done ? 'line-through opacity-55' : ''}>
                        <span className="block text-[13px] font-bold">{item.text}</span>
                        {item.note && (
                          <span className="block text-[11px] text-[var(--ink-soft)]">
                            {item.note}
                          </span>
                        )}
                        {(item.date || item.time) && (
                          <span className="block text-[10px] font-bold text-[var(--green)]">
                            {item.date} {item.time}
                          </span>
                        )}
                      </span>
                    </label>
                    <button
                      type="button"
                      className="delete-note-btn"
                      onClick={() => persistTodos(todos.filter((t) => t.id !== item.id))}
                    >
                      elimina
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className="retro-btn small-btn text-[10px]"
                      onClick={() => downloadIcs(item)}
                    >
                      ↓ .ics
                    </button>
                    <a
                      href={googleCalUrl(item)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="retro-btn small-btn inline-flex items-center text-[10px] no-underline"
                    >
                      + Google Cal ↗
                    </a>
                  </div>
                </div>
              ))}
              {todos.some((t) => t.done) && (
                <button
                  type="button"
                  className="retro-btn small-btn w-full"
                  onClick={() => persistTodos(todos.filter((t) => !t.done))}
                >
                  rimuovi completati
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {sub === 'sites' && (
        <div className="space-y-3">
          <form className="add-panel mb-0" onSubmit={handleAddSite}>
            <input
              type="text"
              className="retro-input"
              placeholder="nome sito *"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
            />
            <input
              type="text"
              className="retro-input"
              placeholder="link (es. youtube.com) *"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
            />
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input
                type="text"
                className="retro-input"
                placeholder="emoji o icona (opzionale)"
                value={siteIcon}
                onChange={(e) => setSiteIcon(e.target.value)}
              />
              <label className="retro-btn small-btn inline-flex items-center">
                img
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleSiteIconFile(e.target.files?.[0])}
                />
              </label>
            </div>
            <button type="submit" className="retro-btn small-btn pink-accent">
              + salva sito
            </button>
          </form>

          {sites.length === 0 ? (
            <div className="retro-card p-4 text-center helper-text">
              salva i tuoi siti preferiti qui sopra ✦
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {sites.map((s) => (
                <div key={s.id} className="retro-card relative p-3 text-center">
                  <button
                    type="button"
                    className="delete-note-btn absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[9px]"
                    onClick={() => persistSites(sites.filter((x) => x.id !== s.id))}
                    aria-label={`Rimuovi ${s.name}`}
                  >
                    ✕
                  </button>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 text-inherit no-underline"
                  >
                    <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-dark)] bg-black/5 text-lg">
                      {s.icon?.startsWith('data:') || s.icon?.startsWith('http') ? (
                        <img src={s.icon} alt="" className="h-full w-full object-cover" />
                      ) : s.icon ? (
                        s.icon
                      ) : (
                        <img
                          src={getFavicon(s.url)}
                          alt=""
                          className="h-6 w-6 object-contain"
                        />
                      )}
                    </span>
                    <span className="w-full truncate font-[var(--font-title)] text-[11px] font-bold">
                      {s.name}
                    </span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === 'places' && (
        <div className="space-y-4">
          <div className="retro-card space-y-2.5 p-4">
            <h3 className="m-0 font-[var(--font-title)] text-[14px] font-bold">
              our maps☆ - italy
            </h3>
            <p className="helper-text m-0">mappa posti da visitare/visitati in italia :x</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="retro-btn small-btn"
                onClick={() => setShowItMap((v) => !v)}
              >
                {showItMap ? 'nascondi' : 'anteprima'}
              </button>
              <a
                href={SITE_INFO.mapsItalyLink}
                target="_blank"
                rel="noopener noreferrer"
                className="retro-btn small-btn pink-accent inline-flex items-center justify-center no-underline"
              >
                ↗ APRI SU MAPS
              </a>
            </div>
            {showItMap && (
              <iframe
                title="mappa luoghi italia"
                src={SITE_INFO.mapsItalyEmbed}
                className="h-[260px] w-full rounded border-2 border-[var(--border-dark)]"
                loading="lazy"
              />
            )}
          </div>

          <hr className="box-sep my-2" />

          <div className="retro-card space-y-2.5 p-4">
            <h3 className="m-0 font-[var(--font-title)] text-[14px] font-bold">
              our maps☆ - japan
            </h3>
            <p className="helper-text m-0">mappa posti da visitare in japan :x</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="retro-btn small-btn"
                onClick={() => setShowJpMap((v) => !v)}
              >
                {showJpMap ? 'nascondi' : 'anteprima'}
              </button>
              <a
                href={SITE_INFO.mapsJapanLink}
                target="_blank"
                rel="noopener noreferrer"
                className="retro-btn small-btn pink-accent inline-flex items-center justify-center no-underline"
              >
                ↗ APRI SU MAPS
              </a>
            </div>
            {showJpMap && (
              <iframe
                title="mappa luoghi giappone"
                src={SITE_INFO.mapsJapanEmbed}
                className="h-[260px] w-full rounded border-2 border-[var(--border-dark)]"
                loading="lazy"
              />
            )}
          </div>
        </div>
      )}

      {sub === 'suonerie' && (
        <div className="retro-card space-y-3 p-3.5">
          <div>
            <div className="font-[var(--font-title)] text-[13px] font-bold">
              ♪ crea suoneria (max 29s)
            </div>
            <p className="helper-text">
              carica un audio, scegli inizio e durata e scarica in .wav
            </p>
          </div>

          <input
            type="file"
            accept="audio/*"
            className="retro-input text-[12px]"
            onChange={(e) => handleLoadAudio(e.target.files?.[0])}
          />

          {ringStatus && <div className="helper-text font-bold">{ringStatus}</div>}

          {audioBuf && (
            <div className="space-y-3">
              <canvas
                ref={canvasRef}
                width={520}
                height={96}
                onClick={handleCanvasClick}
                className="w-full cursor-pointer rounded-md border-2 border-[var(--border-dark)]"
              />

              <label className="block text-[11px] font-bold">
                inizio: {startSec.toFixed(1)}s
                <input
                  type="range"
                  className="retro-slider mt-1 w-full"
                  min={0}
                  max={Math.max(0, audioBuf.duration - 0.5)}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => setStartSec(Number(e.target.value))}
                />
              </label>

              <label className="block text-[11px] font-bold">
                durata: {lenSec.toFixed(1)}s
                <input
                  type="range"
                  className="retro-slider mt-1 w-full"
                  min={1}
                  max={Math.min(29, audioBuf.duration)}
                  step={0.5}
                  value={lenSec}
                  onChange={(e) => setLenSec(Number(e.target.value))}
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-[12px] font-bold">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--pink)]"
                  checked={fade}
                  onChange={(e) => setFade(e.target.checked)}
                />
                dissolvenza inizio / fine
              </label>

              <div className="flex flex-wrap gap-2">
                <button type="button" className="retro-btn small-btn" onClick={handlePreview}>
                  ► anteprima
                </button>
                <button type="button" className="retro-btn small-btn" onClick={stopPreview}>
                  ■ stop
                </button>
                <button
                  type="button"
                  className="retro-btn small-btn green-accent"
                  onClick={handleDownloadWav}
                >
                  ↓ scarica WAV
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
