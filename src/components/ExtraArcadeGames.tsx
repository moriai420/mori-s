import { useEffect, useRef, useState } from 'react';
import { lsGet, lsSet } from '../lib/storage';

// ── Lightweight Web Audio retro SFX helper ──────────────────────────────────
function playTone(
  enabled: boolean,
  freq: number,
  dur = 0.08,
  type: OscillatorType = 'square',
  endFreq?: number,
  vol = 0.06,
) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), ctx.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.01);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // ignore audio block
  }
}

function getThemeColors() {
  const cs = getComputedStyle(document.documentElement);
  const primary = cs.getPropertyValue('--pink').trim() || '#a98bec';
  const secondary = cs.getPropertyValue('--green').trim() || '#22b3a0';
  const ink = cs.getPropertyValue('--ink').trim() || '#2a2147';
  const border = cs.getPropertyValue('--border-dark').trim() || '#3b2f63';
  const panel = cs.getPropertyValue('--panel-bg').trim() || '#eceee9';
  const soft = cs.getPropertyValue('--pink-soft').trim() || '#d9c8fb';
  return { primary, secondary, ink, border, panel, soft };
}

function shadeHex(hex: string, factor: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// ═══════════════════════════════════════════════════════════════════════════
//  ORIGINAL EXTRA GAMES: GALAGA, PEGGLE, BLOCK BLASTER
// ═══════════════════════════════════════════════════════════════════════════
type ExtraGameId = 'menu' | 'galaga' | 'peggle' | 'block-blaster';

function GalagaGame({ soundEnabled }: { soundEnabled: boolean }) {
  const HI_KEY = 'extra_galaga_hi_mori';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState(() => ({
    score: 0,
    wave: 1,
    lives: 3,
    hi: lsGet<number>(HI_KEY, 0),
  }));

  const stateRef = useRef({
    running: false,
    over: false,
    score: 0,
    wave: 1,
    lives: 3,
    hi: lsGet<number>(HI_KEY, 0),
    t: 0,
    diveT: 2,
    cool: 0,
    invul: 0,
    keys: {} as Record<string, boolean>,
    touchX: null as number | null,
    fireHold: false,
    player: { x: 160, y: 440 },
    bullets: [] as { x: number; y: number; dead?: boolean }[],
    ebullets: [] as { x: number; y: number; vx: number; vy: number }[],
    enemies: [] as {
      type: 'bee' | 'moth' | 'boss';
      fx: number;
      fy: number;
      x: number;
      y: number;
      sx: number;
      sy: number;
      u: number;
      st: 'enter' | 'form' | 'dive';
      hp: number;
      dir: number;
      dt?: number;
      shot?: boolean;
      dead?: boolean;
    }[],
    parts: [] as { x: number; y: number; vx: number; vy: number; l: number; col: string }[],
    stars: Array.from({ length: 50 }, () => ({
      x: Math.random() * 320,
      y: Math.random() * 480,
      s: 20 + Math.random() * 60,
    })),
  });

  const makeSprite = (rows: string[], cols: Record<string, string>, px = 2) => {
    const c = document.createElement('canvas');
    c.width = rows[0].length * px;
    c.height = rows.length * px;
    const x = c.getContext('2d');
    if (x) {
      rows.forEach((r, y) =>
        [...r].forEach((ch, i) => {
          if (cols[ch]) {
            x.fillStyle = cols[ch];
            x.fillRect(i * px, y * px, px, px);
          }
        }),
      );
    }
    return c;
  };

  const spawnWave = (wave: number) => {
    const s = stateRef.current;
    s.enemies = [];
    let k = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 8; c++) {
        const type = r === 0 ? 'boss' : r < 3 ? 'moth' : 'bee';
        const fx = 36 + c * 35;
        const fy = 60 + r * 28;
        s.enemies.push({
          type,
          fx,
          fy,
          x: c % 2 ? -20 : 340,
          y: -20,
          sx: c % 2 ? -20 : 340,
          sy: -20,
          u: -k * 0.04 - 0.1,
          st: 'enter',
          hp: type === 'boss' ? 2 : 1,
          dir: c % 2 ? 1 : -1,
        });
        k++;
      }
    }
    s.t = 0;
    s.diveT = Math.max(0.8, 2 - wave * 0.08);
  };

  const startNewGame = () => {
    const s = stateRef.current;
    s.score = 0;
    s.wave = 1;
    s.lives = 3;
    s.running = true;
    s.over = false;
    s.player = { x: 160, y: 440 };
    s.bullets = [];
    s.ebullets = [];
    s.parts = [];
    s.invul = 0;
    spawnWave(1);
    setHud({ score: 0, wave: 1, lives: 3, hi: s.hi });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const W = 320;
    const H = 480;
    const SIZE = { bee: [20, 16], moth: [20, 12], boss: [20, 12] };
    const T = getThemeColors();
    const SP = {
      ship: makeSprite(
        ['....w....', '...www...', '...wpw...', '..wwpww..', '.wwwwwww.', 'wwwpwpwww', 'ww.www.ww', 'p..p.p..p'],
        { w: '#fff', p: T.primary },
      ),
      bee: makeSprite(
        ['..y....y..', '...y..y...', '..yyyyyy..', '.yybyybyy.', 'yyyyyyyyyy', 'y.yyyyyy.y', 'y.y....y.y', '...yy.yy..'],
        { y: T.soft, b: T.ink },
      ),
      moth: makeSprite(
        ['r..rrrr..r', 'rr.rwwr.rr', '.rrrwwrrr.', 'rrrrrrrrrr', '.r.rrrr.r.', 'r..r..r..r'],
        { r: T.primary, w: '#fff' },
      ),
      boss: makeSprite(
        ['..g....g..', 'g.gggggg.g', 'ggg.gg.ggg', 'gggggggggg', '.gg.gg.gg.', 'g..g..g..g'],
        { g: '#ffffff' },
      ),
    };

    const boom = (x: number, y: number, col: string) => {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 90;
        stateRef.current.parts.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, l: 0.5, col });
      }
    };

    let raf = 0;
    let last = 0;
    const tick = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000 || 0);
      last = ts;
      const s = stateRef.current;

      s.stars.forEach((st) => {
        st.y += st.s * dt;
        if (st.y > H) {
          st.y = 0;
          st.x = Math.random() * W;
        }
      });

      if (s.running && !s.over) {
        s.t += dt;
        s.cool -= dt;
        s.invul -= dt;
        const sp = 175;
        if (s.keys.ArrowLeft || s.keys.a) s.player.x -= sp * dt;
        if (s.keys.ArrowRight || s.keys.d) s.player.x += sp * dt;
        if (s.touchX !== null) {
          s.player.x += Math.max(-sp * 1.8 * dt, Math.min(sp * 1.8 * dt, s.touchX - s.player.x));
        }
        s.player.x = Math.max(14, Math.min(W - 14, s.player.x));

        if ((s.keys[' '] || s.fireHold || s.touchX !== null) && s.cool <= 0 && s.bullets.length < 3) {
          s.bullets.push({ x: s.player.x, y: s.player.y - 12 });
          s.cool = 0.22;
          playTone(soundEnabled, 880, 0.05, 'square', 380, 0.035);
        }

        s.bullets.forEach((b) => (b.y -= 390 * dt));
        s.bullets = s.bullets.filter((b) => b.y > -10);
        s.ebullets.forEach((b) => {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        });
        s.ebullets = s.ebullets.filter((b) => b.y < H + 10);

        const sway = Math.sin(s.t * 0.9) * 18;
        const spd = 1 + (s.wave - 1) * 0.12;
        s.diveT -= dt;
        if (s.diveT <= 0) {
          const ready = s.enemies.filter((e) => e.st === 'form');
          if (ready.length) {
            const e = ready[(Math.random() * ready.length) | 0];
            e.st = 'dive';
            e.dt = 0;
            e.sx = e.x;
            e.shot = false;
            e.dir = Math.random() < 0.5 ? -1 : 1;
          }
          s.diveT = Math.max(0.5, 1.8 - s.wave * 0.12) * (0.6 + Math.random() * 0.8);
        }

        s.enemies.forEach((e) => {
          if (e.st === 'enter') {
            e.u += dt * 0.58;
            if (e.u < 0) return;
            const u = Math.min(1, e.u);
            const ex = e.fx + sway;
            e.x = e.sx + (ex - e.sx) * u + Math.sin(u * Math.PI) * 50 * e.dir;
            e.y = e.sy + (e.fy - e.sy) * u;
            if (u >= 1) e.st = 'form';
          } else if (e.st === 'form') {
            e.x = e.fx + sway;
            e.y = e.fy;
          } else {
            e.dt = (e.dt || 0) + dt * spd;
            e.y += (112 + s.wave * 8) * dt * spd;
            e.x = e.sx + Math.sin(e.dt * 3.2) * 60 * e.dir + (s.player.x - e.sx) * Math.min(0.6, e.dt * 0.25);
            if (!e.shot && e.y > 150) {
              e.shot = true;
              const a = Math.atan2(s.player.y - e.y, s.player.x - e.x);
              s.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125 });
            }
            if (e.y > H + 20) {
              e.st = 'enter';
              e.u = 0;
              e.sx = e.fx;
              e.sy = -20;
              e.x = e.fx;
              e.y = -20;
            }
          }
        });

        let hudChanged = false;
        s.bullets.forEach((b) =>
          s.enemies.forEach((e) => {
            if (b.dead || e.dead) return;
            const [ew, eh] = SIZE[e.type];
            if (Math.abs(b.x - e.x) < ew / 2 + 2 && Math.abs(b.y - e.y) < eh / 2 + 4) {
              b.dead = true;
              e.hp--;
              if (e.hp <= 0) {
                e.dead = true;
                s.score += (e.st === 'dive' ? 160 : 60) + (e.type === 'boss' ? 100 : 0);
                hudChanged = true;
                playTone(soundEnabled, e.type === 'boss' ? 240 : 320, 0.1, 'sawtooth', 100, 0.05);
                boom(e.x, e.y, e.type === 'bee' ? T.soft : e.type === 'moth' ? T.primary : '#fff');
              } else {
                e.type = 'moth';
                playTone(soundEnabled, 460, 0.06, 'square', 320, 0.04);
              }
            }
          }),
        );
        s.bullets = s.bullets.filter((b) => !b.dead);
        s.enemies = s.enemies.filter((e) => !e.dead);

        if (s.invul <= 0) {
          const hit =
            s.ebullets.some((b) => Math.abs(b.x - s.player.x) < 9 && Math.abs(b.y - s.player.y) < 9) ||
            s.enemies.some((e) => e.st !== 'enter' && Math.abs(e.x - s.player.x) < 14 && Math.abs(e.y - s.player.y) < 12);
          if (hit) {
            s.lives--;
            hudChanged = true;
            playTone(soundEnabled, 180, 0.25, 'sawtooth', 60, 0.08);
            boom(s.player.x, s.player.y, '#fff');
            s.ebullets = [];
            s.invul = 2;
            s.player.x = W / 2;
            if (s.lives <= 0) {
              s.over = true;
              if (s.score > s.hi) {
                s.hi = s.score;
                lsSet(HI_KEY, s.hi);
              }
            }
          }
        }

        if (!s.enemies.length) {
          s.wave++;
          hudChanged = true;
          spawnWave(s.wave);
        }

        if (hudChanged) {
          setHud({ score: s.score, wave: s.wave, lives: s.lives, hi: Math.max(s.hi, s.score) });
        }
      }

      s.parts.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.l -= dt;
      });
      s.parts = s.parts.filter((p) => p.l > 0);

      // Draw
      g.fillStyle = T.secondary;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff';
      s.stars.forEach((st) => g.fillRect(st.x, st.y, st.s > 55 ? 2 : 1, st.s > 55 ? 2 : 1));
      s.enemies.forEach((e) => {
        if (e.u < 0) return;
        g.drawImage(SP[e.type], e.x - 10, e.y - SIZE[e.type][1] / 2);
      });
      g.fillStyle = '#fff';
      s.bullets.forEach((b) => g.fillRect(b.x - 1.5, b.y - 5, 3, 10));
      g.fillStyle = T.primary;
      s.ebullets.forEach((b) => g.fillRect(b.x - 2.5, b.y - 2.5, 5, 5));
      if (s.running && !s.over && (s.invul <= 0 || Math.floor(s.invul * 10) % 2)) {
        g.drawImage(SP.ship, s.player.x - 9, s.player.y - 8);
      }
      s.parts.forEach((p) => {
        g.globalAlpha = Math.max(0, p.l * 2);
        g.fillStyle = p.col;
        g.fillRect(p.x, p.y, 3, 3);
      });
      g.globalAlpha = 1;

      if (!s.running || s.over) {
        g.fillStyle = 'rgba(20, 14, 36, 0.62)';
        g.fillRect(0, 175, W, 120);
        g.textAlign = 'center';
        g.fillStyle = '#fff7c2';
        g.font = "bold 20px 'Space Mono', monospace";
        g.fillText(s.over ? 'GAME OVER' : 'GALAGA', W / 2, 218);
        g.fillStyle = '#fff';
        g.font = "bold 11px 'Space Mono', monospace";
        g.fillText(s.over ? `punti ${s.score} · tocca per riprovare` : 'tocca PLAY per iniziare', W / 2, 248);
        g.fillText('trascina o usa ◀ FIRE ▶', W / 2, 270);
      }

      raf = window.requestAnimationFrame(tick);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys[e.key] = true;
      if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys[e.key] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [soundEnabled]);

  const toCanvasX = (clientX: number) => {
    const r = canvasRef.current?.getBoundingClientRect();
    if (!r) return 160;
    return ((clientX - r.left) * 320) / r.width;
  };

  return (
    <div className="space-y-2.5">
      <div className="lcd-box flex items-center justify-between px-3 py-2 text-[11px] font-bold">
        <span>SCORE {hud.score}</span>
        <span>WAVE {hud.wave}</span>
        <span>HI {hud.hi}</span>
        <span>{'♥'.repeat(Math.max(0, hud.lives))}</span>
      </div>
      <div className="relative mx-auto w-full max-w-[360px]">
        <canvas
          ref={canvasRef}
          width={320}
          height={480}
          className="block w-full rounded-lg border-[3px] border-[var(--border-dark)] shadow-[3px_3px_0_var(--border-dark)] touch-none"
          style={{ aspectRatio: '320/480', imageRendering: 'pixelated' }}
          onPointerDown={(e) => {
            if (!stateRef.current.running || stateRef.current.over) {
              startNewGame();
              return;
            }
            stateRef.current.touchX = toCanvasX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (stateRef.current.touchX !== null) {
              stateRef.current.touchX = toCanvasX(e.clientX);
            }
          }}
          onPointerUp={() => {
            stateRef.current.touchX = null;
          }}
        />
        {(!stateRef.current.running || stateRef.current.over) && (
          <button
            type="button"
            onClick={startNewGame}
            className="retro-btn pink-accent absolute top-[62%] left-1/2 -translate-x-1/2 px-6"
          >
            {hud.lives <= 0 ? 'RIPROVA' : 'PLAY'}
          </button>
        )}
      </div>
      <div className="mx-auto grid w-full max-w-[360px] grid-cols-[1fr_1.4fr_1fr] gap-2">
        <button
          type="button"
          className="retro-btn"
          onPointerDown={() => (stateRef.current.keys.ArrowLeft = true)}
          onPointerUp={() => (stateRef.current.keys.ArrowLeft = false)}
          onPointerLeave={() => (stateRef.current.keys.ArrowLeft = false)}
        >
          ◀
        </button>
        <button
          type="button"
          className="retro-btn pink-accent"
          onPointerDown={() => {
            if (!stateRef.current.running || stateRef.current.over) startNewGame();
            stateRef.current.fireHold = true;
          }}
          onPointerUp={() => (stateRef.current.fireHold = false)}
          onPointerLeave={() => (stateRef.current.fireHold = false)}
        >
          FIRE
        </button>
        <button
          type="button"
          className="retro-btn"
          onPointerDown={() => (stateRef.current.keys.ArrowRight = true)}
          onPointerUp={() => (stateRef.current.keys.ArrowRight = false)}
          onPointerLeave={() => (stateRef.current.keys.ArrowRight = false)}
        >
          ▶
        </button>
      </div>
    </div>
  );
}

