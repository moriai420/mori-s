import { useCallback, useEffect, useRef, useState } from 'react';
import { lsGet, lsSet } from '../lib/storage';

type PouRoom = 'kitchen' | 'bath' | 'lab' | 'play' | 'sleep';
type PouSkin = 'classic' | 'alien' | 'pink' | 'blue' | 'purple' | 'yellow' | 'panda';
type PouHat = 'none' | 'bow' | 'cap' | 'beanie' | 'headphones' | 'crown';
type PouGlasses = 'none' | 'sun' | 'round' | 'heart';
type PouExtra = 'none' | 'mustache' | 'lashes' | 'blush';
type PouWall = 'classic' | 'pastel' | 'sakura' | 'night';
type ShopTab = 'skin' | 'hat' | 'glasses' | 'extra' | 'wall';

interface PouState {
  name: string;
  hunger: number;
  health: number;
  happy: number;
  energy: number;
  clean: number;
  coins: number;
  xp: number;
  sleeping: boolean;
  poopCount: number;
  skin: PouSkin;
  hat: PouHat;
  glasses: PouGlasses;
  extra: PouExtra;
  wall: PouWall;
  ownedSkins: PouSkin[];
  ownedHats: PouHat[];
  ownedGlasses: PouGlasses[];
  ownedExtras: PouExtra[];
  ownedWalls: PouWall[];
  ballBest: number;
}

interface FoamBubble {
  id: number;
  x: number; // svg coords inside Pou body
  y: number;
  r: number;
}

const POU_STORAGE = 'mori_pou_state_v1';

const ROOM_ORDER: PouRoom[] = ['kitchen', 'bath', 'lab', 'play', 'sleep'];
const ROOM_META: Record<PouRoom, { label: string; icon: string }> = {
  kitchen: { label: 'cucina', icon: '🍽' },
  bath: { label: 'bagno', icon: '🛁' },
  lab: { label: 'laboratorio', icon: '🧪' },
  play: { label: 'sala giochi', icon: '⚽' },
  sleep: { label: 'camera', icon: '🌙' },
};

const DEFAULT_POU: PouState = {
  name: 'pou',
  hunger: 80,
  health: 96,
  happy: 86,
  energy: 82,
  clean: 82,
  coins: 120,
  xp: 12,
  sleeping: false,
  poopCount: 0,
  skin: 'classic',
  hat: 'none',
  glasses: 'none',
  extra: 'none',
  wall: 'classic',
  ownedSkins: ['classic'],
  ownedHats: ['none'],
  ownedGlasses: ['none'],
  ownedExtras: ['none'],
  ownedWalls: ['classic'],
  ballBest: 0,
};

const SKINS: {
  id: PouSkin;
  label: string;
  cost: number;
  hi: string;
  mid: string;
  dark: string;
  rim: string;
  stroke: string;
}[] = [
  { id: 'classic', label: 'classico', cost: 0, hi: '#b9824f', mid: '#a36f3e', dark: '#805228', rim: '#6b421e', stroke: '#231307' },
  { id: 'alien', label: 'alieno', cost: 45, hi: '#8be072', mid: '#63be4b', dark: '#428c2f', rim: '#326f23', stroke: '#193511' },
  { id: 'pink', label: 'rosa', cost: 45, hi: '#ffa8d1', mid: '#f272ad', dark: '#c74884', rim: '#a5356b', stroke: '#3e1227' },
  { id: 'blue', label: 'azzurro', cost: 45, hi: '#8fd7ff', mid: '#56b4eb', dark: '#3081b5', rim: '#246896', stroke: '#102e44' },
  { id: 'purple', label: 'viola', cost: 55, hi: '#c9adff', mid: '#9c75e8', dark: '#704ab8', rim: '#593798', stroke: '#241442' },
  { id: 'yellow', label: 'giallo', cost: 50, hi: '#ffe57a', mid: '#f7c93c', dark: '#c99714', rim: '#a6790b', stroke: '#3e2c04' },
  { id: 'panda', label: 'grigio', cost: 60, hi: '#e2e8f0', mid: '#b8c3cf', dark: '#8593a3', rim: '#6d7b8c', stroke: '#1f2937' },
];

const HATS: { id: PouHat; label: string; icon: string; cost: number }[] = [
  { id: 'none', label: 'niente', icon: '∅', cost: 0 },
  { id: 'bow', label: 'fiocco', icon: '🎀', cost: 25 },
  { id: 'cap', label: 'cappellino', icon: '🧢', cost: 35 },
  { id: 'beanie', label: 'berretto', icon: '🧶', cost: 40 },
  { id: 'headphones', label: 'cuffie', icon: '🎧', cost: 50 },
  { id: 'crown', label: 'corona', icon: '👑', cost: 80 },
];

const GLASSES_LIST: { id: PouGlasses; label: string; icon: string; cost: number }[] = [
  { id: 'none', label: 'niente', icon: '∅', cost: 0 },
  { id: 'sun', label: 'sole', icon: '🕶', cost: 30 },
  { id: 'round', label: 'tondi', icon: '👓', cost: 35 },
  { id: 'heart', label: 'cuore', icon: '💗', cost: 45 },
];

const EXTRAS: { id: PouExtra; label: string; icon: string; cost: number }[] = [
  { id: 'none', label: 'niente', icon: '∅', cost: 0 },
  { id: 'blush', label: 'guance', icon: '🌸', cost: 20 },
  { id: 'lashes', label: 'ciglia', icon: '✨', cost: 25 },
  { id: 'mustache', label: 'baffi', icon: '🥸', cost: 30 },
];

const WALLS: { id: PouWall; label: string; swatch: string; cost: number }[] = [
  { id: 'classic', label: 'classico', swatch: 'linear-gradient(135deg,#fff3d6,#bae6fd)', cost: 0 },
  { id: 'pastel', label: 'pastello', swatch: 'linear-gradient(135deg,#ffd6e7,#d6f5e3)', cost: 40 },
  { id: 'sakura', label: 'sakura', swatch: 'linear-gradient(135deg,#ffc4d6,#ffe5ec)', cost: 55 },
  { id: 'night', label: 'notte', swatch: 'linear-gradient(135deg,#1e1b4b,#4c1d95)', cost: 60 },
];

const POU_FOODS = [
  { id: 'apple', label: 'mela', icon: '🍎', cat: 'frutta', h: 16, hp: 6, e: 4, hap: 4, cost: 0 },
  { id: 'banana', label: 'banana', icon: '🍌', cat: 'frutta', h: 20, hp: 5, e: 6, hap: 5, cost: 2 },
  { id: 'strawberry', label: 'fragola', icon: '🍓', cat: 'frutta', h: 14, hp: 8, e: 3, hap: 8, cost: 3 },
  { id: 'fries', label: 'patatine', icon: '🍟', cat: 'fast food', h: 22, hp: -2, e: 4, hap: 9, cost: 4 },
  { id: 'burger', label: 'burger', icon: '🍔', cat: 'fast food', h: 32, hp: -3, e: 6, hap: 12, cost: 6 },
  { id: 'pizza', label: 'pizza', icon: '🍕', cat: 'fast food', h: 30, hp: -2, e: 5, hap: 12, cost: 6 },
  { id: 'sushi', label: 'sushi', icon: '🍣', cat: 'giappo', h: 26, hp: 7, e: 8, hap: 13, cost: 8 },
  { id: 'ramen', label: 'ramen', icon: '🍜', cat: 'giappo', h: 36, hp: 8, e: 12, hap: 14, cost: 11 },
  { id: 'donut', label: 'ciambella', icon: '🍩', cat: 'dolci', h: 16, hp: -2, e: 10, hap: 16, cost: 5 },
  { id: 'boba', label: 'boba', icon: '🧋', cat: 'dolci', h: 10, hp: 0, e: 16, hap: 16, cost: 8 },
  { id: 'cake', label: 'torta', icon: '🍰', cat: 'dolci', h: 20, hp: -2, e: 12, hap: 20, cost: 10 },
  { id: 'icecream', label: 'gelato', icon: '🍦', cat: 'dolci', h: 14, hp: 0, e: 8, hap: 18, cost: 7 },
];

const POTIONS = [
  { id: 'health', label: 'salute', color: '#ef4444', liquid: '#ff6b6b', cost: 15, desc: 'salute 100%' },
  { id: 'energy', label: 'energia', color: '#10b981', liquid: '#34d399', cost: 14, desc: 'energia 100%' },
  { id: 'hunger', label: 'max fame', color: '#f59e0b', liquid: '#fbbf24', cost: 16, desc: 'fame 100%' },
  { id: 'happy', label: 'felicità', color: '#ec4899', liquid: '#f472b6', cost: 12, desc: 'felice 100%' },
];

type SfxKind =
  | 'pet'
  | 'chomp'
  | 'bubble'
  | 'shower'
  | 'boing'
  | 'levelup'
  | 'switch'
  | 'buy'
  | 'potion'
  | 'coin'
  | 'poop'
  | 'room';

function playPouSfx(enabled: boolean, kind: SfxKind) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const tone = (f1: number, f2: number, dur: number, start = 0, type: OscillatorType = 'sine', vol = 0.065) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, ctx.currentTime + start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), ctx.currentTime + start + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.02);
    };

    if (kind === 'pet') {
      tone(440, 680, 0.08, 0, 'sine', 0.06);
      tone(620, 880, 0.09, 0.06, 'sine', 0.05);
    } else if (kind === 'chomp') {
      // Classic Pou nom-nom-nom chew!
      tone(270, 120, 0.075, 0, 'triangle', 0.09);
      tone(300, 130, 0.075, 0.11, 'triangle', 0.09);
      tone(330, 145, 0.08, 0.22, 'triangle', 0.085);
      tone(480, 620, 0.07, 0.34, 'sine', 0.04);
    } else if (kind === 'bubble') {
      const base = 560 + Math.random() * 340;
      tone(base, base * 1.75, 0.065, 0, 'sine', 0.045);
    } else if (kind === 'shower') {
      // Soft filtered white noise water spray
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.002, ctx.currentTime + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } else if (kind === 'boing') {
      tone(210, 580, 0.11, 0, 'sine', 0.08);
    } else if (kind === 'levelup') {
      tone(523, 523, 0.09, 0, 'triangle', 0.07);
      tone(659, 659, 0.09, 0.09, 'triangle', 0.07);
      tone(784, 784, 0.09, 0.18, 'triangle', 0.07);
      tone(1046, 1046, 0.24, 0.27, 'triangle', 0.08);
    } else if (kind === 'switch') {
      tone(380, 220, 0.06, 0, 'square', 0.035);
    } else if (kind === 'buy') {
      tone(740, 990, 0.07, 0, 'square', 0.035);
      tone(990, 1320, 0.11, 0.07, 'square', 0.035);
    } else if (kind === 'coin') {
      tone(987, 1318, 0.09, 0, 'sine', 0.055);
    } else if (kind === 'potion') {
      tone(360, 740, 0.12, 0, 'sine', 0.06);
      tone(520, 1040, 0.14, 0.09, 'sine', 0.06);
      tone(680, 1280, 0.16, 0.18, 'sine', 0.05);
    } else if (kind === 'poop') {
      tone(220, 110, 0.12, 0, 'sine', 0.06);
    } else if (kind === 'room') {
      tone(500, 620, 0.05, 0, 'sine', 0.03);
    }

    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // audio blocked
  }
}

