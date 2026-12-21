import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Pause, Play } from 'lucide-react';
import { STORAGE_KEYS } from '../data/defaults';
import { PacManAudioEngine } from '../lib/pacmanAudio';

type GamePhase = 'IDLE' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'LEVEL_CLEAR' | 'GAME_OVER';
type Dir = { x: number; y: number };

interface Ghost {
  name: string;
  color: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  dir: Dir;
  released: boolean;
  releaseAt: number;
  frightened: boolean;
  eaten: boolean;
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  life: number;
}

// 1 = wall, 0 = dot, 2 = empty, 3 = ghost house, 4 = gate, 5 = power pellet
const BASE_MAP: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 5, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 5, 1],
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 0, 1, 1, 2, 2, 2, 1, 1, 0, 1, 1, 1, 1],
  [2, 2, 2, 2, 0, 2, 2, 1, 4, 1, 2, 2, 0, 2, 2, 2, 2],
  [1, 1, 1, 1, 0, 1, 2, 3, 3, 3, 2, 1, 0, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 1, 2, 1, 1, 1, 2, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 1, 0, 1],
  [1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1],
  [1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1],
  [1, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

const COLS = BASE_MAP[0].length;
const ROWS = BASE_MAP.length;
const TILE = 24;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;

const DIRS: Dir[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

const DIR_MAP: Record<string, Dir> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function countPellets(grid: number[][]): number {
  let n = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 0 || grid[r][c] === 5) n++;
    }
  }
  return n;
}

function createInitialGhosts(level: number): Ghost[] {
  const offset = Math.max(0, 6 - level * 2);
  return [
    {
      name: 'CORPO',
      color: '#ff2b2b',
      x: 8,
      y: 6,
      homeX: 8,
      homeY: 8,
      dir: { x: -1, y: 0 },
      released: true,
      releaseAt: 0,
      frightened: false,
      eaten: false,
    },
    {
      name: 'CRISTO',
      color: '#ffb8ff',
      x: 7,
      y: 8,
      homeX: 7,
      homeY: 8,
      dir: { x: 0, y: -1 },
      released: false,
      releaseAt: 10 + offset,
      frightened: false,
      eaten: false,
    },
    {
      name: 'SPIRITO',
      color: '#00ffff',
      x: 8,
      y: 8,
      homeX: 8,
      homeY: 8,
      dir: { x: 0, y: -1 },
      released: false,
      releaseAt: 22 + offset,
      frightened: false,
      eaten: false,
    },
    {
      name: 'SANTO',
      color: '#ffb852',
      x: 9,
      y: 8,
      homeX: 9,
      homeY: 8,
      dir: { x: 0, y: -1 },
      released: false,
      releaseAt: 34 + offset,
      frightened: false,
      eaten: false,
    },
  ];
}