function PeggleGame({ soundEnabled }: { soundEnabled: boolean }) {
  const HI_KEY = 'extra_peggle_hi_mori';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState(() => ({
    score: 0,
    level: 1,
    balls: 10,
    hi: lsGet<number>(HI_KEY, 0),
    playing: false,
  }));

  const stateRef = useRef({
    pegs: [] as { x: number; y: number; o: boolean; hit: boolean; gone: boolean }[],
    ball: null as null | { x: number; y: number; vx: number; vy: number; still: number },
    aim: Math.PI / 2,
    aiming: false,
    balls: 10,
    score: 0,
    level: 1,
    hi: lsGet<number>(HI_KEY, 0),
    mode: 'title' as 'title' | 'play' | 'over',
    lit: 0,
    shotPts: 0,
    bucket: { x: 180, dir: 1 },
    msg: '',
    msgT: 0,
    parts: [] as { x: number; y: number; vx: number; vy: number; l: number; col: string }[],
  });

  const W = 360;
  const H = 540;
  const PR = 9;
  const BR = 7;
  const GRAV = 620;
  const CX = W / 2;
  const CY = 26;

  const LAYOUTS = [
    () => {
      const a: [number, number][] = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) a.push([30 + c * 37 + (r % 2) * 18, 120 + r * 38]);
      return a;
    },
    () => {
      const a: [number, number][] = [];
      for (let k = 0; k < 4; k++) {
        const R = 60 + k * 36;
        const n = 8 + k * 5;
        for (let i = 0; i < n; i++) a.push([180 + Math.cos((i / n) * 6.283) * R, 300 + Math.sin((i / n) * 6.283) * R * 0.9]);
      }
      return a;
    },
    () => {
      const a: [number, number][] = [];
      for (let r = 0; r < 9; r++)
        for (let c = 0; c < 8; c++)
          a.push([40 + c * 40 + (r % 2) * 20, 120 + r * 36 + Math.sin(c * 0.9 + r * 0.3) * 10]);
      return a;
    },
    () => {
      const a: [number, number][] = [];
      for (let r = 0; r < 8; r++) {
        const n = 3 + r;
        for (let c = 0; c < n; c++) a.push([180 + (c - (n - 1) / 2) * 38, 120 + r * 40]);
      }
      return a;
    },
  ];

  const buildLevel = (lvl: number) => {
    const s = stateRef.current;
    s.pegs = LAYOUTS[(lvl - 1) % LAYOUTS.length]()
      .filter(([x, y]) => x > 16 && x < W - 16 && y < 420)
      .map(([x, y]) => ({ x, y, o: false, hit: false, gone: false }));
    const want = Math.min(24, Math.floor(s.pegs.length * 0.28));
    let n = 0;
    while (n < want && s.pegs.length) {
      const p = s.pegs[(Math.random() * s.pegs.length) | 0];
      if (!p.o) {
        p.o = true;
        n++;
      }
    }
    s.lit = 0;
    s.ball = null;
    s.balls = 10;
  };

  const syncHud = () => {
    const s = stateRef.current;
    setHud({ score: s.score, level: s.level, balls: s.balls, hi: Math.max(s.hi, s.score), playing: s.mode === 'play' });
  };

  const startNewGame = () => {
    const s = stateRef.current;
    s.score = 0;
    s.level = 1;
    s.mode = 'play';
    buildLevel(1);
    syncHud();
  };

  const shoot = () => {
    const s = stateRef.current;
    if (s.ball || s.mode !== 'play' || s.balls <= 0) return;
    s.balls--;
    s.shotPts = 0;
    s.lit = 0;
    s.ball = { x: CX, y: CY + 12, vx: Math.cos(s.aim) * 380, vy: Math.sin(s.aim) * 380, still: 0 };
    playTone(soundEnabled, 480, 0.08, 'triangle', 760, 0.05);
    syncHud();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const T = getThemeColors();
    if (!stateRef.current.pegs.length) buildLevel(1);

    const say = (text: string) => {
      stateRef.current.msg = text;
      stateRef.current.msgT = 1.4;
    };
    const pop = (x: number, y: number, col: string) => {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        stateRef.current.parts.push({ x, y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, l: 0.4, col });
      }
    };
    const endShot = () => {
      const s = stateRef.current;
      s.pegs.forEach((p) => {
        if (p.hit && !p.gone) {
          p.gone = true;
          pop(p.x, p.y, p.o ? T.soft : '#fff');
        }
      });
      if (s.shotPts && s.msgT <= 0) say(`+${s.shotPts}`);
      if (!s.pegs.some((p) => p.o && !p.gone)) {
        s.score += s.balls * 500;
        say('LIVELLO COMPLETO!');
        playTone(soundEnabled, 523, 0.14, 'triangle', 784, 0.08);
        s.level++;
        buildLevel(s.level);
        syncHud();
        return;
      }
      if (s.balls <= 0) {
        s.mode = 'over';
        if (s.score > s.hi) {
          s.hi = s.score;
          lsSet(HI_KEY, s.hi);
        }
      }
      syncHud();
    };

    let raf = 0;
    let last = 0;
    const tick = (ts: number) => {
      const dt = Math.min(0.033, (ts - last) / 1000 || 0);
      last = ts;
      const s = stateRef.current;

      s.bucket.x += s.bucket.dir * 72 * dt;
      if (s.bucket.x > W - 40) s.bucket.dir = -1;
      if (s.bucket.x < 40) s.bucket.dir = 1;
      s.parts.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.l -= dt;
      });
      s.parts = s.parts.filter((p) => p.l > 0);
      if (s.msgT > 0) s.msgT -= dt;

      if (s.ball) {
        const sub = 4;
        const h = dt / sub;
        for (let i = 0; i < sub; i++) {
          s.ball.vy += GRAV * h;
          s.ball.x += s.ball.vx * h;
          s.ball.y += s.ball.vy * h;
          if (s.ball.x < BR) {
            s.ball.x = BR;
            s.ball.vx = Math.abs(s.ball.vx) * 0.85;
          }
          if (s.ball.x > W - BR) {
            s.ball.x = W - BR;
            s.ball.vx = -Math.abs(s.ball.vx) * 0.85;
          }
          if (s.ball.y < BR) {
            s.ball.y = BR;
            s.ball.vy = Math.abs(s.ball.vy) * 0.85;
          }
          for (const p of s.pegs) {
            if (p.gone) continue;
            const dx = s.ball.x - p.x;
            const dy = s.ball.y - p.y;
            const d = Math.hypot(dx, dy);
            const md = PR + BR;
            if (d < md && d > 0) {
              const nx = dx / d;
              const ny = dy / d;
              const vn = s.ball.vx * nx + s.ball.vy * ny;
              if (vn < 0) {
                s.ball.vx -= 1.75 * vn * nx;
                s.ball.vy -= 1.75 * vn * ny;
              }
              s.ball.x = p.x + nx * md;
              s.ball.y = p.y + ny * md;
              if (!p.hit) {
                p.hit = true;
                s.lit++;
                const mult = 1 + Math.floor(s.lit / 6);
                const pts = (p.o ? 100 : 10) * mult;
                s.score += pts;
                s.shotPts += pts;
                playTone(soundEnabled, (p.o ? 440 : 320) + s.lit * 26, 0.06, 'sine', undefined, 0.045);
              }
            }
          }
        }
        if (Math.hypot(s.ball.vx, s.ball.vy) < 25) {
          s.ball.still += dt;
          if (s.ball.still > 1.0) {
            s.pegs.forEach((p) => {
              if (p.hit && !p.gone && s.ball && Math.hypot(s.ball.x - p.x, s.ball.y - p.y) < 22) {
                p.gone = true;
                pop(p.x, p.y, '#fff');
              }
            });
            s.ball.vx += (Math.random() - 0.5) * 120;
            s.ball.vy -= 60;
            s.ball.still = 0;
          }
        } else {
          s.ball.still = 0;
        }
        if (s.ball.y > H - 30 && s.ball.y < H - 10 && Math.abs(s.ball.x - s.bucket.x) < 34 && s.ball.vy > 0) {
          s.balls++;
          say('PALLA EXTRA!');
          playTone(soundEnabled, 660, 0.14, 'triangle', 990, 0.07);
          s.ball = null;
          endShot();
        } else if (s.ball.y > H + 20) {
          s.ball = null;
          endShot();
        }
      }

      // Draw
      g.fillStyle = T.secondary;
      g.fillRect(0, 0, W, H);
      g.fillStyle = `${T.primary}1a`;
      for (let y = 0; y < H; y += 24) g.fillRect(0, y, W, 1);

      s.pegs.forEach((p) => {
        if (p.gone) return;
        g.beginPath();
        g.arc(p.x, p.y, PR, 0, 6.283);
        g.fillStyle = p.hit ? (p.o ? '#fff7c2' : '#fff') : p.o ? '#fb923c' : '#cbd5e1';
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = T.ink;
        g.stroke();
      });

      g.save();
      g.translate(CX, CY);
      g.rotate(s.aim - Math.PI / 2);
      g.fillStyle = T.primary;
      g.fillRect(-6, 0, 12, 30);
      g.strokeStyle = T.ink;
      g.lineWidth = 2;
      g.strokeRect(-6, 0, 12, 30);
      g.restore();

      g.beginPath();
      g.arc(CX, CY, 14, 0, 6.283);
      g.fillStyle = '#e2e5df';
      g.fill();
      g.strokeStyle = T.ink;
      g.stroke();

      if (!s.ball && s.mode === 'play') {
        let x = CX;
        let y = CY + 12;
        let vx = Math.cos(s.aim) * 380;
        let vy = Math.sin(s.aim) * 380;
        g.fillStyle = 'rgba(255,255,255,0.72)';
        for (let i = 0; i < 38; i++) {
          vy += GRAV * 0.016;
          x += vx * 0.016;
          y += vy * 0.016;
          if (x < 0 || x > W) vx = -vx;
          if (i % 3 === 0) g.fillRect(x - 1.5, y - 1.5, 3, 3);
          if (s.pegs.some((p) => !p.gone && Math.hypot(x - p.x, y - p.y) < PR + BR)) break;
        }
      }
      if (s.ball) {
        g.beginPath();
        g.arc(s.ball.x, s.ball.y, BR, 0, 6.283);
        g.fillStyle = '#fff';
        g.fill();
        g.strokeStyle = T.ink;
        g.lineWidth = 2;
        g.stroke();
      }
      g.fillStyle = T.primary;
      g.fillRect(s.bucket.x - 34, H - 22, 68, 12);
      g.fillStyle = '#fff';
      g.fillRect(s.bucket.x - 28, H - 22, 56, 3);

      s.parts.forEach((p) => {
        g.globalAlpha = Math.max(0, p.l * 2.5);
        g.fillStyle = p.col;
        g.fillRect(p.x, p.y, 3, 3);
      });
      g.globalAlpha = 1;

      g.textAlign = 'center';
      if (s.msgT > 0) {
        g.font = "bold 16px 'Space Mono', monospace";
        g.fillStyle = '#fff7c2';
        g.fillText(s.msg, CX, 260);
      }
      if (s.mode === 'play') {
        const left = s.pegs.filter((p) => p.o && !p.gone).length;
        g.font = "bold 11px 'Space Mono', monospace";
        g.fillStyle = '#fff7c2';
        g.textAlign = 'left';
        g.fillText(`arancioni: ${left}`, 8, 62);
      } else {
        g.fillStyle = 'rgba(20, 14, 36, 0.62)';
        g.fillRect(0, 190, W, 130);
        g.fillStyle = '#fff7c2';
        g.font = "bold 24px 'Space Mono', monospace";
        g.fillText(s.mode === 'over' ? 'GAME OVER' : 'PEGGLE', CX, 232);
        g.fillStyle = '#fff';
        g.font = "bold 11px 'Space Mono', monospace";
        g.fillText(
          s.mode === 'over' ? `punti ${s.score} · tocca per ripartire` : 'trascina per mirare, rilascia per sparare',
          CX,
          262,
        );
        g.fillText('elimina tutti i pioli arancioni!', CX, 282);
      }

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [soundEnabled]);

  const setAim = (clientX: number, clientY: number) => {
    const r = canvasRef.current?.getBoundingClientRect();
    if (!r) return;
    const x = ((clientX - r.left) * W) / r.width;
    const y = ((clientY - r.top) * H) / r.height;
    stateRef.current.aim = Math.max(0.15, Math.min(Math.PI - 0.15, Math.atan2(y - CY, x - CX)));
  };

  return (
    <div className="space-y-2.5">
      <div className="lcd-box flex items-center justify-between px-3 py-2 text-[11px] font-bold">
        <span>PUNTI {hud.score}</span>
        <span>LIV {hud.level}</span>
        <span>PALLE {hud.balls}</span>
        <span>BEST {hud.hi}</span>
      </div>
      <div className="relative mx-auto w-full max-w-[360px]">
        <canvas
          ref={canvasRef}
          width={360}
          height={540}
          className="block w-full rounded-lg border-[3px] border-[var(--border-dark)] shadow-[3px_3px_0_var(--border-dark)] touch-none"
          style={{ aspectRatio: '360/540' }}
          onPointerDown={(e) => {
            if (stateRef.current.mode !== 'play') {
              startNewGame();
              return;
            }
            stateRef.current.aiming = true;
            setAim(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (stateRef.current.aiming || e.pointerType === 'mouse') setAim(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            if (stateRef.current.aiming) {
              stateRef.current.aiming = false;
              shoot();
            }
          }}
        />
        {!hud.playing && (
          <button
            type="button"
            onClick={startNewGame}
            className="retro-btn pink-accent absolute top-[57%] left-1/2 -translate-x-1/2 px-6"
          >
            {hud.balls <= 0 ? 'RIPROVA' : 'PLAY'}
          </button>
        )}
      </div>
    </div>
  );
}

function BlockBlasterGame({ soundEnabled }: { soundEnabled: boolean }) {
  const HI_KEY = 'extra_blockblaster_hi_mori';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState(() => ({
    score: 0,
    combo: 0,
    hi: lsGet<number>(HI_KEY, 0),
    playing: false,
  }));

  const N = 8;
  const CS = 40;
  const GX = 20;
  const GY = 60;
  const W = 360;
  const H = 560;
  const SHAPES = [
    [[1]],
    [[1, 1]],
    [[1, 1, 1]],
    [[1, 1, 1, 1]],
    [[1, 1, 1, 1, 1]],
    [[1], [1]],
    [[1], [1], [1]],
    [[1], [1], [1], [1]],
    [
      [1, 1],
      [1, 1],
    ],
    [
      [1, 1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    [
      [1, 0],
      [1, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [0, 1],
      [1, 1],
    ],
    [
      [1, 1, 1],
      [1, 0, 0],
      [1, 0, 0],
    ],
    [
      [1, 1, 1],
      [0, 0, 1],
      [0, 0, 1],
    ],
    [
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [1, 1],
      [1, 0],
    ],
    [
      [1, 1],
      [0, 1],
    ],
  ];

  const makePiece = () => {
    const T = getThemeColors();
    const cols = [T.primary, T.soft, '#facc15', T.secondary, '#f472b6', '#60a5fa'];
    return {
      s: SHAPES[(Math.random() * SHAPES.length) | 0],
      c: cols[(Math.random() * cols.length) | 0],
      used: false,
    };
  };

  const stateRef = useRef({
    grid: Array.from({ length: N }, () => Array<string | 0>(N).fill(0)),
    tray: [] as { s: number[][]; c: string; used: boolean }[],
    score: 0,
    combo: 0,
    streak: 0,
    hi: lsGet<number>(HI_KEY, 0),
    mode: 'title' as 'title' | 'play' | 'over',
    drag: null as null | { i: number; x: number; y: number },
    flash: [] as { x: number; y: number; t: number }[],
    parts: [] as { x: number; y: number; vx: number; vy: number; l: number; c: string }[],
    msg: '',
    msgT: 0,
  });

  const canPlace = (s: number[][], gx: number, gy: number) => {
    const grid = stateRef.current.grid;
    for (let y = 0; y < s.length; y++) {
      for (let x = 0; x < s[0].length; x++) {
        if (s[y][x]) {
          const X = gx + x;
          const Y = gy + y;
          if (X < 0 || Y < 0 || X >= N || Y >= N || grid[Y][X]) return false;
        }
      }
    }
    return true;
  };

  const fitsAnywhere = (s: number[][]) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (canPlace(s, x, y)) return true;
    return false;
  };

  const refill = () => {
    const st = stateRef.current;
    for (let tries = 0; tries < 30; tries++) {
      st.tray = [makePiece(), makePiece(), makePiece()];
      if (st.tray.some((p) => fitsAnywhere(p.s))) return;
    }
  };

  const syncHud = () => {
    const st = stateRef.current;
    setHud({ score: st.score, combo: st.combo, hi: Math.max(st.hi, st.score), playing: st.mode === 'play' });
  };

  const startNewGame = () => {
    const st = stateRef.current;
    st.grid = Array.from({ length: N }, () => Array<string | 0>(N).fill(0));
    st.score = 0;
    st.combo = 0;
    st.streak = 0;
    st.mode = 'play';
    st.drag = null;
    refill();
    syncHud();
  };

  const slot = (i: number) => ({ x: 20 + i * 110, y: 410, w: 100, h: 120 });

  const snapPos = () => {
    const d = stateRef.current.drag!;
    const p = stateRef.current.tray[d.i];
    const w = p.s[0].length * CS;
    const h = p.s.length * CS;
    const ox = d.x - w / 2;
    const oy = d.y - 70 - h / 2;
    return { ox, oy, gx: Math.round((ox - GX) / CS), gy: Math.round((oy - GY) / CS) };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    if (!stateRef.current.tray.length) stateRef.current.tray = [makePiece(), makePiece(), makePiece()];

    const cell = (x: number, y: number, c: string, size = CS, a = 1) => {
      g.globalAlpha = a;
      g.fillStyle = c;
      g.fillRect(x + 1, y + 1, size - 2, size - 2);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(x + 1, y + 1, size - 2, 4);
      g.fillRect(x + 1, y + 1, 4, size - 2);
      g.strokeStyle = '#2a2147';
      g.lineWidth = 1.5;
      g.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
      g.globalAlpha = 1;
    };

    const drawPiece = (p: { s: number[][]; c: string }, ox: number, oy: number, size: number, a = 1) => {
      p.s.forEach((r, y) => r.forEach((v, x) => v && cell(ox + x * size, oy + y * size, p.c, size, a)));
    };

    let raf = 0;
    let last = 0;
    const tick = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000 || 0);
      last = ts;
      const st = stateRef.current;
      const T = getThemeColors();

      st.flash.forEach((f) => (f.t -= dt));
      st.flash = st.flash.filter((f) => f.t > 0);
      st.parts.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.l -= dt;
      });
      st.parts = st.parts.filter((p) => p.l > 0);
      if (st.msgT > 0) st.msgT -= dt;

      g.fillStyle = T.panel;
      g.fillRect(0, 0, W, H);
      g.fillStyle = T.secondary;
      g.fillRect(GX - 4, GY - 4, N * CS + 8, N * CS + 8);
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          g.fillStyle = (x + y) % 2 ? shadeHex(T.secondary, 0.82) : shadeHex(T.secondary, 0.92);
          g.fillRect(GX + x * CS, GY + y * CS, CS, CS);
          const v = st.grid[y][x];
          if (v) cell(GX + x * CS, GY + y * CS, v);
        }
      }
      if (st.drag) {
        const { gx, gy } = snapPos();
        const p = st.tray[st.drag.i];
        if (canPlace(p.s, gx, gy)) drawPiece(p, GX + gx * CS, GY + gy * CS, CS, 0.42);
      }
      st.flash.forEach((f) => {
        g.fillStyle = `rgba(255,255,255,${f.t * 2.5})`;
        g.fillRect(GX + f.x * CS, GY + f.y * CS, CS, CS);
      });
      st.parts.forEach((p) => {
        g.globalAlpha = Math.max(0, p.l * 2.2);
        g.fillStyle = p.c;
        g.fillRect(p.x, p.y, 4, 4);
      });
      g.globalAlpha = 1;

      st.tray.forEach((p, i) => {
        const sl = slot(i);
        g.fillStyle = '#dfe2db';
        g.fillRect(sl.x, sl.y, sl.w, sl.h);
        g.strokeStyle = T.border;
        g.lineWidth = 2;
        g.strokeRect(sl.x, sl.y, sl.w, sl.h);
        if (p.used || (st.drag && st.drag.i === i)) return;
        const size = CS * 0.55;
        const pw = p.s[0].length * size;
        const ph = p.s.length * size;
        drawPiece(p, sl.x + (sl.w - pw) / 2, sl.y + (sl.h - ph) / 2, size, fitsAnywhere(p.s) ? 1 : 0.35);
      });
      if (st.drag) {
        const { ox, oy } = snapPos();
        drawPiece(st.tray[st.drag.i], ox, oy, CS, 0.95);
      }
      g.textAlign = 'center';
      g.font = "bold 14px 'Space Mono', monospace";
      g.fillStyle = T.primary;
      g.fillText('BLOCK BLASTER', W / 2, 32);

      if (st.msgT > 0) {
        g.font = "bold 20px 'Space Mono', monospace";
        g.fillStyle = '#fff7c2';
        g.strokeStyle = T.ink;
        g.lineWidth = 4;
        g.strokeText(st.msg, W / 2, 230);
        g.fillText(st.msg, W / 2, 230);
      }
      if (st.mode !== 'play') {
        g.fillStyle = 'rgba(20, 14, 36, 0.66)';
        g.fillRect(GX - 4, 170, N * CS + 8, 130);
        g.fillStyle = '#fff7c2';
        g.font = "bold 22px 'Space Mono', monospace";
        g.fillText(st.mode === 'over' ? 'GAME OVER' : 'BLOCK BLASTER', W / 2, 212);
        g.fillStyle = '#fff';
        g.font = "bold 11px 'Space Mono', monospace";
        g.fillText(st.mode === 'over' ? `punti ${st.score}` : 'trascina i blocchi sulla griglia', W / 2, 240);
        g.fillText('completa righe e colonne!', W / 2, 260);
      }

      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [soundEnabled]);

  const pt = (clientX: number, clientY: number) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) * W) / r.width, y: ((clientY - r.top) * H) / r.height };
  };

  const handlePlace = (i: number, gx: number, gy: number) => {
    const st = stateRef.current;
    const p = st.tray[i];
    let cells = 0;
    p.s.forEach((r, y) =>
      r.forEach((v, x) => {
        if (v) {
          st.grid[gy + y][gx + x] = p.c;
          cells++;
        }
      }),
    );
    p.used = true;
    st.score += cells;
    playTone(soundEnabled, 320, 0.06, 'triangle', 420, 0.05);

    const rows: number[] = [];
    const cols: number[] = [];
    for (let k = 0; k < N; k++) {
      if (st.grid[k].every((v) => v)) rows.push(k);
      if (st.grid.every((r) => r[k])) cols.push(k);
    }
    const n = rows.length + cols.length;
    if (n) {
      st.streak++;
      st.combo = st.streak;
      const burst = (bx: number, by: number, c: string) => {
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * 6.28;
          st.parts.push({ x: GX + bx * CS + 20, y: GY + by * CS + 20, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, l: 0.45, c });
        }
      };
      rows.forEach((r) => {
        for (let x = 0; x < N; x++) {
          st.flash.push({ x, y: r, t: 0.35 });
          burst(x, r, String(st.grid[r][x]));
          st.grid[r][x] = 0;
        }
      });
      cols.forEach((c) => {
        for (let y = 0; y < N; y++) {
          st.flash.push({ x: c, y, t: 0.35 });
          if (st.grid[y][c]) burst(c, y, String(st.grid[y][c]));
          st.grid[y][c] = 0;
        }
      });
      const pts = n * 10 * n + (st.streak > 1 ? st.streak * 10 : 0);
      st.score += pts;
      st.msg = n >= 3 ? `BLAST x${n}!` : n === 2 ? `DOPPIO! +${pts}` : `+${pts}`;
      st.msgT = 1.2;
      playTone(soundEnabled, 520 + n * 80, 0.14, 'square', 780, 0.06);
    } else {
      st.streak = 0;
    }

    if (st.grid.every((r) => r.every((v) => !v))) {
      st.score += 300;
      st.msg = 'TUTTO PULITO! +300';
      st.msgT = 1.4;
    }
    if (st.tray.every((q) => q.used)) refill();
    if (!st.tray.some((q) => !q.used && fitsAnywhere(q.s))) {
      st.mode = 'over';
      if (st.score > st.hi) {
        st.hi = st.score;
        lsSet(HI_KEY, st.hi);
      }
    }
    syncHud();
  };

  return (
    <div className="space-y-2.5">
      <div className="lcd-box flex items-center justify-between px-3 py-2 text-[11px] font-bold">
        <span>PUNTI {hud.score}</span>
        <span>COMBO {hud.combo}</span>
        <span>BEST {hud.hi}</span>
      </div>
      <div className="relative mx-auto w-full max-w-[360px]">
        <canvas
          ref={canvasRef}
          width={360}
          height={560}
          className="block w-full rounded-lg border-[3px] border-[var(--border-dark)] shadow-[3px_3px_0_var(--border-dark)] touch-none"
          style={{ aspectRatio: '360/560' }}
          onPointerDown={(e) => {
            if (stateRef.current.mode !== 'play') {
              startNewGame();
              return;
            }
            const p = pt(e.clientX, e.clientY);
            stateRef.current.tray.forEach((q, i) => {
              const sl = slot(i);
              if (
                !q.used &&
                p.x > sl.x &&
                p.x < sl.x + sl.w &&
                p.y > sl.y &&
                p.y < sl.y + sl.h &&
                fitsAnywhere(q.s)
              ) {
                stateRef.current.drag = { i, x: p.x, y: p.y };
              }
            });
          }}
          onPointerMove={(e) => {
            if (stateRef.current.drag) {
              const p = pt(e.clientX, e.clientY);
              stateRef.current.drag.x = p.x;
              stateRef.current.drag.y = p.y;
            }
          }}
          onPointerUp={() => {
            if (!stateRef.current.drag) return;
            const { gx, gy } = snapPos();
            const idx = stateRef.current.drag.i;
            if (canPlace(stateRef.current.tray[idx].s, gx, gy)) {
              handlePlace(idx, gx, gy);
            }
            stateRef.current.drag = null;
          }}
        />
        {!hud.playing && (
          <button
            type="button"
            onClick={startNewGame}
            className="retro-btn pink-accent absolute top-[56%] left-1/2 -translate-x-1/2 px-6"
          >
            {stateRef.current.mode === 'over' ? 'RIPROVA' : 'PLAY'}
          </button>
        )}
      </div>
    </div>
  );
}

