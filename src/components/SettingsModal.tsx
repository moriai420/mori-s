import { useRef, useState } from 'react';
import { SITE_INFO, STORAGE_KEYS } from '../data/defaults';
import { fileToImageBlob, hashPin, lsGet, lsSet, storeBlob } from '../lib/storage';
import type { StyleConfig } from '../types';

export function SettingsModal({
  open,
  onClose,
  styleConfig,
  onUpdateStyle,
  onLockNow,
}: {
  open: boolean;
  onClose: () => void;
  styleConfig: StyleConfig;
  onUpdateStyle: (cfg: StyleConfig) => void;
  onLockNow: () => void;
}) {
  const [draft, setDraft] = useState<StyleConfig>(styleConfig);
  const [curPin, setCurPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confPin, setConfPin] = useState('');
  const [msg, setMsg] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSaveStyle = () => {
    onUpdateStyle(draft);
    setMsg('stile salvato ✓');
  };

  const handleBgUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const blob = await fileToImageBlob(file, 1600, 0.85);
      const ref = await storeBlob('bg', blob);
      const next: StyleConfig = { ...draft, bgMode: 'custom-image', bgRef: ref };
      setDraft(next);
      onUpdateStyle(next);
      setMsg('sfondo aggiornato ✓');
    } catch {
      setMsg('errore caricamento sfondo');
    }
  };

  const handleChangePin = async () => {
    const saved = lsGet<{ salt: string; hash: string } | null>(STORAGE_KEYS.pinSite, null);
    const curValid = saved
      ? (await hashPin(saved.salt, curPin)) === saved.hash
      : curPin.trim() === SITE_INFO.unlockCode;

    if (!curValid) {
      setMsg('PIN attuale non valido');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin.trim())) {
      setMsg('il nuovo PIN deve avere 4-6 cifre');
      return;
    }
    if (newPin.trim() !== confPin.trim()) {
      setMsg('i due PIN non coincidono');
      return;
    }
    const salt = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const hash = await hashPin(salt, newPin.trim());
    lsSet(STORAGE_KEYS.pinSite, { salt, hash });
    setCurPin('');
    setNewPin('');
    setConfPin('');
    setMsg('PIN aggiornato ✓');
  };

  const handleExport = () => {
    const ls: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k);
      if (v !== null) ls[k] = v;
    }
    const blob = new Blob(
      [JSON.stringify({ app: 'soft-signal-backup', created: new Date().toISOString(), ls }, null, 2)],
      { type: 'application/json' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup-mori-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setMsg('backup esportato ✓');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const ls = data.ls || data;
      Object.entries(ls).forEach(([k, v]) => {
        if (typeof v === 'string') localStorage.setItem(k, v);
      });
      setMsg('backup importato ✓ ricarico...');
      window.setTimeout(() => window.location.reload(), 800);
    } catch {
      setMsg('file backup non valido');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/55 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Impostazioni"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel w-full max-w-[430px] max-h-[88dvh] flex flex-col">
        <div className="window-header">
          <span>⚙ IMPOSTAZIONI</span>
          <button type="button" className="retro-btn small-btn pink-accent" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="panel-body overflow-y-auto space-y-3">
          <div className="text-xs font-bold" style={{ fontFamily: 'var(--font-title)' }}>
            stile &amp; nome
          </div>

          <label className="block space-y-1">
            <span className="helper-text">nome (appare come NOME&apos;S)</span>
            <input
              type="text"
              className="retro-input"
              maxLength={24}
              value={draft.ownerName}
              onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })}
              placeholder="es. MORI"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="helper-text">colore 1</span>
              <input
                type="color"
                className="w-full h-9 border-2 border-[var(--border-dark)] rounded-md cursor-pointer"
                value={draft.primaryColor}
                onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="helper-text">colore 2</span>
              <input
                type="color"
                className="w-full h-9 border-2 border-[var(--border-dark)] rounded-md cursor-pointer"
                value={draft.secondaryColor}
                onChange={(e) => setDraft({ ...draft, secondaryColor: e.target.value })}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="helper-text">sfondo</span>
            <select
              className="retro-select"
              value={draft.bgMode}
              onChange={(e) =>
                setDraft({ ...draft, bgMode: e.target.value as StyleConfig['bgMode'] })
              }
            >
              <option value="image">sfondo di default (assets/foto/sfondo.jpg)</option>
              <option value="color">gradiente dei colori</option>
              <option value="custom-image">immagine caricata</option>
            </select>
          </label>

          <input
            type="file"
            accept="image/*"
            className="retro-input"
            onChange={(e) => handleBgUpload(e.target.files?.[0])}
          />

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showPetGif}
              onChange={(e) => setDraft({ ...draft, showPetGif: e.target.checked })}
              className="w-4 h-4 accent-[var(--pink)]"
            />
            mostra tag mascotte (desktop)
          </label>

          <button type="button" className="retro-btn green-accent w-full" onClick={handleSaveStyle}>
            SALVA STILE
          </button>

          <hr className="box-sep" />

          <div className="text-xs font-bold" style={{ fontFamily: 'var(--font-title)' }}>
            PIN d&apos;ingresso
          </div>
          <input
            type="password"
            inputMode="numeric"
            className="retro-input"
            placeholder="PIN attuale (default 1102)"
            value={curPin}
            onChange={(e) => setCurPin(e.target.value)}
          />
          <input
            type="password"
            inputMode="numeric"
            className="retro-input"
            placeholder="nuovo PIN 4-6 cifre"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
          />
          <input
            type="password"
            inputMode="numeric"
            className="retro-input"
            placeholder="ripeti nuovo PIN"
            value={confPin}
            onChange={(e) => setConfPin(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="retro-btn pink-accent" onClick={handleChangePin}>
              CAMBIA PIN
            </button>
            <button
              type="button"
              className="retro-btn"
              onClick={() => {
                onClose();
                onLockNow();
              }}
            >
              BLOCCA ORA
            </button>
          </div>

          <hr className="box-sep" />

          <div className="text-xs font-bold" style={{ fontFamily: 'var(--font-title)' }}>
            backup dati
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="retro-btn" onClick={handleExport}>
              ⬇ ESPORTA
            </button>
            <button type="button" className="retro-btn" onClick={() => importRef.current?.click()}>
              ⬆ IMPORTA
            </button>
          </div>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => handleImport(e.target.files?.[0])}
          />

          {msg && <p className="text-xs font-bold text-center text-[var(--pink)] m-0">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