export function PacManGame({ soundEnabled }: { soundEnabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<PacManAudioEngine | null>(null);
  const countdownTimersRef = useRef<number[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<GamePhase>('IDLE');
  const [countdownLabel, setCountdownLabel] = useState<string>('READY!');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem(STORAGE_KEYS.pacBest) || 0));
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [muted, setMuted] = useState(false);

  const stateRef = useRef({
    grid: BASE_MAP.map((row) => [...row]),
    totalPellets: countPellets(BASE_MAP),
    pelletsLeft: countPellets(BASE_MAP),
    pac: { x: 8, y: 10, dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 }, mouth: 0.2 },
    ghosts: createInitialGhosts(1),
    tick: 0,
    powerTicks: 0,
    ghostCombo: 0,
    score: 0,
    lives: 3,
    level: 1,
    phase: 'IDLE' as GamePhase,
    popups: [] as FloatingScore[],
    dyingFrames: 0,
  });

  // Keep refs in sync with UI state
  const updateBest = useCallback((nextScore: number) => {
    setBest((prev) => {
      if (nextScore > prev) {
        try {
          localStorage.setItem(STORAGE_KEYS.pacBest, String(nextScore));
        } catch {
          // ignore
        }
        return nextScore;
      }
      return prev;
    });
  }, []);

  // Init Web Audio engine
  useEffect(() => {
    const engine = new PacManAudioEngine();
    engine.setMuted(muted || !soundEnabled);
    audioRef.current = engine;
    return () => {
      countdownTimersRef.current.forEach((id) => window.clearTimeout(id));
      countdownTimersRef.current = [];
      engine.stopAll();
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted || !soundEnabled);
  }, [muted, soundEnabled]);

  const drawScene = useCallback((animTime: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;
    const { grid, pac, ghosts, popups, powerTicks } = st;

    // Deep 1980s CRT black background
    ctx.fillStyle = '#04040e';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Classic glowing cobalt-blue maze walls + warm pellets
    const pulse = Math.sin(animTime * 0.008) > 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        const x = c * TILE;
        const y = r * TILE;

        if (cell === 1) {
          // Classic double-stroked arcade maze wall
          const topWall = r > 0 && grid[r - 1][c] === 1;
          const botWall = r < ROWS - 1 && grid[r + 1][c] === 1;
          const leftWall = c > 0 && grid[r][c - 1] === 1;
          const rightWall = c < COLS - 1 && grid[r][c + 1] === 1;

          ctx.fillStyle = '#070726';
          ctx.fillRect(x, y, TILE, TILE);

          ctx.strokeStyle = '#2440ff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          if (!topWall) {
            ctx.moveTo(x + 1, y + 3);
            ctx.lineTo(x + TILE - 1, y + 3);
          }
          if (!botWall) {
            ctx.moveTo(x + 1, y + TILE - 3);
            ctx.lineTo(x + TILE - 1, y + TILE - 3);
          }
          if (!leftWall) {
            ctx.moveTo(x + 3, y + 1);
            ctx.lineTo(x + 3, y + TILE - 1);
          }
          if (!rightWall) {
            ctx.moveTo(x + TILE - 3, y + 1);
            ctx.lineTo(x + TILE - 3, y + TILE - 1);
          }
          ctx.stroke();
        } else if (cell === 4) {
          // Ghost house pink gate
          ctx.fillStyle = '#ffb8ff';
          ctx.fillRect(x, y + TILE / 2 - 2, TILE, 4);
        } else if (cell === 0) {
          ctx.fillStyle = '#ffb8ae';
          ctx.fillRect(x + TILE / 2 - 2.2, y + TILE / 2 - 2.2, 4.4, 4.4);
        } else if (cell === 5 && pulse) {
          ctx.fillStyle = '#fff0b8';
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Pac-Man (classic bright arcade yellow)
    const px = pac.x * TILE + TILE / 2;
    const py = pac.y * TILE + TILE / 2;
    const angle = Math.atan2(pac.dir.y, pac.dir.x);
    const chomp =
      st.phase === 'PLAYING'
        ? 0.06 + Math.abs(Math.sin(animTime * 0.014)) * 0.34
        : 0.24;

    if (st.dyingFrames > 0) {
      const progress = Math.min(1, st.dyingFrames / 10);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.arc(px, py, TILE * 0.42, angle + progress * Math.PI, angle + Math.PI * 2 - progress * Math.PI);
      ctx.lineTo(px, py);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.arc(px, py, TILE * 0.42, angle + chomp * Math.PI, angle + (2 - chomp) * Math.PI);
      ctx.lineTo(px, py);
      ctx.fill();
    }

    // Ghosts (classic wavy skirt + expressive directional eyes)
    const skirtPhase = Math.floor(animTime / 140) % 2;
    ghosts.forEach((g) => {
      const gx = g.x * TILE + TILE / 2;
      const gy = g.y * TILE + TILE / 2;
      const r = TILE * 0.42;

      const flashWhite = g.frightened && powerTicks <= 10 && Math.floor(animTime / 120) % 2 === 0;
      const bodyColor = g.eaten
        ? 'transparent'
        : g.frightened
          ? flashWhite
            ? '#ffffff'
            : '#2121ff'
          : g.color;

      if (!g.eaten) {
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.arc(gx, gy - 1, r, Math.PI, 0);
        ctx.lineTo(gx + r, gy + r);
        // wavy bottom skirt
        const seg = (r * 2) / 3;
        for (let i = 0; i < 3; i++) {
          const sx = gx + r - i * seg;
          const up = (i + skirtPhase) % 2 === 0;
          ctx.lineTo(sx - seg / 2, gy + r - (up ? 4 : 0));
          ctx.lineTo(sx - seg, gy + r);
        }
        ctx.closePath();
        ctx.fill();
      }

      if (g.frightened && !g.eaten) {
        // Frightened classic squiggly face
        ctx.fillStyle = flashWhite ? '#ff2b2b' : '#ffb8ae';
        ctx.fillRect(gx - 4.5, gy - 4, 3, 3);
        ctx.fillRect(gx + 1.5, gy - 4, 3, 3);
        ctx.strokeStyle = flashWhite ? '#ff2b2b' : '#ffb8ae';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx - 6, gy + 3);
        ctx.lineTo(gx - 3, gy + 1);
        ctx.lineTo(gx, gy + 3);
        ctx.lineTo(gx + 3, gy + 1);
        ctx.lineTo(gx + 6, gy + 3);
        ctx.stroke();
      } else {
        // Classic white eyes with pupils looking toward direction
        const ex = g.dir.x * 1.6;
        const ey = g.dir.y * 1.6;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 3.6, gy - 2.5, 2.9, 0, Math.PI * 2);
        ctx.arc(gx + 3.6, gy - 2.5, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1430ff';
        ctx.beginPath();
        ctx.arc(gx - 3.6 + ex, gy - 2.5 + ey, 1.5, 0, Math.PI * 2);
        ctx.arc(gx + 3.6 + ex, gy - 2.5 + ey, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle classic rival name tag above normal ghosts
      if (!g.frightened && !g.eaten && st.phase !== 'IDLE') {
        ctx.font = '700 7px "Space Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fillText(g.name, gx, gy - r - 2);
      }
    });

    // Floating score popups when eating ghosts or power pellets
    popups.forEach((p) => {
      ctx.font = '700 9px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00ffff';
      ctx.fillText(p.text, p.x * TILE + TILE / 2, p.y * TILE + 6);
    });

    // Subtle CRT scanlines overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < CANVAS_H; y += 4) {
      ctx.fillRect(0, y, CANVAS_W, 1);
    }
  }, []);

  const canMovePac = (grid: number[][], x: number, y: number): boolean => {
    if (y < 0 || y >= ROWS) return false;
    const wx = (x + COLS) % COLS;
    const cell = grid[y][wx];
    return cell !== 1 && cell !== 3 && cell !== 4;
  };

  const canMoveGhost = (grid: number[][], x: number, y: number, canUseDoor: boolean): boolean => {
    if (y < 0 || y >= ROWS) return false;
    const wx = (x + COLS) % COLS;
    const cell = grid[y][wx];
    if (cell === 1) return false;
    if (cell === 4 && !canUseDoor) return false;
    return true;
  };

  const resetPositions = (nextLevel = stateRef.current.level) => {
    const st = stateRef.current;
    st.pac = { x: 8, y: 10, dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 }, mouth: 0.2 };
    st.ghosts = createInitialGhosts(nextLevel);
    st.powerTicks = 0;
    st.ghostCombo = 0;
    st.dyingFrames = 0;
  };

  const clearCountdownTimers = () => {
    countdownTimersRef.current.forEach((id) => window.clearTimeout(id));
    countdownTimersRef.current = [];
  };

  const runCountdownAndStart = useCallback(() => {
    clearCountdownTimers();
    const st = stateRef.current;
    st.phase = 'COUNTDOWN';
    setPhase('COUNTDOWN');
    setCountdownLabel('READY!');

    audioRef.current?.stopSiren();
    audioRef.current?.playIntroMelody();

    const seq: Array<[number, string, boolean]> = [
      [750, '3', false],
      [1500, '2', false],
      [2250, '1', false],
      [2950, 'GO!', true],
    ];

    seq.forEach(([delay, label, isGo]) => {
      const id = window.setTimeout(() => {
        setCountdownLabel(label);
        audioRef.current?.playCountdownTick(isGo);
      }, delay);
      countdownTimersRef.current.push(id);
    });

    const goId = window.setTimeout(() => {
      stateRef.current.phase = 'PLAYING';
      setPhase('PLAYING');
      audioRef.current?.startSiren();
    }, 3320);
    countdownTimersRef.current.push(goId);
  }, []);

  const startNewGame = useCallback(() => {
    const st = stateRef.current;
    st.grid = BASE_MAP.map((row) => [...row]);
    st.totalPellets = countPellets(st.grid);
    st.pelletsLeft = st.totalPellets;
    st.score = 0;
    st.lives = 3;
    st.level = 1;
    st.tick = 0;
    st.popups = [];
    resetPositions(1);

    setScore(0);
    setLives(3);
    setLevel(1);
    runCountdownAndStart();
  }, [runCountdownAndStart]);

  const startNextLevel = useCallback(() => {
    const st = stateRef.current;
    st.level += 1;
    st.grid = BASE_MAP.map((row) => [...row]);
    st.totalPellets = countPellets(st.grid);
    st.pelletsLeft = st.totalPellets;
    st.tick = 0;
    st.popups = [];
    resetPositions(st.level);
    setLevel(st.level);
    runCountdownAndStart();
  }, [runCountdownAndStart]);

  const handleLifeLost = useCallback(() => {
    const st = stateRef.current;
    audioRef.current?.playDeath();
    st.lives -= 1;
    setLives(st.lives);

    if (st.lives <= 0) {
      st.phase = 'GAME_OVER';
      setPhase('GAME_OVER');
      updateBest(st.score);
      audioRef.current?.stopSiren();
      return;
    }

    st.phase = 'COUNTDOWN';
    setPhase('COUNTDOWN');
    setCountdownLabel('READY!');
    clearCountdownTimers();
    const id = window.setTimeout(() => {
      resetPositions(st.level);
      runCountdownAndStart();
    }, 1250);
    countdownTimersRef.current.push(id);
  }, [runCountdownAndStart, updateBest]);

  // Fixed-rate game tick
  useEffect(() => {
    const stepMs = Math.max(115, 165 - (level - 1) * 10);
    const interval = window.setInterval(() => {
      const st = stateRef.current;
      if (st.phase !== 'PLAYING') return;

      st.tick += 1;
      st.popups = st.popups
        .map((p) => ({ ...p, life: p.life - 1 }))
        .filter((p) => p.life > 0);

      if (st.powerTicks > 0) {
        st.powerTicks -= 1;
        if (st.powerTicks === 0) {
          st.ghosts.forEach((g) => {
            g.frightened = false;
          });
          st.ghostCombo = 0;
        }
      }

      // Move Pac-Man
      const pac = st.pac;
      if (canMovePac(st.grid, pac.x + pac.nextDir.x, pac.y + pac.nextDir.y)) {
        pac.dir = { ...pac.nextDir };
      }
      if (canMovePac(st.grid, pac.x + pac.dir.x, pac.y + pac.dir.y)) {
        pac.x = (pac.x + pac.dir.x + COLS) % COLS;
        pac.y += pac.dir.y;
      }

      // Eat dot or power pellet
      const cell = st.grid[pac.y][pac.x];
      if (cell === 0 || cell === 5) {
        st.grid[pac.y][pac.x] = 2;
        st.pelletsLeft -= 1;

        if (cell === 0) {
          st.score += 10;
          audioRef.current?.playWaka();
        } else {
          st.score += 50;
          st.powerTicks = Math.max(24, 42 - (st.level - 1) * 3);
          st.ghostCombo = 0;
          st.ghosts.forEach((g) => {
            if (!g.eaten) {
              g.frightened = true;
              g.dir = { x: -g.dir.x, y: -g.dir.y };
            }
          });
          audioRef.current?.playPowerPellet();
        }

        setScore(st.score);
        updateBest(st.score);

        if (st.pelletsLeft <= 0) {
          st.phase = 'LEVEL_CLEAR';
          setPhase('LEVEL_CLEAR');
          audioRef.current?.playLevelClear();
          clearCountdownTimers();
          const t = window.setTimeout(() => startNextLevel(), 1800);
          countdownTimersRef.current.push(t);
          return;
        }
      }

      // Dynamic siren update
      const progress = 1 - st.pelletsLeft / Math.max(1, st.totalPellets);
      audioRef.current?.updateSiren(progress, st.powerTicks > 0);

      // Collision check before ghosts move
      const checkGhostCollision = () => {
        for (const g of st.ghosts) {
          if (g.x === pac.x && g.y === pac.y) {
            if (g.eaten) continue;
            if (g.frightened) {
              g.eaten = true;
              g.frightened = false;
              st.ghostCombo += 1;
              const pts = 200 * Math.pow(2, st.ghostCombo - 1);
              st.score += pts;
              setScore(st.score);
              updateBest(st.score);
              st.popups.push({ x: g.x, y: g.y, text: `+${pts}`, life: 9 });
              audioRef.current?.playEatGhost();
            } else {
              handleLifeLost();
              return true;
            }
          }
        }
        return false;
      };

      if (checkGhostCollision()) return;

      // Move Ghosts
      st.ghosts.forEach((g, idx) => {
        if (!g.released && st.tick >= g.releaseAt) {
          g.released = true;
        }
        if (!g.released) return;

        // Frightened ghosts move slower; eaten ghosts return fast
        if (g.frightened && st.tick % 3 === 0) return;
        if (!g.eaten && !g.frightened && st.tick % 2 !== 0 && idx >= 1) return;

        const insideCage = st.grid[g.y][g.x] === 3 || st.grid[g.y][g.x] === 4;
        if (g.eaten && g.x === g.homeX && g.y === g.homeY) {
          g.eaten = false;
          g.frightened = false;
        }

        const valid = DIRS.filter((d) => canMoveGhost(st.grid, g.x + d.x, g.y + d.y, insideCage || g.eaten));
        if (valid.length === 0) return;

        const nonReverse = valid.filter((d) => !(d.x === -g.dir.x && d.y === -g.dir.y));
        const pool = nonReverse.length > 0 ? nonReverse : valid;

        if (g.eaten) {
          pool.sort(
            (a, b) =>
              Math.hypot(g.x + a.x - g.homeX, g.y + a.y - g.homeY) -
              Math.hypot(g.x + b.x - g.homeX, g.y + b.y - g.homeY),
          );
          g.dir = pool[0];
        } else if (insideCage) {
          pool.sort(
            (a, b) =>
              Math.hypot(g.x + a.x - 8, g.y + a.y - 6) -
              Math.hypot(g.x + b.x - 8, g.y + b.y - 6),
          );
          g.dir = pool[0];
        } else if (g.frightened) {
          // Run away from Pac-Man
          pool.sort(
            (a, b) =>
              Math.hypot(g.x + b.x - pac.x, g.y + b.y - pac.y) -
              Math.hypot(g.x + a.x - pac.x, g.y + a.y - pac.y),
          );
          g.dir = Math.random() < 0.7 ? pool[0] : pool[Math.floor(Math.random() * pool.length)];
        } else {
          // Mix of chase & classic scatter randomness
          const chaseChance = idx === 0 ? 0.72 : 0.45;
          if (Math.random() < chaseChance) {
            pool.sort(
              (a, b) =>
                Math.hypot(g.x + a.x - pac.x, g.y + a.y - pac.y) -
                Math.hypot(g.x + b.x - pac.x, g.y + b.y - pac.y),
            );
            g.dir = pool[0];
          } else {
            g.dir = pool[Math.floor(Math.random() * pool.length)];
          }
        }

        g.x = (g.x + g.dir.x + COLS) % COLS;
        g.y += g.dir.y;
      });

      checkGhostCollision();
    }, stepMs);

    return () => window.clearInterval(interval);
  }, [level, handleLifeLost, startNextLevel, updateBest]);

  // Smooth RAF canvas rendering loop
  useEffect(() => {
    let rafId = 0;
    const render = (t: number) => {
      drawScene(t);
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawScene]);

  const setDir = useCallback((dirName: string) => {
    const d = DIR_MAP[dirName];
    if (d) stateRef.current.pac.nextDir = d;
  }, []);

  // Keyboard controls (Arrows + WASD + Space/P to pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setDir('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setDir('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setDir('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setDir('right');
      } else if (e.key === 'p' || e.key === 'P') {
        if (stateRef.current.phase === 'PLAYING') {
          stateRef.current.phase = 'PAUSED';
          setPhase('PAUSED');
          audioRef.current?.stopSiren();
        } else if (stateRef.current.phase === 'PAUSED') {
          stateRef.current.phase = 'PLAYING';
          setPhase('PLAYING');
          audioRef.current?.startSiren();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setDir]);

  const togglePause = () => {
    if (phase === 'PLAYING') {
      stateRef.current.phase = 'PAUSED';
      setPhase('PAUSED');
      audioRef.current?.stopSiren();
    } else if (phase === 'PAUSED') {
      stateRef.current.phase = 'PLAYING';
      setPhase('PLAYING');
      audioRef.current?.startSiren();
    }
  };

  return (
    <div className="pacman-arcade-frame">
      {/* Classic 1980s Top Arcade Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b-2 border-[#2440ff]/60 text-white">
        <div className="flex items-center gap-4 min-w-0">
          <div>
            <div className="arcade-font text-[8px] text-[#ff5a5a] mb-0.5">1UP</div>
            <div className="arcade-font text-[12px] text-white tabular-nums">
              {String(score).padStart(5, '0')}
            </div>
          </div>
          <div>
            <div className="arcade-font text-[8px] text-[#ffdf00] mb-0.5">HIGH SCORE</div>
            <div className="arcade-font text-[12px] text-[#fff0b8] tabular-nums">
              {String(best).padStart(5, '0')}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="arcade-font text-[8px] text-[#00ffff] mb-0.5">LVL</div>
            <div className="arcade-font text-[12px] text-[#00ffff] tabular-nums">{level}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Lives shown as mini yellow Pac-Man icons */}
          <div className="flex items-center gap-1 mr-1" aria-label={`Vite: ${lives}`}>
            {Array.from({ length: Math.max(0, lives) }).map((_, i) => (
              <svg key={i} width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M10 10 L18.5 5.5 A9.5 9.5 0 1 0 18.5 14.5 Z" fill="#ffdf00" />
              </svg>
            ))}
          </div>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="flex items-center justify-center w-9 h-9 rounded-md border-2 border-[#2440ff] bg-[#0b0b28] text-white hover:bg-[#19194a] cursor-pointer"
              aria-label={phase === 'PAUSED' ? 'Riprendi' : 'Pausa'}
              title={phase === 'PAUSED' ? 'Riprendi' : 'Pausa'}
            >
              {phase === 'PAUSED' ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="flex items-center justify-center w-9 h-9 rounded-md border-2 border-[#2440ff] bg-[#0b0b28] text-[#ffdf00] hover:bg-[#19194a] cursor-pointer"
            aria-label={muted ? 'Attiva audio Pac-Man' : 'Disattiva audio Pac-Man'}
            title={muted ? 'Attiva musica ed effetti' : 'Disattiva musica ed effetti'}
          >
            {muted || !soundEnabled ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </div>

      {/* Canvas stage with centered PLAY / 3-2-1 countdown / GAME OVER overlays */}
      <div className="relative mx-auto w-full max-w-[420px] select-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-auto block rounded-md border-2 border-[#2440ff] touch-none"
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartRef.current.x;
            const dy = t.clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
            if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 'right' : 'left');
            else setDir(dy > 0 ? 'down' : 'up');
          }}
        />

        {/* IDLE — does NOT auto-start, big PLAY button right in the center! */}
        {phase === 'IDLE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#04040e]/72 rounded-md p-4 text-center">
            <div className="arcade-font text-[#ffdf00] text-lg sm:text-xl tracking-wider drop-shadow-[0_3px_0_#9b5d00]">
              PAC-MAN
            </div>
            <button
              type="button"
              onClick={startNewGame}
              className="arcade-font text-sm px-8 py-4 rounded-lg bg-[#ffdf00] text-[#050510] border-4 border-white shadow-[0_5px_0_#b58500] hover:scale-105 active:translate-y-1 active:shadow-[0_1px_0_#b58500] transition-transform cursor-pointer"
            >
              ▶ PLAY
            </button>
            <div className="arcade-font text-[8px] text-[#ffb8ae] arcade-blink">
              PRESS PLAY TO START
            </div>
          </div>
        )}

        {/* 1980s COUNTDOWN: READY! -> 3 -> 2 -> 1 -> GO! */}
        {phase === 'COUNTDOWN' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04040e]/55 rounded-md pointer-events-none">
            <div
              key={countdownLabel}
              className={`arcade-font countdown-pop drop-shadow-[0_4px_0_#000] ${
                countdownLabel === 'READY!'
                  ? 'text-lg sm:text-2xl text-[#ffdf00]'
                  : countdownLabel === 'GO!'
                    ? 'text-2xl sm:text-4xl text-[#00ffff]'
                    : 'text-4xl sm:text-6xl text-[#ffdf00]'
              }`}
            >
              {countdownLabel}
            </div>
          </div>
        )}

        {/* PAUSED */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#04040e]/78 rounded-md">
            <div className="arcade-font text-lg text-[#00ffff]">PAUSA</div>
            <button
              type="button"
              onClick={togglePause}
              className="arcade-font text-xs px-6 py-3 rounded-lg bg-[#ffdf00] text-[#050510] border-2 border-white shadow-[0_4px_0_#b58500] cursor-pointer"
            >
              ▶ RIPRENDI
            </button>
          </div>
        )}

        {/* LEVEL CLEAR */}
        {phase === 'LEVEL_CLEAR' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#04040e]/65 rounded-md">
            <div className="arcade-font text-base sm:text-xl text-[#00ffff] arcade-blink">
              LEVEL {level} CLEAR!
            </div>
            <div className="arcade-font text-[10px] text-[#ffdf00]">NEXT STAGE...</div>
          </div>
        )}

        {/* GAME OVER */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#04040e]/82 rounded-md p-4 text-center">
            <div className="arcade-font text-lg sm:text-xl text-[#ff3b3b]">GAME OVER</div>
            <div className="arcade-font text-[11px] text-white tabular-nums">
              SCORE {score}
            </div>
            <button
              type="button"
              onClick={startNewGame}
              className="arcade-font text-xs px-6 py-3.5 rounded-lg bg-[#ffdf00] text-[#050510] border-4 border-white shadow-[0_4px_0_#b58500] hover:scale-105 transition-transform cursor-pointer"
            >
              ▶ PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Tactile D-Pad */}
      <div className="grid grid-cols-3 gap-2 justify-center mx-auto mt-3 w-[196px]">
        <div />
        <button
          type="button"
          className="retro-btn small-btn flex items-center justify-center h-11"
          onClick={() => setDir('up')}
          aria-label="Su"
        >
          ▲
        </button>
        <div />
        <button
          type="button"
          className="retro-btn small-btn flex items-center justify-center h-11"
          onClick={() => setDir('left')}
          aria-label="Sinistra"
        >
          ◀
        </button>
        <button
          type="button"
          className="retro-btn small-btn flex items-center justify-center h-11"
          onClick={() => setDir('down')}
          aria-label="Giù"
        >
          ▼
        </button>
        <button
          type="button"
          className="retro-btn small-btn flex items-center justify-center h-11"
          onClick={() => setDir('right')}
          aria-label="Destra"
        >
          ▶
        </button>
      </div>

      <p className="text-[11px] text-center text-[#b7c0ff] mt-2 mb-0">
        Frecce, WASD, pulsanti o swipe sul labirinto · P per pausa
      </p>
    </div>
  );
}