export function ExtraGamesHub({ soundEnabled = true }: { soundEnabled?: boolean }) {
  const [active, setActive] = useState<ExtraGameId>('menu');

  if (active === 'menu') {
    const games: { id: Exclude<ExtraGameId, 'menu'>; icon: string; title: string; desc: string }[] = [
      { id: 'galaga', icon: '👾', title: 'GALAGA', desc: 'spara agli alieni, schiva i tuffi' },
      { id: 'peggle', icon: '🔮', title: 'PEGGLE', desc: 'mira, spara, svuota i pioli arancioni' },
      { id: 'block-blaster', icon: '🧱', title: 'BLOCK BLASTER', desc: 'incastra i blocchi, completa le linee' },
    ];
    return (
      <div className="space-y-3">
        <div className="lcd-box px-3 py-2 text-[11px] font-bold flex justify-between">
          <span>GIOCHI_EXTRA.DIR</span>
          <span>3 ROM</span>
        </div>
        <div className="grid gap-2.5">
          {games.map((gm) => (
            <button
              key={gm.id}
              type="button"
              onClick={() => setActive(gm.id)}
              className="retro-card flex w-full cursor-pointer items-center gap-3.5 p-3.5 text-left text-inherit transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-lg border-2 border-[var(--border-dark)] bg-[#f4effd] text-2xl">
                {gm.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-[var(--font-title)] text-[14px] font-bold">{gm.title}</span>
                <span className="block text-[12px] text-[var(--ink-soft)]">{gm.desc}</span>
              </span>
              <span className="retro-btn small-btn pink-accent">PLAY</span>
            </button>
          ))}
        </div>
        <p className="helper-text text-center">enjoy!! ily</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setActive('menu')}
        className="retro-btn small-btn pink-accent"
      >
        ← TORNA AI GIOCHI
      </button>
      {active === 'galaga' && <GalagaGame soundEnabled={soundEnabled} />}
      {active === 'peggle' && <PeggleGame soundEnabled={soundEnabled} />}
      {active === 'block-blaster' && <BlockBlasterGame soundEnabled={soundEnabled} />}
    </div>
  );
}