function gaugeColor(val: number) {
  if (val >= 55) return '#39d353'; // classic Pou green
  if (val >= 28) return '#facc15'; // classic Pou yellow
  return '#ef4444'; // classic Pou red
}

// Authentic real-Pou top status icon circle that fills vertically from bottom to top
function PouGauge({
  id,
  val,
  label,
  active,
  onClick,
  iconPath,
}: {
  id: string;
  val: number;
  label: string;
  active?: boolean;
  onClick?: () => void;
  iconPath: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, val));
  const fill = gaugeColor(clamped);
  const clipId = `pou-gauge-clip-${id}`;
  // Circle interior y goes from 6 (top) to 38 (bottom) => height 32
  const fillH = (clamped / 100) * 34;
  const fillY = 39 - fillH;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label}: ${Math.round(clamped)}%`}
      className={`relative h-[40px] w-[40px] cursor-pointer border-0 bg-transparent p-0 transition-transform active:scale-95 ${
        clamped < 25 ? 'animate-pulse' : ''
      } ${active ? 'scale-105' : ''}`}
    >
      <svg viewBox="0 0 44 44" className="h-full w-full drop-shadow-[0_2px_0_rgba(0,0,0,0.28)]">
        <defs>
          <clipPath id={clipId}>
            <circle cx="22" cy="22" r="17" />
          </clipPath>
        </defs>
        {/* Outer thick dark circle */}
        <circle cx="22" cy="22" r="19.5" fill="#1e140c" />
        {/* Empty interior */}
        <circle cx="22" cy="22" r="17" fill="#3a332d" />
        {/* Liquid level fill from bottom to top */}
        <g clipPath={`url(#${clipId})`}>
          <rect x="4" y={fillY} width="36" height={fillH + 2} fill={fill} style={{ transition: 'all 0.3s ease' }} />
          {/* Gloss highlight inside gauge */}
          <ellipse cx="16" cy="12" rx="8" ry="4.5" fill="rgba(255,255,255,0.28)" transform="rotate(-24 16 12)" />
        </g>
        {/* Crisp white/cream inner rim */}
        <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
        {/* Authentic white centered icon */}
        <g className="pointer-events-none">{iconPath}</g>
      </svg>
    </button>
  );
}

