import { useState } from 'react';
import type { ArcadeSubTab } from '../../types';
import { ExtraGamesHub } from '../ExtraArcadeGames';
import { PacManGame } from '../PacManGame';
import { RetroTamagotchi } from '../PouPet';

export function GamesTab({ soundEnabled }: { soundEnabled: boolean }) {
  const [subTab, setSubTab] = useState<ArcadeSubTab>('pacman');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          className={`retro-btn small-btn ${subTab === 'pacman' ? 'active-sub' : ''}`}
          onClick={() => setSubTab('pacman')}
        >
          PAC-MAN
        </button>
        <button
          type="button"
          className={`retro-btn small-btn ${subTab === 'tama' ? 'active-sub' : ''}`}
          onClick={() => setSubTab('tama')}
        >
          POU
        </button>
        <button
          type="button"
          className={`retro-btn small-btn ${subTab === 'extra' ? 'active-sub' : ''}`}
          onClick={() => setSubTab('extra')}
        >
          GIOCHI EXTRA
        </button>
      </div>

      {subTab === 'pacman' && <PacManGame soundEnabled={soundEnabled} />}
      {subTab === 'tama' && <RetroTamagotchi soundEnabled={soundEnabled} />}
      {subTab === 'extra' && <ExtraGamesHub soundEnabled={soundEnabled} />}
    </div>
  );
}