// Glass flask SVG used in the Laboratory shelf & dragging
function PotionFlask({ liquid, label }: { liquid: string; label: string }) {
  return (
    <svg viewBox="0 0 56 64" className="h-full w-full drop-shadow-[0_3px_3px_rgba(0,0,0,0.25)]" aria-label={label}>
      {/* Cork */}
      <rect x="21" y="4" width="14" height="7" rx="2" fill="#b47a44" stroke="#2c190a" strokeWidth="2.5" />
      {/* Glass neck */}
      <path d="M22 11 L22 23 L10 43 C7 49, 11 58, 19 58 L37 58 C45 58, 49 49, 46 43 L34 23 L34 11 Z" fill="rgba(255,255,255,0.82)" stroke="#2c190a" strokeWidth="2.8" strokeLinejoin="round" />
      {/* Colored liquid */}
      <path d="M16 36 L11 45 C9 49, 12 55.5, 19 55.5 L37 55.5 C44 55.5, 47 49, 45 45 L40 36 Q28 32 16 36 Z" fill={liquid} />
      {/* Fizz bubbles */}
      <circle cx="22" cy="45" r="2.2" fill="#fff" opacity="0.6" />
      <circle cx="33" cy="49" r="1.8" fill="#fff" opacity="0.55" />
      <circle cx="28" cy="40" r="1.6" fill="#fff" opacity="0.5" />
      {/* Glass reflection */}
      <path d="M25 14 L25 22 L15 41" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

// Iconic classic Pou room wallpaper backgrounds
function getRoomBackdrop(room: PouRoom, wall: PouWall, sleeping: boolean) {
  if (room === 'sleep' && sleeping) {
    return {
      wall: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0 26px, transparent 26px 52px), linear-gradient(180deg, #100e26 0%, #1d1942 100%)',
      floor: 'linear-gradient(180deg, #3c291e 0%, #2a1c14 100%)',
      trim: '#1f1510',
    };
  }
  if (room === 'bath') {
    const tint = wall === 'sakura' ? '#ffe0ec' : wall === 'pastel' ? '#d8f6ec' : wall === 'night' ? '#334155' : '#bce9f7';
    return {
      wall: `linear-gradient(90deg, rgba(255,255,255,0.34) 2px, transparent 2px), linear-gradient(0deg, rgba(255,255,255,0.34) 2px, transparent 2px), ${tint}`,
      wallSize: '42px 42px',
      floor: 'linear-gradient(180deg, #edf7fa 0%, #c8dfe8 100%)',
      trim: '#7ca7b8',
    };
  }
  if (room === 'lab') {
    return {
      wall: 'linear-gradient(90deg, rgba(139,92,246,0.12) 1px, transparent 1px), linear-gradient(0deg, rgba(139,92,246,0.12) 1px, transparent 1px), linear-gradient(180deg, #eef4f7 0%, #dde6ec 100%)',
      wallSize: '46px 46px',
      floor: 'linear-gradient(180deg, #c2cdd6 0%, #99a7b3 100%)',
      trim: '#738291',
    };
  }
  if (room === 'play') {
    if (wall === 'night') {
      return {
        wall: 'linear-gradient(180deg, #1d2654 0%, #374382 100%)',
        floor: 'linear-gradient(180deg, #4b8f48 0%, #356933 100%)',
        trim: '#295227',
      };
    }
    if (wall === 'sakura') {
      return {
        wall: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 28px, transparent 28px 56px), linear-gradient(180deg, #ffd4e3 0%, #ffebf2 100%)',
        floor: 'linear-gradient(180deg, #c48e58 0%, #9f6d3d 100%)',
        trim: '#6e4724',
      };
    }
    return {
      wall: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 28px, transparent 28px 56px), linear-gradient(180deg, #98defa 0%, #cef0fd 100%)',
      floor: 'linear-gradient(180deg, #c99259 0%, #a26e3c 100%)',
      trim: '#6e4724',
    };
  }
  if (room === 'sleep') {
    return {
      wall:
        wall === 'sakura'
          ? 'repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 26px, transparent 26px 52px), linear-gradient(180deg, #ffd7e6 0%, #f5b8d0 100%)'
          : wall === 'pastel'
            ? 'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 26px, transparent 26px 52px), linear-gradient(180deg, #e0f5ec 0%, #fde6f0 100%)'
            : wall === 'night'
              ? 'linear-gradient(180deg, #272252 0%, #3b3275 100%)'
              : 'repeating-linear-gradient(90deg, rgba(255,255,255,0.18) 0 26px, transparent 26px 52px), linear-gradient(180deg, #d8cbff 0%, #bfb0f5 100%)',
      floor: 'linear-gradient(180deg, #a87b54 0%, #7d583a 100%)',
      trim: '#5b3d25',
    };
  }
  // Kitchen classic warm vertical stripes + wooden table counter
  const kTint =
    wall === 'sakura'
      ? 'linear-gradient(180deg, #ffe2ee 0%, #ffd0e3 100%)'
      : wall === 'pastel'
        ? 'linear-gradient(180deg, #e8f8ef 0%, #fff0dc 100%)'
        : wall === 'night'
          ? 'linear-gradient(180deg, #2b274d 0%, #3d356b 100%)'
          : 'linear-gradient(180deg, #fff2d6 0%, #ffe3b0 100%)';
  return {
    wall: `repeating-linear-gradient(90deg, rgba(168,118,62,0.11) 0 28px, transparent 28px 56px), ${kTint}`,
    floor: 'linear-gradient(180deg, #d19358 0%, #b1733b 42%, #8d5628 100%)',
    trim: '#6e3f19',
  };
}

export function RetroTamagotchi({ soundEnabled = true }: { soundEnabled?: boolean }) {
  const [pou, setPou] = useState<PouState>(() => {
    const saved = lsGet<Partial<PouState>>(POU_STORAGE, {});
    return {
      ...DEFAULT_POU,
      ...saved,
      ownedSkins: Array.isArray(saved.ownedSkins) ? saved.ownedSkins : ['classic'],
      ownedHats: Array.isArray(saved.ownedHats) ? saved.ownedHats : ['none'],
      ownedGlasses: Array.isArray(saved.ownedGlasses) ? saved.ownedGlasses : ['none'],
      ownedExtras: Array.isArray(saved.ownedExtras) ? saved.ownedExtras : ['none'],
      ownedWalls: Array.isArray(saved.ownedWalls) ? saved.ownedWalls : ['classic'],
      poopCount: typeof saved.poopCount === 'number' ? saved.poopCount : 0,
    };
  });

  const [room, setRoom] = useState<PouRoom>('play');
  const [foodIdx, setFoodIdx] = useState(0);
  const [potionIdx, setPotionIdx] = useState(0);

  // Overlays / drawers inside the game viewport
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<ShopTab>('skin');
  const [levelInfoOpen, setLevelInfoOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [toast, setToast] = useState('');

  // Expressions & animations
  const [blinking, setBlinking] = useState(false);
  const [mouthState, setMouthState] = useState<'idle' | 'open' | 'chew'>('idle');
  const [bounce, setBounce] = useState<'none' | 'squash' | 'jump'>('none');
  const [pupil, setPupil] = useState({ x: 0, y: 0 });
  const [particles, setParticles] = useState<{ id: number; text: string; x: number; y: number; dx: number }[]>([]);

  // Persistent real Pou soap foam bubbles stuck on Pou's body
  const [foam, setFoam] = useState<FoamBubble[]>([]);
  const [activeTool, setActiveTool] = useState<'none' | 'soap' | 'shower'>('none');
  const [toolPos, setToolPos] = useState<{ x: number; y: number } | null>(null);

  // Dragging food or potion
  const [dragFood, setDragFood] = useState<(typeof POU_FOODS)[number] | null>(null);
  const [dragPotion, setDragPotion] = useState<(typeof POTIONS)[number] | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  // Ball physics mini-game in Game Room
  const [ballActive, setBallActive] = useState(false);
  const [ballStreak, setBallStreak] = useState(0);
  const [ballPos, setBallPos] = useState({ x: 50, y: 28, rot: 0 });
  const ballRef = useRef({ x: 50, y: 28, vx: 1.5, vy: -3.5, rot: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const partIdRef = useRef(0);
  const foamIdRef = useRef(0);
  const lastToolTickRef = useRef(0);
  const prevLevelRef = useRef(Math.floor(pou.xp / 50) + 1);
  const ballBestRef = useRef(pou.ballBest);
  const dragMovedRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toolRef = useRef<'none' | 'soap' | 'shower'>('none');
  const dragFoodRef = useRef<(typeof POU_FOODS)[number] | null>(null);
  const dragPotionRef = useRef<(typeof POTIONS)[number] | null>(null);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);

  const level = Math.floor(pou.xp / 50) + 1;
  const xpPct = ((pou.xp % 50) / 50) * 100;
  const skin = SKINS.find((s) => s.id === pou.skin) || SKINS[0];
  const currentFood = POU_FOODS[foodIdx];
  const currentPotion = POTIONS[potionIdx];
  const backdrop = getRoomBackdrop(room, pou.wall, pou.sleeping);

  const showToast = useCallback((text: string, ms = 1600) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), ms);
  }, []);

  const spawnParticle = useCallback((text: string, x = 50, y = 44) => {
    const id = ++partIdRef.current;
    const dx = Math.round((Math.random() - 0.5) * 34);
    setParticles((prev) => [...prev.slice(-12), { id, text, x: x + (Math.random() - 0.5) * 14, y, dx }]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 900);
  }, []);

  const triggerBounce = useCallback((kind: 'squash' | 'jump' = 'squash') => {
    setBounce('none');
    window.requestAnimationFrame(() => {
      setBounce(kind);
      window.setTimeout(() => setBounce('none'), kind === 'jump' ? 380 : 280);
    });
  }, []);

  useEffect(() => {
    lsSet(POU_STORAGE, pou);
  }, [pou]);

  useEffect(() => {
    ballBestRef.current = pou.ballBest;
  }, [pou.ballBest]);

  // Level-up reward & fanfare
  useEffect(() => {
    if (level > prevLevelRef.current) {
      prevLevelRef.current = level;
      playPouSfx(soundEnabled, 'levelup');
      setPou((p) => ({ ...p, coins: p.coins + 25 }));
      spawnParticle('★', 35, 30);
      spawnParticle('★', 65, 30);
      spawnParticle('+25🪙', 50, 22);
      showToast(`livello ${level}! +25 monete ★`, 2200);
    }
  }, [level, soundEnabled, spawnParticle, showToast]);

  // Passive needs tick (like real Pou)
  useEffect(() => {
    const id = window.setInterval(() => {
      setPou((p) => {
        if (p.sleeping) {
          return {
            ...p,
            energy: Math.min(100, p.energy + 6),
            hunger: Math.max(4, p.hunger - 1),
            health: Math.min(100, p.health + 1),
          };
        }
        const nextHunger = Math.max(4, p.hunger - 1);
        const nextClean = Math.max(4, p.clean - 1);
        const healthDrop = nextHunger < 25 || nextClean < 25 ? 1 : 0;
        const spawnPoop = p.poopCount < 2 && nextClean < 55 && Math.random() < 0.08;
        return {
          ...p,
          hunger: nextHunger,
          happy: Math.max(4, p.happy - 1),
          energy: Math.max(4, p.energy - 1),
          clean: nextClean,
          health: Math.max(8, p.health - healthDrop),
          poopCount: spawnPoop ? p.poopCount + 1 : p.poopCount,
        };
      });
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Natural blinking
  useEffect(() => {
    let t1 = 0;
    let t2 = 0;
    const loop = () => {
      t1 = window.setTimeout(() => {
        setBlinking(true);
        t2 = window.setTimeout(() => {
          setBlinking(false);
          loop();
        }, 125);
      }, 2600 + Math.random() * 2800);
    };
    loop();
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Ball keepy-uppy physics loop
  useEffect(() => {
    if (!ballActive || room !== 'play') return;
    let raf = 0;
    const step = () => {
      const b = ballRef.current;
      b.vy += 0.21;
      b.x += b.vx;
      b.y += b.vy;
      b.rot += b.vx * 3.5;
      if (b.x < 10) {
        b.x = 10;
        b.vx = Math.abs(b.vx) * 0.9;
      }
      if (b.x > 90) {
        b.x = 90;
        b.vx = -Math.abs(b.vx) * 0.9;
      }
      if (b.y < 14) {
        b.y = 14;
        b.vy = Math.abs(b.vy) * 0.85;
      }
      if (b.y > 79) {
        setBallActive(false);
        setPupil({ x: 0, y: 0 });
        showToast(`record palleggio: ${ballBestRef.current}`);
        return;
      }
      setBallPos({ x: b.x, y: b.y, rot: b.rot });
      setPupil({
        x: Math.max(-6, Math.min(6, ((b.x - 50) / 45) * 6)),
        y: Math.max(-5, Math.min(5, ((b.y - 52) / 45) * 5)),
      });
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [ballActive, room, showToast]);

  const feedPou = useCallback(
    (food: (typeof POU_FOODS)[number]) => {
      if (food.cost > pou.coins) {
        showToast(`servono ${food.cost} monete!`);
        return;
      }
      playPouSfx(soundEnabled, 'chomp');
      setMouthState('chew');
      triggerBounce('squash');
      window.setTimeout(() => setMouthState('idle'), 480);
      setPou((p) => ({
        ...p,
        sleeping: false,
        hunger: Math.min(100, p.hunger + food.h),
        health: Math.max(8, Math.min(100, p.health + food.hp)),
        energy: Math.min(100, p.energy + food.e),
        happy: Math.min(100, p.happy + food.hap),
        coins: Math.max(0, p.coins - food.cost),
        xp: p.xp + 6,
      }));
      spawnParticle(food.icon, 50, 56);
      spawnParticle('·', 42, 62);
      spawnParticle('·', 58, 60);
      if (food.cost > 0) showToast(`-${food.cost}🪙  ${food.label}!`);
      else showToast(`gnam! ${food.label}`);
      setFridgeOpen(false);
    },
    [pou.coins, showToast, soundEnabled, spawnParticle, triggerBounce],
  );

  const drinkPotion = useCallback(
    (pot: (typeof POTIONS)[number]) => {
      if (pot.cost > pou.coins) {
        showToast(`servono ${pot.cost} monete!`);
        return;
      }
      playPouSfx(soundEnabled, 'potion');
      setMouthState('chew');
      triggerBounce('jump');
      window.setTimeout(() => setMouthState('idle'), 480);
      setPou((p) => ({
        ...p,
        sleeping: false,
        coins: p.coins - pot.cost,
        xp: p.xp + 6,
        health: pot.id === 'health' ? 100 : p.health,
        energy: pot.id === 'energy' ? 100 : p.energy,
        hunger: pot.id === 'hunger' ? 100 : p.hunger,
        happy: pot.id === 'happy' ? 100 : Math.min(100, p.happy + 8),
      }));
      spawnParticle('✨', 38, 38);
      spawnParticle('✨', 62, 36);
      spawnParticle('♥', 50, 28);
      showToast(`${pot.label} bevuta!`);
    },
    [pou.coins, showToast, soundEnabled, spawnParticle, triggerBounce],
  );

  const feedRef = useRef(feedPou);
  feedRef.current = feedPou;
  const drinkRef = useRef(drinkPotion);
  drinkRef.current = drinkPotion;

  // Apply soap foam OR shower rinse directly onto Pou's body
  const applyBathTool = useCallback(
    (tool: 'soap' | 'shower', xpct: number, ypct: number) => {
      const now = Date.now();
      if (now - lastToolTickRef.current < 85) return;
      lastToolTickRef.current = now;

      // Map stage percentages into Pou SVG box (approx x: 22..78%, y: 26..74%)
      const inPou = xpct > 20 && xpct < 80 && ypct > 24 && ypct < 76;
      if (!inPou) return;

      if (tool === 'soap') {
        playPouSfx(soundEnabled, 'bubble');
        const sx = 35 + ((xpct - 20) / 60) * 170;
        const sy = 36 + ((ypct - 24) / 52) * 150;
        setFoam((prev) => {
          if (prev.length >= 28) return prev;
          return [
            ...prev,
            { id: ++foamIdRef.current, x: sx + (Math.random() - 0.5) * 16, y: sy + (Math.random() - 0.5) * 14, r: 9 + Math.random() * 8 },
          ];
        });
        setPou((p) => ({
          ...p,
          clean: Math.min(100, p.clean + 2),
          happy: Math.min(100, p.happy + 0.5),
        }));
      } else if (tool === 'shower') {
        playPouSfx(soundEnabled, 'shower');
        setFoam((prev) => {
          if (prev.length === 0) return prev;
          // Wash away nearest foam bubbles under the shower stream!
          return prev.slice(0, Math.max(0, prev.length - 3));
        });
        setPou((p) => {
          const bonus = p.clean < 96 ? 1 : 0;
          return {
            ...p,
            clean: Math.min(100, p.clean + 5),
            health: Math.min(100, p.health + 0.5),
            happy: Math.min(100, p.happy + 1),
            coins: p.coins + bonus,
            xp: p.xp + (bonus ? 1 : 0),
          };
        });
        if (Math.random() < 0.45) spawnParticle('💧', xpct, ypct + 6);
        if (foam.length === 0 && pou.clean >= 95 && Math.random() < 0.35) {
          spawnParticle('✨', 38 + Math.random() * 24, 34 + Math.random() * 20);
        }
      }
    },
    [foam.length, pou.clean, soundEnabled, spawnParticle],
  );

  const applyBathToolRef = useRef(applyBathTool);
  applyBathToolRef.current = applyBathTool;

  // Global window pointer listeners for smooth dragging (food, potion, soap, shower) on mobile & desktop
  useEffect(() => {
    const anyDrag = activeTool !== 'none' || dragFood !== null || dragPotion !== null;
    if (!anyDrag) return;

    const onMove = (e: PointerEvent) => {
      if (!stageRef.current) return;
      if (dragStartRef.current) {
        const dist = Math.hypot(e.clientX - dragStartRef.current.x, e.clientY - dragStartRef.current.y);
        if (dist > 8) dragMovedRef.current = true;
      }
      const rect = stageRef.current.getBoundingClientRect();
      const xpct = ((e.clientX - rect.left) / rect.width) * 100;
      const ypct = ((e.clientY - rect.top) / rect.height) * 100;
      dragPosRef.current = { x: xpct, y: ypct };
      setDragPos({ x: xpct, y: ypct });
      setToolPos({ x: xpct, y: ypct });

      if (!pou.sleeping) {
        setPupil({
          x: Math.max(-6, Math.min(6, ((xpct - 50) / 42) * 6)),
          y: Math.max(-5, Math.min(5, ((ypct - 48) / 42) * 5)),
        });
      }

      if (toolRef.current === 'soap' || toolRef.current === 'shower') {
        applyBathToolRef.current(toolRef.current, xpct, ypct);
      }

      if (dragFoodRef.current || dragPotionRef.current) {
        const nearMouth = xpct > 25 && xpct < 75 && ypct > 26 && ypct < 76;
        setMouthState((cur) => (nearMouth ? 'open' : cur === 'open' ? 'idle' : cur));
      }
    };

    const onUp = () => {
      const pos = dragPosRef.current;
      const nearMouth = pos && pos.x > 22 && pos.x < 78 && pos.y > 24 && pos.y < 80;

      if (dragFoodRef.current && dragMovedRef.current && nearMouth) {
        feedRef.current(dragFoodRef.current);
      } else if (dragPotionRef.current && dragMovedRef.current && nearMouth) {
        drinkRef.current(dragPotionRef.current);
      } else {
        setMouthState((cur) => (cur === 'open' ? 'idle' : cur));
      }

      toolRef.current = 'none';
      dragFoodRef.current = null;
      dragPotionRef.current = null;
      dragPosRef.current = null;
      dragStartRef.current = null;
      setActiveTool('none');
      setToolPos(null);
      setDragFood(null);
      setDragPotion(null);
      setDragPos(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [activeTool, dragFood, dragPotion, pou.sleeping]);

  const handleStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current || pou.sleeping || ballActive || dragFood || dragPotion || activeTool !== 'none') return;
    const rect = stageRef.current.getBoundingClientRect();
    const xpct = ((e.clientX - rect.left) / rect.width) * 100;
    const ypct = ((e.clientY - rect.top) / rect.height) * 100;
    setPupil({
      x: Math.max(-5.5, Math.min(5.5, ((xpct - 50) / 48) * 5.5)),
      y: Math.max(-4.5, Math.min(4.5, ((ypct - 48) / 48) * 4.5)),
    });
  };

  const switchRoom = (dir: -1 | 1) => {
    playPouSfx(soundEnabled, 'room');
    setBallActive(false);
    setFridgeOpen(false);
    setShopOpen(false);
    setLevelInfoOpen(false);
    const idx = ROOM_ORDER.indexOf(room);
    setRoom(ROOM_ORDER[(idx + dir + ROOM_ORDER.length) % ROOM_ORDER.length]);
  };

  const handlePetPou = () => {
    if (pou.sleeping) {
      spawnParticle('z', 62, 32);
      showToast(`${pou.name} dorme…`);
      return;
    }
    playPouSfx(soundEnabled, 'pet');
    triggerBounce('jump');
    setPou((p) => ({
      ...p,
      happy: Math.min(100, p.happy + 6),
      coins: p.coins + 2,
      xp: p.xp + 2,
    }));
    spawnParticle('♥', 48, 30);
    spawnParticle('+2', 60, 38);
  };

  const cleanPoop = () => {
    playPouSfx(soundEnabled, 'coin');
    setPou((p) => ({
      ...p,
      poopCount: Math.max(0, p.poopCount - 1),
      clean: Math.min(100, p.clean + 12),
      coins: p.coins + 5,
      xp: p.xp + 3,
    }));
    spawnParticle('+5🪙', 76, 68);
    spawnParticle('✨', 76, 62);
  };

  const toggleLamp = () => {
    playPouSfx(soundEnabled, 'switch');
    setPou((p) => {
      const nextSleep = !p.sleeping;
      showToast(nextSleep ? 'buonanotte…' : 'buongiorno!');
      return { ...p, sleeping: nextSleep, energy: nextSleep ? p.energy : Math.min(100, p.energy + 10) };
    });
  };

  const startBall = () => {
    if (pou.sleeping) setPou((p) => ({ ...p, sleeping: false }));
    if (pou.energy < 8) {
      showToast(`${pou.name} è stanco, fallo dormire!`);
      return;
    }
    ballRef.current = { x: 50, y: 26, vx: (Math.random() - 0.5) * 2.4, vy: -3.2, rot: 0 };
    setBallPos({ x: 50, y: 26, rot: 0 });
    setBallStreak(0);
    setBallActive(true);
    playPouSfx(soundEnabled, 'boing');
  };

  const hitBall = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const b = ballRef.current;
    b.vy = -6.7 - Math.random() * 1.2;
    b.vx = (Math.random() - 0.5) * 4.5;
    playPouSfx(soundEnabled, 'boing');
    triggerBounce('jump');
    const next = ballStreak + 1;
    setBallStreak(next);
    setPou((p) => ({
      ...p,
      happy: Math.min(100, p.happy + 3),
      energy: Math.max(4, p.energy - 1),
      coins: p.coins + 3,
      xp: p.xp + 2,
      ballBest: Math.max(p.ballBest, next),
    }));
    spawnParticle('+3', b.x, b.y);
  };

  const buyOrEquip = <T extends string>(
    field: 'skin' | 'hat' | 'glasses' | 'extra' | 'wall',
    ownedField: 'ownedSkins' | 'ownedHats' | 'ownedGlasses' | 'ownedExtras' | 'ownedWalls',
    id: T,
    cost: number,
    label: string,
  ) => {
    const owned = pou[ownedField] as string[];
    if (owned.includes(id)) {
      setPou((p) => ({ ...p, [field]: id }));
      playPouSfx(soundEnabled, 'pet');
      return;
    }
    if (pou.coins < cost) {
      showToast(`servono ${cost} monete!`);
      return;
    }
    playPouSfx(soundEnabled, 'buy');
    setPou((p) => ({
      ...p,
      coins: p.coins - cost,
      [field]: id,
      [ownedField]: [...(p[ownedField] as string[]), id],
    }));
    spawnParticle('✨', 50, 32);
    showToast(`preso: ${label}!`);
  };

  const sad = pou.hunger < 35 || pou.clean < 35 || pou.happy < 35 || pou.health < 40;
  const sick = pou.health < 35;

  return (
    <div className="mx-auto w-full max-w-[390px]">
      {/* Authentic full-screen vertical Pou app container */}
      <div
        ref={stageRef}
        onPointerMove={handleStageMove}
        className="relative flex h-[548px] max-h-[78vh] w-full flex-col overflow-hidden rounded-[26px] border-[4px] border-[#26170b] shadow-[0_6px_0_rgba(38,23,11,0.45)] select-none touch-none"
        style={{
          background: backdrop.wall,
          backgroundSize: backdrop.wallSize,
        }}
      >
        {/* Floor / Table / Counter shelf at bottom ~30% */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[31%] border-t-[4px]"
          style={{ background: backdrop.floor, borderColor: backdrop.trim }}
        />

        {/* Room ambient details */}
        {room === 'bath' && (
          <>
            {/* Classic hanging shower pipe at top center */}
            <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 flex flex-col items-center opacity-80">
              <div className="h-3 w-3 bg-[#94a3b8] border-x-2 border-[#334155]" />
              <div className="h-3.5 w-14 rounded-b-xl border-2 border-[#334155] bg-gradient-to-b from-[#cbd5e1] to-[#64748b]" />
            </div>
            {/* Blue bath mat on floor */}
            <div className="pointer-events-none absolute bottom-[17%] left-1/2 -translate-x-1/2 h-9 w-48 rounded-[50%] border-[3px] border-[#1d4ed8]/45 bg-[#38bdf8]/45" />
          </>
        )}

        {room === 'sleep' && (
          <>
            {/* Bedroom framed window */}
            <div
              className={`pointer-events-none absolute top-[18%] left-5 flex h-20 w-16 flex-col items-center justify-center rounded-md border-[4px] border-[#5b3d25] shadow-inner ${
                pou.sleeping ? 'bg-[#0b1026]' : 'bg-[#7dd3fc]'
              }`}
            >
              <span className="text-2xl">{pou.sleeping ? '🌙' : '☀️'}</span>
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#5b3d25]" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#5b3d25]" />
            </div>
            {pou.sleeping && (
              <div className="pointer-events-none absolute top-[21%] right-[24%] text-lg tracking-widest text-yellow-200 arcade-blink">
                ⋆ ✦ ·
              </div>
            )}
            {/* Real hanging pull-cord lamp */}
            <button
              type="button"
              onClick={toggleLamp}
              aria-label="accendi o spegni la luce"
              className="absolute top-[11%] right-5 z-20 flex cursor-pointer flex-col items-center border-0 bg-transparent p-0"
            >
              <span className="block h-10 w-[3px] bg-[#2a1d14]" />
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-[#26170b] text-xl shadow-[0_3px_0_rgba(0,0,0,0.3)] transition-colors ${
                  pou.sleeping ? 'bg-[#332c54] text-yellow-200' : 'bg-[#fde047] text-[#26170b] shadow-[0_0_22px_rgba(253,224,71,0.7)]'
                }`}
              >
                💡
              </span>
            </button>
          </>
        )}

        {/* ── AUTHENTIC TOP HUD: Coins | 4 liquid stat gauges | Level Star ── */}
        <div className="relative z-30 flex items-center justify-between gap-1 px-2.5 pt-2.5">
          {/* Coin Pill */}
          <div className="flex min-w-[68px] items-center gap-1 rounded-full border-[2.5px] border-[#231307] bg-gradient-to-b from-[#fff3b0] to-[#f5b921] px-2 py-0.5 text-[12px] font-extrabold text-[#2a1608] shadow-[0_2px_0_rgba(0,0,0,0.3)]">
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-[#8a5b08] bg-[#facc15] text-[9px]">
              ¢
            </span>
            <span className="tabular-nums">{pou.coins}</span>
          </div>

          {/* 4 Iconic Vertical-Fill Stat Circles */}
          <div className="flex items-center gap-1">
            <PouGauge
              id="food"
              val={pou.hunger}
              label="fame"
              active={room === 'kitchen'}
              onClick={() => {
                playPouSfx(soundEnabled, 'room');
                setRoom('kitchen');
              }}
              iconPath={
                <path
                  d="M16 13v8a3 3 0 0 0 2 2.8V31h2v-7.2a3 3 0 0 0 2-2.8v-8h-1.6v6h-1v-6h-1.8v6h-1v-6zm11 0v18h2.2v-7h1.6v-7c0-2.4-1.6-4-3.8-4z"
                  fill="#fff"
                  stroke="#1e140c"
                  strokeWidth="0.9"
                />
              }
            />
            <PouGauge
              id="health"
              val={pou.health}
              label="salute"
              active={room === 'lab'}
              onClick={() => {
                playPouSfx(soundEnabled, 'room');
                setRoom('lab');
              }}
              iconPath={
                <path
                  d="M19.5 13h5v6.5H31v5h-6.5V31h-5v-6.5H13v-5h6.5z"
                  fill="#fff"
                  stroke="#1e140c"
                  strokeWidth="1.2"
                />
              }
            />
            <PouGauge
              id="fun"
              val={pou.happy}
              label="divertimento"
              active={room === 'play'}
              onClick={() => {
                playPouSfx(soundEnabled, 'room');
                setRoom('play');
              }}
              iconPath={
                <g fill="#fff" stroke="#1e140c" strokeWidth="1.2">
                  <circle cx="17.5" cy="18.5" r="2.2" />
                  <circle cx="26.5" cy="18.5" r="2.2" />
                  <path d="M15.5 24.5 Q22 30 28.5 24.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                </g>
              }
            />
            <PouGauge
              id="energy"
              val={pou.energy}
              label="energia"
              active={room === 'sleep'}
              onClick={() => {
                playPouSfx(soundEnabled, 'room');
                setRoom('sleep');
              }}
              iconPath={
                <path
                  d="M24 11 L15 23 h6.5 l-1.5 10 L29 20 h-6.5 z"
                  fill="#fff"
                  stroke="#1e140c"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              }
            />
          </div>

          {/* Iconic Yellow Star Level Badge */}
          <button
            type="button"
            onClick={() => {
              setNameDraft(pou.name);
              setLevelInfoOpen((v) => !v);
            }}
            className="relative flex h-[44px] w-[44px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 active:scale-95"
            title="livello e nome"
          >
            <svg viewBox="0 0 48 48" className="h-full w-full drop-shadow-[0_2px_0_rgba(0,0,0,0.3)]">
              <path
                d="M24 3 L30.2 15.6 L44 17.6 L34 27.3 L36.4 41 L24 34.5 L11.6 41 L14 27.3 L4 17.6 L17.8 15.6 Z"
                fill="#ffd62e"
                stroke="#231307"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <text
                x="24"
                y="29"
                textAnchor="middle"
                fill="#231307"
                fontSize="15"
                fontWeight="900"
                fontFamily="sans-serif"
              >
                {level}
              </text>
            </svg>
          </button>
        </div>

        {/* Room title directly below top HUD */}
        <div className="relative z-20 mt-1 text-center">
          <span
            className={`inline-block rounded-full px-3 py-0.5 text-[12px] font-extrabold tracking-wide ${
              room === 'sleep' && pou.sleeping ? 'text-white/90 bg-black/30' : 'text-[#2a1708]/85 bg-white/45'
            }`}
          >
            {ROOM_META[room].label}
          </span>
        </div>

        {/* Level / Name popover */}
        {levelInfoOpen && (
          <div className="absolute top-[58px] right-2.5 z-50 w-[210px] space-y-2 rounded-2xl border-[3px] border-[#231307] bg-[#fff8e7] p-3 text-[#231307] shadow-[0_4px_0_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span>livello {level}</span>
              <span className="tabular-nums">{pou.xp % 50}/50 xp</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full border-2 border-[#231307] bg-black/10">
              <div className="h-full bg-[#39d353] transition-all" style={{ width: `${xpPct}%` }} />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = nameDraft.trim().toLowerCase().slice(0, 14);
                if (clean) setPou((p) => ({ ...p, name: clean }));
                setLevelInfoOpen(false);
              }}
              className="flex gap-1"
            >
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full rounded-lg border-2 border-[#231307] bg-white px-2 py-1 text-[11px] font-bold"
                placeholder="nome pou"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-lg border-2 border-[#231307] bg-[#39d353] px-2 text-[10px] font-extrabold text-[#112e16]"
              >
                ok
              </button>
            </form>
            <div className="flex justify-between text-[10px] font-bold opacity-75">
              <span>pulizia: {Math.round(pou.clean)}%</span>
              <span>record: {pou.ballBest}</span>
            </div>
          </div>
        )}

        {/* Left & Right authentic room arrows */}
        <button
          type="button"
          onClick={() => switchRoom(-1)}
          aria-label="stanza precedente"
          className="absolute top-[46%] left-2 z-30 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-[2.5px] border-[#231307]/60 bg-white/55 text-xl font-black text-[#231307] backdrop-blur-[1px] hover:bg-white/80 active:scale-90"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => switchRoom(1)}
          aria-label="stanza successiva"
          className="absolute top-[46%] right-2 z-30 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-[2.5px] border-[#231307]/60 bg-white/55 text-xl font-black text-[#231307] backdrop-blur-[1px] hover:bg-white/80 active:scale-90"
        >
          ›
        </button>

        {/* Active toast */}
        {toast && (
          <div className="pointer-events-none absolute top-[86px] inset-x-0 z-40 text-center">
            <span className="inline-block rounded-full border-2 border-[#231307] bg-white/95 px-3 py-0.5 text-[11px] font-extrabold text-[#231307] shadow-[0_2px_0_rgba(0,0,0,0.2)]">
              {toast}
            </span>
          </div>
        )}

        {/* ── CENTER STAGE: AUTHENTIC POU ── */}
        <div className="relative flex flex-1 items-center justify-center pb-8">
          {/* Cleanable floor poops (real Pou feature!) */}
          {pou.poopCount > 0 && (
            <button
              type="button"
              onClick={cleanPoop}
              title="pulisci! +5 monete"
              className="absolute bottom-[12%] right-[16%] z-20 cursor-pointer border-0 bg-transparent text-4xl drop-shadow-md transition-transform hover:scale-110 active:scale-90"
            >
              💩
            </button>
          )}
          {pou.poopCount > 1 && (
            <button
              type="button"
              onClick={cleanPoop}
              title="pulisci! +5 monete"
              className="absolute bottom-[14%] left-[15%] z-20 cursor-pointer border-0 bg-transparent text-3xl drop-shadow-md transition-transform hover:scale-110 active:scale-90"
            >
              💩
            </button>
          )}

          {/* Sleeping Zzz */}
          {pou.sleeping && (
            <div className="pointer-events-none absolute top-[18%] right-[24%] z-30 text-xl font-black text-[#fde68a] arcade-blink">
              Z z z
            </div>
          )}

          {/* Floating particles */}
          {particles.map((pt) => (
            <span
              key={pt.id}
              className="pointer-events-none absolute z-40 text-xl font-black fx-heart"
              style={{
                left: `${pt.x}%`,
                top: `${pt.y}%`,
                ['--dx' as string]: `${pt.dx}px`,
              }}
            >
              {pt.text}
            </span>
          ))}

          {/* Interactive bouncing beach ball in Game Room */}
          {ballActive && room === 'play' && (
            <button
              type="button"
              onPointerDown={hitBall}
              aria-label="colpisci la palla"
              className="absolute z-40 h-16 w-16 cursor-pointer border-0 bg-transparent p-0 active:scale-90"
              style={{
                left: `${ballPos.x}%`,
                top: `${ballPos.y}%`,
                transform: `translate(-50%, -50%) rotate(${ballPos.rot}deg)`,
              }}
            >
              <svg viewBox="0 0 64 64" className="h-full w-full drop-shadow-md">
                <circle cx="32" cy="32" r="29" fill="#ffffff" stroke="#231307" strokeWidth="3.5" />
                <path d="M32 3 A29 29 0 0 1 61 32 L32 32 Z" fill="#ef4444" stroke="#231307" strokeWidth="2.5" />
                <path d="M32 61 A29 29 0 0 1 3 32 L32 32 Z" fill="#3b82f6" stroke="#231307" strokeWidth="2.5" />
                <path d="M3 32 A29 29 0 0 1 32 3 L32 32 Z" fill="#facc15" stroke="#231307" strokeWidth="2.5" />
                <circle cx="32" cy="32" r="7" fill="#ffffff" stroke="#231307" strokeWidth="2.5" />
              </svg>
            </button>
          )}

          {/* Ball streak badge */}
          {ballActive && room === 'play' && (
            <div className="pointer-events-none absolute top-2 left-1/2 z-30 -translate-x-1/2 rounded-full border-2 border-[#231307] bg-[#facc15] px-3 py-0.5 text-[12px] font-black text-[#231307]">
              {ballStreak}
            </div>
          )}

          {/* ── AUTHENTIC CLASSIC POU SVG CHARACTER ── */}
          <button
            type="button"
            onClick={handlePetPou}
            aria-label={`coccola ${pou.name}`}
            className="relative z-10 cursor-pointer border-0 bg-transparent p-0 focus:outline-none"
            style={{
              transform:
                bounce === 'jump'
                  ? 'translateY(-28px) scale(0.96, 1.06)'
                  : bounce === 'squash'
                    ? 'scale(1.09, 0.9) translateY(8px)'
                    : pou.sleeping
                      ? 'scale(1.03, 0.95) translateY(8px)'
                      : 'translateY(0) scale(1)',
              transition: 'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <svg viewBox="0 0 240 214" className="h-[232px] w-[256px]" aria-hidden="true">
              <defs>
                <radialGradient id="realPouFill" cx="46%" cy="32%" r="70%">
                  <stop offset="0%" stopColor={skin.hi} />
                  <stop offset="58%" stopColor={skin.mid} />
                  <stop offset="100%" stopColor={skin.dark} />
                </radialGradient>
                <clipPath id="realPouClip">
                  <path d="M120 34 C 154 34, 182 70, 203 122 C 219 162, 206 192, 120 192 C 34 192, 21 162, 37 122 C 58 70, 86 34, 120 34 Z" />
                </clipPath>
              </defs>

              {/* Soft contact ground shadow */}
              <ellipse
                cx="120"
                cy="194"
                rx={bounce === 'jump' ? 60 : 88}
                ry={bounce === 'jump' ? 8 : 13}
                fill="rgba(0,0,0,0.24)"
                style={{ transition: 'all 0.2s ease' }}
              />

              {/* Classic Pou body silhouette */}
              <path
                d="M120 34 C 154 34, 182 70, 203 122 C 219 162, 206 192, 120 192 C 34 192, 21 162, 37 122 C 58 70, 86 34, 120 34 Z"
                fill="url(#realPouFill)"
              />

              {/* Subtle bottom inner rim shadow (authentic real Pou shading) */}
              <g clipPath="url(#realPouClip)">
                <path
                  d="M24 148 Q120 202 216 148 L220 205 L20 205 Z"
                  fill={skin.rim}
                  opacity="0.34"
                />
                {/* Sick greenish tint when health is very low */}
                {sick && <rect x="0" y="0" width="240" height="214" fill="#65a30d" opacity="0.22" />}

                {/* Dirt smudges when dirty */}
                {pou.clean < 70 && (
                  <g fill="#4f3318" opacity="0.6">
                    <ellipse cx="62" cy="158" rx="11" ry="7" />
                    <circle cx="174" cy="152" r="7" />
                  </g>
                )}
                {pou.clean < 45 && (
                  <g fill="#3a220e" opacity="0.78">
                    <ellipse cx="158" cy="172" rx="12" ry="7" />
                    <circle cx="80" cy="134" r="6" />
                    <circle cx="130" cy="54" r="5" />
                  </g>
                )}

                {/* Optional blush (OFF by default like the real Pou!) */}
                {pou.extra === 'blush' && (
                  <g fill="#f472b6" opacity="0.52">
                    <ellipse cx="65" cy="136" rx="15" ry="9" />
                    <ellipse cx="175" cy="136" rx="15" ry="9" />
                  </g>
                )}
              </g>

              {/* Thick dark classic Pou outline */}
              <path
                d="M120 34 C 154 34, 182 70, 203 122 C 219 162, 206 192, 120 192 C 34 192, 21 162, 37 122 C 58 70, 86 34, 120 34 Z"
                fill="none"
                stroke={skin.stroke}
                strokeWidth="5.8"
                strokeLinejoin="round"
              />

              {/* Iconic HUGE almost-touching white Pou eyes */}
              {pou.sleeping ? (
                <g stroke={skin.stroke} strokeWidth="5.5" fill="none" strokeLinecap="round">
                  <path d="M70 111 Q93 122 115 111" />
                  <path d="M125 111 Q147 122 170 111" />
                </g>
              ) : (
                <g>
                  {/* Optional cute eyelashes behind eyes */}
                  {pou.extra === 'lashes' && (
                    <g stroke={skin.stroke} strokeWidth="3.5" strokeLinecap="round">
                      <line x1="72" y1="88" x2="62" y2="79" />
                      <line x1="80" y1="82" x2="73" y2="71" />
                      <line x1="168" y1="88" x2="178" y2="79" />
                      <line x1="160" y1="82" x2="167" y2="71" />
                    </g>
                  )}

                  {/* Left eye */}
                  <circle cx="92" cy="105" r="26.5" fill="#ffffff" stroke={skin.stroke} strokeWidth="4.8" />
                  {/* Right eye */}
                  <circle cx="148" cy="105" r="26.5" fill="#ffffff" stroke={skin.stroke} strokeWidth="4.8" />

                  {!blinking ? (
                    <>
                      <circle cx={92 + pupil.x} cy={105 + pupil.y} r="10.2" fill="#14100d" />
                      <circle cx={88.5 + pupil.x} cy={101 + pupil.y} r="2.2" fill="#ffffff" opacity="0.85" />
                      <circle cx={148 + pupil.x} cy={105 + pupil.y} r="10.2" fill="#14100d" />
                      <circle cx={144.5 + pupil.x} cy={101 + pupil.y} r="2.2" fill="#ffffff" opacity="0.85" />
                    </>
                  ) : (
                    <>
                      <line x1="69" y1="106" x2="115" y2="106" stroke={skin.stroke} strokeWidth="4.5" strokeLinecap="round" />
                      <line x1="125" y1="106" x2="171" y2="106" stroke={skin.stroke} strokeWidth="4.5" strokeLinecap="round" />
                    </>
                  )}

                  {/* Tired/sad drooping top eyelids when energy/health is low */}
                  {(pou.energy < 32 || sad) && !blinking && (
                    <g fill={skin.mid} stroke={skin.stroke} strokeWidth="3.5">
                      <path d="M66 100 A26.5 26.5 0 0 1 118 100 Q92 94 66 100 Z" />
                      <path d="M122 100 A26.5 26.5 0 0 1 174 100 Q148 94 122 100 Z" />
                    </g>
                  )}
                </g>
              )}

              {/* Classic Pou Glasses */}
              {pou.glasses === 'sun' && (
                <g>
                  <path d="M60 88 L116 88 L112 118 Q88 122 64 115 Z" fill="#1a1a2e" stroke="#000" strokeWidth="3.2" />
                  <path d="M124 88 L180 88 L176 115 Q152 122 128 118 Z" fill="#1a1a2e" stroke="#000" strokeWidth="3.2" />
                  <line x1="115" y1="96" x2="125" y2="96" stroke="#000" strokeWidth="5" />
                  <line x1="70" y1="94" x2="88" y2="94" stroke="#fff" strokeWidth="2.4" opacity="0.4" strokeLinecap="round" />
                  <line x1="134" y1="94" x2="152" y2="94" stroke="#fff" strokeWidth="2.4" opacity="0.4" strokeLinecap="round" />
                </g>
              )}
              {pou.glasses === 'round' && (
                <g fill="rgba(255,255,255,0.14)" stroke="#1e1b2e" strokeWidth="4.2">
                  <circle cx="92" cy="105" r="29" />
                  <circle cx="148" cy="105" r="29" />
                  <line x1="120" y1="104" x2="120" y2="104" strokeWidth="6" />
                </g>
              )}
              {pou.glasses === 'heart' && (
                <g fill="#ec4899" stroke="#4c1430" strokeWidth="3.2" opacity="0.88">
                  <path d="M92 120 C72 108, 66 90, 82 88 C88 88, 92 94, 92 94 C92 94, 96 88, 102 88 C118 90, 112 108, 92 120 Z" />
                  <path d="M148 120 C128 108, 122 90, 138 88 C144 88, 148 94, 148 94 C148 94, 152 88, 158 88 C174 90, 168 108, 148 120 Z" />
                  <line x1="112" y1="98" x2="128" y2="98" stroke="#4c1430" strokeWidth="4" />
                </g>
              )}

              {/* Optional mustache */}
              {pou.extra === 'mustache' && (
                <path
                  d="M120 144 C112 134, 90 135, 86 147 C96 150, 112 149, 120 144 C128 149, 144 150, 154 147 C150 135, 128 134, 120 144 Z"
                  fill="#26170b"
                  stroke="#120b05"
                  strokeWidth="2.2"
                />
              )}

              {/* Iconic Real Pou Mouth */}
              {mouthState === 'open' ? (
                <g>
                  <ellipse cx="120" cy="154" rx="20" ry="17" fill="#461313" stroke={skin.stroke} strokeWidth="4.2" />
                  <ellipse cx="120" cy="164" rx="12" ry="6.5" fill="#f472b6" />
                </g>
              ) : mouthState === 'chew' ? (
                <ellipse cx="120" cy="153" rx="15" ry="10" fill="#461313" stroke={skin.stroke} strokeWidth="4" />
              ) : pou.sleeping ? (
                <ellipse cx="120" cy="152" rx="6" ry="5" fill="#5b241d" stroke={skin.stroke} strokeWidth="3.5" />
              ) : sad ? (
                <path d="M98 160 Q120 144 142 160" fill="none" stroke={skin.stroke} strokeWidth="4.8" strokeLinecap="round" />
              ) : (
                <path d="M95 147 Q120 163 145 147" fill="none" stroke={skin.stroke} strokeWidth="4.8" strokeLinecap="round" />
              )}

              {/* Hats */}
              {pou.hat === 'bow' && (
                <g transform="translate(120, 34)">
                  <path d="M0 0 C -22 -20, -38 -8, -32 10 C -26 24, -8 12, 0 2 Z" fill="#f472b6" stroke="#3b1d2e" strokeWidth="4" />
                  <path d="M0 0 C 22 -20, 38 -8, 32 10 C 26 24, 8 12, 0 2 Z" fill="#f472b6" stroke="#3b1d2e" strokeWidth="4" />
                  <circle cx="0" cy="2" r="8" fill="#fbcfe8" stroke="#3b1d2e" strokeWidth="3.5" />
                </g>
              )}
              {pou.hat === 'cap' && (
                <g transform="translate(120, 38)">
                  <path d="M-46 14 C -44 -20, 44 -20, 46 14 Z" fill="#ef4444" stroke="#2a1111" strokeWidth="4.2" />
                  <path d="M-5 8 L58 14 C60 22, 26 26, -6 18 Z" fill="#dc2626" stroke="#2a1111" strokeWidth="4" />
                  <circle cx="0" cy="-12" r="4" fill="#fff" />
                </g>
              )}
              {pou.hat === 'beanie' && (
                <g transform="translate(120, 38)">
                  <path d="M-48 16 C -46 -26, 46 -26, 48 16 Z" fill="#a98bec" stroke="#2f1f59" strokeWidth="4.2" />
                  <rect x="-52" y="8" width="104" height="16" rx="8" fill="#d9c8fb" stroke="#2f1f59" strokeWidth="4" />
                  <circle cx="0" cy="-22" r="10" fill="#fef08a" stroke="#2f1f59" strokeWidth="3.5" />
                </g>
              )}
              {pou.hat === 'headphones' && (
                <g>
                  <path d="M44 104 C 44 14, 196 14, 196 104" fill="none" stroke="#1e1b2e" strokeWidth="10" strokeLinecap="round" />
                  <rect x="25" y="88" width="23" height="46" rx="10" fill="#22b3a0" stroke="#1e1b2e" strokeWidth="4" />
                  <rect x="192" y="88" width="23" height="46" rx="10" fill="#22b3a0" stroke="#1e1b2e" strokeWidth="4" />
                </g>
              )}
              {pou.hat === 'crown' && (
                <g transform="translate(120, 32)">
                  <path d="M-36 10 L-40 -22 L-16 -5 L0 -32 L16 -5 L40 -22 L36 10 Z" fill="#facc15" stroke="#231307" strokeWidth="4" strokeLinejoin="round" />
                  <circle cx="0" cy="-14" r="4.5" fill="#ec4899" />
                  <circle cx="-22" cy="-1" r="3" fill="#38bdf8" />
                  <circle cx="22" cy="-1" r="3" fill="#38bdf8" />
                </g>
              )}

              {/* Persistent soap foam bubbles stuck onto Pou's body! */}
              {foam.map((b) => (
                <g key={b.id}>
                  <circle cx={b.x} cy={b.y} r={b.r} fill="#ffffff" fillOpacity="0.92" stroke="#7dd3fc" strokeWidth="2" />
                  <circle cx={b.x - b.r * 0.32} cy={b.y - b.r * 0.3} r={b.r * 0.25} fill="#e0f2fe" />
                </g>
              ))}
            </svg>
          </button>
        </div>

        {/* Active dragged item overlays (food / potion / soap / shower) */}
        {dragFood && dragPos && (
          <div
            className="pointer-events-none absolute z-50 text-5xl drop-shadow-lg"
            style={{ left: `${dragPos.x}%`, top: `${dragPos.y}%`, transform: 'translate(-50%, -50%)' }}
          >
            {dragFood.icon}
          </div>
        )}
        {dragPotion && dragPos && (
          <div
            className="pointer-events-none absolute z-50 h-16 w-14"
            style={{ left: `${dragPos.x}%`, top: `${dragPos.y}%`, transform: 'translate(-50%, -50%) rotate(-18deg)' }}
          >
            <PotionFlask liquid={dragPotion.liquid} label={dragPotion.label} />
          </div>
        )}
        {activeTool === 'soap' && toolPos && (
          <div
            className="pointer-events-none absolute z-50 flex h-12 w-16 items-center justify-center rounded-xl border-[3px] border-[#0c4a6e] bg-gradient-to-br from-[#fbcfe8] to-[#f472b6] text-xl shadow-lg"
            style={{ left: `${toolPos.x}%`, top: `${toolPos.y}%`, transform: 'translate(-50%, -50%) rotate(-14deg)' }}
          >
            🧼
          </div>
        )}
        {activeTool === 'shower' && toolPos && (
          <div
            className="pointer-events-none absolute z-50 flex flex-col items-center"
            style={{ left: `${toolPos.x}%`, top: `${toolPos.y - 3}%`, transform: 'translate(-50%, -50%)' }}
          >
            <div className="h-4 w-3 rounded-t border-x-[2.5px] border-t-[2.5px] border-[#1e293b] bg-[#94a3b8]" />
            <div className="flex h-6 w-16 items-end justify-center gap-1.5 rounded-t-xl rounded-b-md border-[3px] border-[#1e293b] bg-gradient-to-b from-[#e2e8f0] to-[#64748b] pb-1 shadow-md">
              <span className="h-1 w-1 rounded-full bg-[#1e293b]" />
              <span className="h-1 w-1 rounded-full bg-[#1e293b]" />
              <span className="h-1 w-1 rounded-full bg-[#1e293b]" />
              <span className="h-1 w-1 rounded-full bg-[#1e293b]" />
              <span className="h-1 w-1 rounded-full bg-[#1e293b]" />
            </div>
            <div className="mt-0.5 flex gap-1.5 text-[#0ea5e9] text-lg font-black leading-none animate-pulse">
              <span>│</span>
              <span>│</span>
              <span>│</span>
              <span>│</span>
            </div>
          </div>
        )}

        {/* ── AUTHENTIC BOTTOM TRAY BAR (changes per room like real Pou!) ── */}
        <div className="relative z-30 flex items-center justify-between gap-2 px-3 pb-3 pt-1">
          {room === 'kitchen' && (
            <>
              <button
                type="button"
                onClick={() => setFridgeOpen(true)}
                className="flex h-[60px] w-[62px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] border-[#231307] bg-gradient-to-b from-[#e0f2fe] to-[#bae6fd] text-[10px] font-extrabold text-[#1e293b] shadow-[0_3px_0_rgba(0,0,0,0.28)] active:scale-95"
              >
                <span className="text-2xl leading-none">🧊</span>
                <span>frigo</span>
              </button>

              {/* Food Carousel directly on kitchen counter */}
              <div className="flex flex-1 items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFoodIdx((i) => (i - 1 + POU_FOODS.length) % POU_FOODS.length)}
                  className="h-9 w-8 cursor-pointer rounded-xl border-2 border-[#231307] bg-white/80 text-lg font-black text-[#231307]"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    if (!stageRef.current) return;
                    dragStartRef.current = { x: e.clientX, y: e.clientY };
                    dragMovedRef.current = false;
                    dragFoodRef.current = currentFood;
                    setDragFood(currentFood);
                    const rect = stageRef.current.getBoundingClientRect();
                    const pos = {
                      x: ((e.clientX - rect.left) / rect.width) * 100,
                      y: ((e.clientY - rect.top) / rect.height) * 100,
                    };
                    dragPosRef.current = pos;
                    setDragPos(pos);
                  }}
                  onClick={() => {
                    if (dragMovedRef.current) {
                      dragMovedRef.current = false;
                      return;
                    }
                    feedPou(currentFood);
                  }}
                  className="flex h-[68px] w-[108px] cursor-grab flex-col items-center justify-center rounded-2xl border-[3px] border-[#231307] bg-[#fff8e7]/95 shadow-[0_3px_0_rgba(0,0,0,0.28)] active:cursor-grabbing touch-none"
                >
                  <span className="text-[32px] leading-none">{currentFood.icon}</span>
                  <span className="text-[10px] font-extrabold text-[#231307]">
                    {currentFood.label} {currentFood.cost > 0 ? `· ¢${currentFood.cost}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFoodIdx((i) => (i + 1) % POU_FOODS.length)}
                  className="h-9 w-8 cursor-pointer rounded-xl border-2 border-[#231307] bg-white/80 text-lg font-black text-[#231307]"
                >
                  ›
                </button>
              </div>
            </>
          )}

          {room === 'bath' && (
            <div className="flex w-full items-center justify-center gap-3">
              <button
                type="button"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  if (!stageRef.current) return;
                  toolRef.current = 'soap';
                  setActiveTool('soap');
                  const rect = stageRef.current.getBoundingClientRect();
                  setToolPos({
                    x: ((e.clientX - rect.left) / rect.width) * 100,
                    y: ((e.clientY - rect.top) / rect.height) * 100,
                  });
                }}
                onClick={() => applyBathTool('soap', 50, 50)}
                className="flex h-[64px] flex-1 cursor-grab flex-col items-center justify-center rounded-2xl border-[3px] border-[#0c4a6e] bg-gradient-to-b from-[#fce7f3] to-[#f472b6] text-[11px] font-extrabold text-[#4c1430] shadow-[0_3px_0_rgba(0,0,0,0.25)] touch-none"
              >
                <span className="text-2xl leading-none">🧼</span>
                <span>sapone</span>
              </button>

              <div className="flex flex-col items-center rounded-xl border-2 border-[#0c4a6e]/40 bg-white/80 px-2.5 py-1 text-[10px] font-black text-[#0c4a6e] tabular-nums">
                <span>🫧</span>
                <span>{Math.round(pou.clean)}%</span>
              </div>

              <button
                type="button"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  if (!stageRef.current) return;
                  toolRef.current = 'shower';
                  setActiveTool('shower');
                  const rect = stageRef.current.getBoundingClientRect();
                  setToolPos({
                    x: ((e.clientX - rect.left) / rect.width) * 100,
                    y: ((e.clientY - rect.top) / rect.height) * 100,
                  });
                }}
                onClick={() => applyBathTool('shower', 50, 48)}
                className="flex h-[64px] flex-1 cursor-grab flex-col items-center justify-center rounded-2xl border-[3px] border-[#0c4a6e] bg-gradient-to-b from-[#e0f2fe] to-[#38bdf8] text-[11px] font-extrabold text-[#0c4a6e] shadow-[0_3px_0_rgba(0,0,0,0.25)] touch-none"
              >
                <span className="text-2xl leading-none">🚿</span>
                <span>doccia</span>
              </button>
            </div>
          )}

          {room === 'lab' && (
            <div className="flex w-full items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setPotionIdx((i) => (i - 1 + POTIONS.length) % POTIONS.length)}
                className="h-9 w-8 cursor-pointer rounded-xl border-2 border-[#231307] bg-white/80 text-lg font-black text-[#231307]"
              >
                ‹
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  if (!stageRef.current) return;
                  dragStartRef.current = { x: e.clientX, y: e.clientY };
                  dragMovedRef.current = false;
                  dragPotionRef.current = currentPotion;
                  setDragPotion(currentPotion);
                  const rect = stageRef.current.getBoundingClientRect();
                  const pos = {
                    x: ((e.clientX - rect.left) / rect.width) * 100,
                    y: ((e.clientY - rect.top) / rect.height) * 100,
                  };
                  dragPosRef.current = pos;
                  setDragPos(pos);
                }}
                onClick={() => {
                  if (dragMovedRef.current) {
                    dragMovedRef.current = false;
                    return;
                  }
                  drinkPotion(currentPotion);
                }}
                className="flex h-[68px] w-[148px] cursor-grab items-center justify-center gap-2 rounded-2xl border-[3px] border-[#231307] bg-white/90 px-3 shadow-[0_3px_0_rgba(0,0,0,0.25)] touch-none"
              >
                <div className="h-12 w-10 shrink-0">
                  <PotionFlask liquid={currentPotion.liquid} label={currentPotion.label} />
                </div>
                <div className="text-left leading-tight">
                  <div className="text-[11px] font-black text-[#231307]">{currentPotion.label}</div>
                  <div className="text-[9.5px] font-bold text-[#475569]">¢{currentPotion.cost}</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPotionIdx((i) => (i + 1) % POTIONS.length)}
                className="h-9 w-8 cursor-pointer rounded-xl border-2 border-[#231307] bg-white/80 text-lg font-black text-[#231307]"
              >
                ›
              </button>
            </div>
          )}

          {room === 'play' && (
            <div className="flex w-full items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex h-[60px] w-[72px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] border-[#231307] bg-gradient-to-b from-[#fce7f3] to-[#f9a8d4] text-[10px] font-extrabold text-[#4c1430] shadow-[0_3px_0_rgba(0,0,0,0.25)] active:scale-95"
              >
                <span className="text-xl leading-none">👕</span>
                <span>negozio</span>
              </button>
              <button
                type="button"
                onClick={startBall}
                className="flex h-[60px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-[3px] border-[#231307] bg-gradient-to-b from-[#fef08a] to-[#facc15] text-[13px] font-black text-[#231307] shadow-[0_3px_0_rgba(0,0,0,0.25)] active:scale-95"
              >
                <span className="text-2xl">⚽</span>
                <span>palleggia {pou.ballBest > 0 ? `(${pou.ballBest})` : ''}</span>
              </button>
            </div>
          )}

          {room === 'sleep' && (
            <div className="flex w-full items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShopOpen(true)}
                className="flex h-[60px] w-[82px] cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] border-[#231307] bg-gradient-to-b from-[#ede9fe] to-[#c4b5fd] text-[10px] font-extrabold text-[#2e1065] shadow-[0_3px_0_rgba(0,0,0,0.25)] active:scale-95"
              >
                <span className="text-xl leading-none">👗</span>
                <span>armadio</span>
              </button>
              <button
                type="button"
                onClick={toggleLamp}
                className={`flex h-[60px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-[3px] border-[#231307] text-[13px] font-black shadow-[0_3px_0_rgba(0,0,0,0.25)] active:scale-95 ${
                  pou.sleeping
                    ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#231307]'
                    : 'bg-gradient-to-b from-[#4338ca] to-[#1e1b4b] text-[#fef08a]'
                }`}
              >
                <span className="text-2xl">{pou.sleeping ? '💡' : '🌙'}</span>
                <span>{pou.sleeping ? 'accendi luce' : 'spegni luce'}</span>
              </button>
            </div>
          )}
        </div>

        {/* ── FRIDGE OVERLAY (Kitchen shop) ── */}
        {fridgeOpen && (
          <div className="absolute inset-0 z-50 flex flex-col bg-[#f0f9ff]/97 p-3 text-[#1e293b]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-black">🧊 frigo</span>
              <button
                type="button"
                onClick={() => setFridgeOpen(false)}
                className="cursor-pointer rounded-xl border-2 border-[#231307] bg-[#ef4444] px-2.5 py-0.5 text-[11px] font-extrabold text-white"
              >
                ✕
              </button>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
              {POU_FOODS.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFoodIdx(i);
                    feedPou(f);
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-[2.5px] border-[#231307] bg-white p-2 shadow-[0_2px_0_rgba(0,0,0,0.2)] active:scale-95"
                >
                  <span className="text-3xl leading-none">{f.icon}</span>
                  <span className="text-[10.5px] font-extrabold">{f.label}</span>
                  <span className="text-[9.5px] font-bold text-[#b45309]">
                    {f.cost === 0 ? 'gratis' : `¢${f.cost}`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── CLOSET / SHOP OVERLAY (Colors, Hats, Glasses, Extras, Walls) ── */}
        {shopOpen && (
          <div className="absolute inset-0 z-50 flex flex-col bg-[#fff7ed]/98 p-3 text-[#231307]">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-black">👕 armadio · ¢{pou.coins}</span>
              <button
                type="button"
                onClick={() => setShopOpen(false)}
                className="cursor-pointer rounded-xl border-2 border-[#231307] bg-[#ef4444] px-2.5 py-0.5 text-[11px] font-extrabold text-white"
              >
                ✕
              </button>
            </div>

            <div className="mb-2.5 grid grid-cols-5 gap-1">
              {(
                [
                  ['skin', 'colori'],
                  ['hat', 'cappelli'],
                  ['glasses', 'occhiali'],
                  ['extra', 'extra'],
                  ['wall', 'sfondi'],
                ] as [ShopTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShopTab(id)}
                  className={`cursor-pointer rounded-xl border-2 border-[#231307] py-1 text-[9.5px] font-extrabold ${
                    shopTab === id ? 'bg-[#facc15]' : 'bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto pr-0.5 content-start">
              {shopTab === 'skin' &&
                SKINS.map((s) => {
                  const owned = pou.ownedSkins.includes(s.id);
                  const equipped = pou.skin === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => buyOrEquip('skin', 'ownedSkins', s.id, s.cost, s.label)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[2.5px] border-[#231307] p-2 ${
                        equipped ? 'bg-[#d9f99d]' : 'bg-white'
                      }`}
                    >
                      <span
                        className="h-9 w-10 rounded-[50%_50%_44%_44%] border-2 border-[#231307]"
                        style={{ background: `radial-gradient(circle at 38% 30%, ${s.hi}, ${s.mid})` }}
                      />
                      <span className="text-[10px] font-extrabold">{s.label}</span>
                      <span className="text-[9px] font-bold opacity-75">
                        {equipped ? 'in uso' : owned ? 'usa' : `¢${s.cost}`}
                      </span>
                    </button>
                  );
                })}

              {shopTab === 'hat' &&
                HATS.map((h) => {
                  const owned = pou.ownedHats.includes(h.id);
                  const equipped = pou.hat === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => buyOrEquip('hat', 'ownedHats', h.id, h.cost, h.label)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[2.5px] border-[#231307] p-2 ${
                        equipped ? 'bg-[#d9f99d]' : 'bg-white'
                      }`}
                    >
                      <span className="text-2xl leading-none">{h.icon}</span>
                      <span className="text-[10px] font-extrabold">{h.label}</span>
                      <span className="text-[9px] font-bold opacity-75">
                        {equipped ? 'in uso' : owned ? 'usa' : `¢${h.cost}`}
                      </span>
                    </button>
                  );
                })}

              {shopTab === 'glasses' &&
                GLASSES_LIST.map((g) => {
                  const owned = pou.ownedGlasses.includes(g.id);
                  const equipped = pou.glasses === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => buyOrEquip('glasses', 'ownedGlasses', g.id, g.cost, g.label)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[2.5px] border-[#231307] p-2 ${
                        equipped ? 'bg-[#d9f99d]' : 'bg-white'
                      }`}
                    >
                      <span className="text-2xl leading-none">{g.icon}</span>
                      <span className="text-[10px] font-extrabold">{g.label}</span>
                      <span className="text-[9px] font-bold opacity-75">
                        {equipped ? 'in uso' : owned ? 'usa' : `¢${g.cost}`}
                      </span>
                    </button>
                  );
                })}

              {shopTab === 'extra' &&
                EXTRAS.map((x) => {
                  const owned = pou.ownedExtras.includes(x.id);
                  const equipped = pou.extra === x.id;
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => buyOrEquip('extra', 'ownedExtras', x.id, x.cost, x.label)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[2.5px] border-[#231307] p-2 ${
                        equipped ? 'bg-[#d9f99d]' : 'bg-white'
                      }`}
                    >
                      <span className="text-2xl leading-none">{x.icon}</span>
                      <span className="text-[10px] font-extrabold">{x.label}</span>
                      <span className="text-[9px] font-bold opacity-75">
                        {equipped ? 'in uso' : owned ? 'usa' : `¢${x.cost}`}
                      </span>
                    </button>
                  );
                })}

              {shopTab === 'wall' &&
                WALLS.map((w) => {
                  const owned = pou.ownedWalls.includes(w.id);
                  const equipped = pou.wall === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => buyOrEquip('wall', 'ownedWalls', w.id, w.cost, w.label)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-[2.5px] border-[#231307] p-2 ${
                        equipped ? 'bg-[#d9f99d]' : 'bg-white'
                      }`}
                    >
                      <span
                        className="h-9 w-full rounded-lg border-2 border-[#231307]"
                        style={{ background: w.swatch }}
                      />
                      <span className="text-[10px] font-extrabold">{w.label}</span>
                      <span className="text-[9px] font-bold opacity-75">
                        {equipped ? 'in uso' : owned ? 'usa' : `¢${w.cost}`}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Tiny helper hint below frame */}
      <p className="helper-text mt-2 mb-0 text-center text-[10.5px]">
        {room === 'kitchen' && 'trascina il cibo verso la bocca di pou oppure cliccalo'}
        {room === 'bath' && 'tieni premuto e trascina sapone e doccia su pou!'}
        {room === 'lab' && 'trascina una pozione sulla bocca di pou per berla'}
        {room === 'play' && 'tocca pou per coccolarlo o gioca con la palla'}
        {room === 'sleep' && 'tocca la lampadina per far dormire o svegliare pou'}
      </p>
    </div>
  );
}
