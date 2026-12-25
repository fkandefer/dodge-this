import Phaser from 'phaser';
import { PLATFORMS } from './config';

/*
 * Styl z rysunków ninja (art/): czarne, kanciaste wielokąty ze ściętymi rogami
 * i białe, postrzępione, złe oczy. Każda grafika w grze powstaje z tych samych klocków.
 */
type Pt = [number, number];
type G = CanvasRenderingContext2D;

/** Gęstość tekstur: piksele na jednostkę świata. */
export const TS = 3;

function tex(s: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  if (s.textures.exists(key)) return;
  const t = s.textures.createCanvas(key, Math.ceil(w * TS), Math.ceil(h * TS))!;
  const g = t.getContext();
  g.scale(TS, TS);
  draw(g);
  t.refresh();
}

function poly(g: G, pts: Pt[], fill = '#000') {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fill();
}

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** Biały kształt z postrzępionym, lekko rozmytym brzegiem, jak oczy ninja. */
function scratchy(g: G, pts: Pt[], jitter: number, seed = 7) {
  const r = rng(seed);
  const out: Pt[] = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (jitter * 2.2)));
    for (let k = 0; k < n; k++) {
      const j = k === 0 ? 0 : jitter;
      out.push([
        a[0] + ((b[0] - a[0]) * k) / n + (r() - 0.5) * j,
        a[1] + ((b[1] - a[1]) * k) / n + (r() - 0.5) * j,
      ]);
    }
  });
  g.save();
  g.shadowColor = 'rgba(255,255,255,.9)';
  g.shadowBlur = jitter * TS * 0.7;
  poly(g, out, '#fff');
  g.restore();
}

/** Złe oko ninja: ostre od góry, wypukłe od dołu. dir=1 patrzy w prawo. */
function eye(g: G, x: number, y: number, size: number, dir = 1, seed = 7) {
  const shape: Pt[] = [[0, 0], [0.45, 0.3], [1, 0.72], [0.62, 0.92], [0.3, 0.84], [0.06, 0.48]];
  scratchy(g, shape.map(([a, b]) => [x + dir * (a - 0.5) * size, y + (b - 0.5) * size]), size * 0.09, seed);
}

/** Kończyna rozszerzająca się ku dołowi, zakotwiczona w (w/2, 4). */
function limb(s: Phaser.Scene, key: string, top: number, bottom: number, len: number, foot: boolean) {
  const w = 20, c = w / 2, o = 4;
  tex(s, key, w, len + 8, (g) => {
    const a = top / 2, b = bottom / 2;
    poly(g, foot
      ? [[c - a, o], [c - a * 0.5, o - a * 0.8], [c + a * 0.5, o - a * 0.8], [c + a, o],
         [c + b * 0.92, o + len - 3], [c + b, o + len - 1.6], [c + b * 0.8, o + len], [c - b * 0.8, o + len], [c - b, o + len - 1.6], [c - b * 0.92, o + len - 3]]
      : [[c - a, o], [c - a * 0.5, o - a * 0.8], [c + a * 0.5, o - a * 0.8], [c + a, o],
         [c + b, o + len], [c + b * 0.5, o + len + b * 0.8], [c - b * 0.5, o + len + b * 0.8], [c - b, o + len]]);
  });
}

function ngon(cx: number, cy: number, r: number, n: number, rot = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt;
  });
}

export function makeTextures(s: Phaser.Scene) {
  // Ninja: proporcje zdjęte z ninjabieg3.png (skala 0.05)
  limb(s, 'armU', 2.6, 4.4, 12, false);
  limb(s, 'armL', 4.4, 8, 17, true);
  limb(s, 'legU', 3, 8.6, 17, false);
  limb(s, 'legL', 8.6, 11.5, 20, true);
  tex(s, 'torso', 20, 44, (g) => poly(g, [[8.7, 4], [11.3, 4], [11.6, 40], [10, 41.5], [8.4, 40]]));

  // Rakieta: dziób, kadłub i lotki to osobne kawałki, jak w oryginalnym Rocket.png
  tex(s, 'rocket', 60, 34, (g) => {
    poly(g, [[42, 7], [47, 9], [59, 17], [47, 25], [42, 27]]);
    poly(g, [[14, 9], [18, 7], [40, 7], [40, 27], [18, 27], [14, 25]]);
    poly(g, [[2, 1], [7, 2], [20, 7], [12, 9], [5, 11]]);
    poly(g, [[2, 33], [7, 32], [20, 27], [12, 25], [5, 23]]);
    eye(g, 31, 15, 13);
  });
  tex(s, 'flame', 30, 16, (g) => {
    poly(g, [[30, 2], [18, 1], [11, 5], [0, 8], [11, 11], [18, 15], [30, 14]]);
    scratchy(g, [[29, 5], [18, 5], [9, 8], [18, 11], [29, 11]], 1.2, 21);
  });

  tex(s, 'saw', 68, 68, (g) => {
    const pts: Pt[] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2, st = (Math.PI * 2) / 11;
      pts.push([34 + Math.cos(a) * 24, 34 + Math.sin(a) * 24]);
      pts.push([34 + Math.cos(a + st * 0.62) * 34, 34 + Math.sin(a + st * 0.62) * 34]);
      pts.push([34 + Math.cos(a + st * 0.8) * 31, 34 + Math.sin(a + st * 0.8) * 31]);
    }
    poly(g, pts);
  });
  tex(s, 'eyes', 44, 24, (g) => { eye(g, 11, 12, 17, 1, 7); eye(g, 33, 12, 17, -1, 7); });

  // Działko lasera, lufa w prawo
  tex(s, 'cannon', 64, 64, (g) => {
    poly(g, [[2, 14], [12, 4], [34, 6], [44, 18], [44, 46], [34, 58], [12, 60], [2, 50]]);
    poly(g, [[47, 20], [60, 14], [63, 18], [63, 46], [60, 50], [47, 44]]);
    eye(g, 25, 29, 26);
  });

  tex(s, 'warn', 36, 34, (g) => {
    poly(g, [[15, 1], [21, 1], [35, 28], [32, 33], [4, 33], [1, 28]]);
    scratchy(g, [[16, 9], [20, 9], [19.4, 21], [16.6, 21]], 0.9, 3);
    scratchy(g, [[16, 24], [20, 24], [20, 28], [16, 28]], 0.9, 5);
  });

  // Power-upy mają odwrócone kolory (białe z czarną ikoną), żeby nie mylić ich z zagrożeniami
  const badge = (g: G) => {
    poly(g, ngon(26, 26, 25, 7, -Math.PI / 2));
    scratchy(g, ngon(26, 26, 20, 7, -Math.PI / 2), 1.6, 11);
  };
  tex(s, 'pu-shield', 52, 52, (g) => { badge(g); poly(g, [[26, 13], [37, 17], [36, 29], [26, 39], [16, 29], [15, 17]]); });
  tex(s, 'pu-slow', 52, 52, (g) => { badge(g); poly(g, [[16, 13], [36, 13], [36, 17], [28.5, 26], [36, 35], [36, 39], [16, 39], [16, 35], [23.5, 26], [16, 17]]); });
  tex(s, 'pu-blast', 52, 52, (g) => {
    badge(g);
    poly(g, Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? 6 : 15;
      return [26 + Math.cos(a) * r, 26 + Math.sin(a) * r] as Pt;
    }));
  });

  tex(s, 'crystal', 24, 30, (g) => {
    poly(g, [[12, 0], [23, 11], [14, 30], [1, 13]]);
    scratchy(g, [[12, 4], [19, 11.5], [13.4, 24], [4.8, 13]], 0.9, 17);
  });
  const star = (cx: number, cy: number, R: number, r: number, n: number): Pt[] => Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? r : R;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  });
  tex(s, 'shuriken', 28, 28, (g) => { poly(g, star(14, 14, 14, 5, 4)); poly(g, ngon(14, 14, 3, 5), '#fff'); });

  // Ikony atutów: białe na czarnych kartach
  const icon = (id: string, ...shapes: Pt[][]) => tex(s, 'ic-' + id, 48, 48, (g) => shapes.forEach((q, i) => scratchy(g, q, 1, 11 + i)));
  const up = (y: number): Pt[] => [[24, y], [40, y + 13], [31, y + 13], [24, y + 8], [17, y + 13], [8, y + 13]];
  const right = (x: number): Pt[] => [[x, 8], [x + 8, 8], [x + 20, 24], [x + 8, 40], [x, 40], [x + 11, 24]];
  icon('jump', up(4), up(17), up(30));
  icon('roll', [[24, 4], [40, 12], [44, 28], [34, 42], [16, 43], [5, 30], [12, 28], [19, 36], [31, 35], [36, 26], [33, 16], [24, 12], [24, 19], [11, 9], [24, 0]]);
  icon('speed', right(3), right(15), right(27));
  icon('magnet', [[6, 6], [17, 6], [17, 27], [24, 33], [31, 27], [31, 6], [42, 6], [42, 30], [31, 43], [17, 43], [6, 30]]);
  icon('armor', [[24, 3], [42, 10], [40, 30], [24, 45], [8, 30], [6, 10]]);
  icon('combo', [[5, 6], [14, 6], [24, 18], [34, 6], [43, 6], [30, 24], [43, 42], [34, 42], [24, 30], [14, 42], [5, 42], [18, 24]]);
  icon('small', [[17, 12], [31, 12], [33, 22], [24, 34], [15, 22]], [[2, 2], [14, 2], [2, 14]], [[46, 46], [34, 46], [46, 34]]);
  icon('luck', star(24, 25, 23, 10, 5));
  icon('blades', star(24, 24, 23, 8, 4));
  icon('counter', [[4, 38], [32, 6], [42, 4], [40, 14], [10, 44]], [[28, 30], [44, 34], [34, 44]]);
  icon('glide', [[2, 18], [24, 6], [46, 18], [36, 18], [24, 15], [12, 18]], [[21, 20], [27, 20], [26, 42], [22, 42]]);
  icon('salto', star(24, 24, 23, 13, 9));
  // Głowa na kartę w sklepie: na czarnym tle widać tylko oczy, więc dostaje białą obwódkę
  tex(s, 'headSkin', 60, 64, (g) => {
    const img = s.textures.get('headFront').getSourceImage() as HTMLImageElement;
    g.shadowColor = '#fff'; g.shadowBlur = 5;
    for (let i = 0; i < 4; i++) g.drawImage(img, 5, 4, 50, 55);
    g.shadowBlur = 0; g.drawImage(img, 5, 4, 50, 55);
  });
  tex(s, 'ic-focus', 48, 48, (g) => eye(g, 24, 24, 42));

  tex(s, 'shieldRing', 124, 124, (g) => {
    g.lineJoin = 'miter';
    const ring = ngon(62, 62, 54, 8, 0.2);
    for (const [c, w] of [['#000', 8], ['#fff', 4]] as const) {
      g.strokeStyle = c; g.lineWidth = w;
      g.beginPath(); ring.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.stroke();
    }
  });

  tex(s, 'shard', 16, 16, (g) => poly(g, [[1, 3], [14, 1], [9, 15]]));
  tex(s, 'shardW', 16, 16, (g) => poly(g, [[1, 3], [14, 1], [9, 15]], '#fff'));
  tex(s, 'boom', 160, 160, (g) => {
    const star = (r0: number, r1: number, seed: number): Pt[] => {
      const r = rng(seed);
      return Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2, d = (i % 2 ? r0 : r1) * (0.8 + r() * 0.2);
        return [80 + Math.cos(a) * d, 80 + Math.sin(a) * d];
      });
    };
    poly(g, star(42, 79, 5));
    scratchy(g, star(26, 52, 9), 3, 13);
  });

  tex(s, 'link', 12, 20, (g) => {
    g.strokeStyle = '#000'; g.lineWidth = 3; g.lineJoin = 'bevel';
    g.beginPath();
    ([[4, 2], [8, 2], [10, 5], [10, 15], [8, 18], [4, 18], [2, 15], [2, 5]] as Pt[]).forEach(([x, y]) => g.lineTo(x, y));
    g.closePath(); g.stroke();
  });

  PLATFORMS.forEach((p, i) => {
    const r = rng(31 + i * 17), depth = p.main ? 58 : 16;
    tex(s, 'plat' + i, p.w + 12, p.h + depth, (g) => {
      const pts: Pt[] = [[6, 0], [p.w + 6, 0], [p.w + 12, 5], [p.w + 8, p.h * 0.6]];
      const n = Math.round(p.w / 38);
      for (let k = n; k >= 0; k--) {
        const u = k / n, belly = Math.sin(u * Math.PI);
        pts.push([14 + u * (p.w - 16), p.h * 0.7 + belly * depth * (0.45 + r() * 0.75)]);
      }
      pts.push([4, p.h * 0.6], [0, 5]);
      poly(g, pts);
    });
  });

  // Tło: duże kanciaste odłamki w odcieniach szarości, barwione kolorem fali
  tex(s, 'bg', 1360 / TS, 800 / TS, (g) => {
    g.scale(1 / TS, 1 / TS);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1360, 800);
    const r = rng(99), cx = 680, cy = 380, n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.12, b = a + (Math.PI * 2) / n * (0.4 + r() * 0.35);
      poly(g, [[cx + Math.cos(a) * 90, cy + Math.sin(a) * 90], [cx + Math.cos(a) * 1000, cy + Math.sin(a) * 1000], [cx + Math.cos(b) * 1000, cy + Math.sin(b) * 1000]],
        i % 2 ? '#f1f1f1' : '#e8e8e8');
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * 1360, y = r() * 800, z = 12 + r() * 34, a = r() * 6;
      poly(g, ngon(x, y, z, 3, a), '#dcdcdc');
    }
  });
}

/* ---------- Kanciaste liternictwo ---------- */
// Punkty na siatce 3x5 ("xy"), ',' łączy linię, ';' zaczyna nową.
const GLYPHS: Record<string, string> = {
  A: '04,01,10,21,24;03,23', B: '02,12,21,10,00,04,14,23,12', C: '20,10,01,03,14,24', D: '00,04,14,23,21,10,00',
  E: '20,00,04,24;02,12', F: '20,00,04;02,12', G: '20,10,01,03,14,24,22,12', H: '00,04;20,24;02,22', I: '10,14',
  J: '20,23,14,03', K: '00,04;20,02,24', L: '00,04,24', M: '04,00,12,20,24', N: '04,00,24,20',
  O: '10,01,03,14,23,21,10', P: '04,00,10,21,12,02', Q: '10,01,03,14,23,21,10;13,24', R: '04,00,10,21,12,02;12,24', S: '20,10,01,23,14,04',
  T: '00,20;10,14', U: '00,03,14,23,20', V: '00,14,20', W: '00,04,12,24,20', X: '00,24;20,04', Y: '00,12,20;12,14',
  Z: '00,20,04,24', 0: '10,01,03,14,23,21,10', 1: '01,10,14', 2: '01,10,21,04,24', 3: '00,20,12,23,14,04',
  4: '10,03,23;22,24', 5: '20,00,02,12,23,14,04', 6: '20,01,03,14,23,12,02', 7: '00,20,14',
  8: '12,01,10,21,12,03,14,23,12', 9: '04,23,21,10,01,12,22', '-': '02,22', '+': '02,22;11,13', '/': '04,20', '!': '10,12;14,14', '.': '14,14',
};

const ACCENT: Record<string, [string, number[][]]> = {
  Ł: ['L', [[-0.5, 2.7], [1.1, 1.5]]],
  Ą: ['A', [[2, 4], [1.7, 4.7], [2.3, 5]]], Ę: ['E', [[2, 4], [1.7, 4.7], [2.3, 5]]],
  Ó: ['O', [[0.8, -0.65], [1.5, -1.25]]], Ś: ['S', [[0.8, -0.65], [1.5, -1.25]]], Ć: ['C', [[0.8, -0.65], [1.5, -1.25]]],
  Ń: ['N', [[0.8, -0.65], [1.5, -1.25]]], Ź: ['Z', [[0.8, -0.65], [1.5, -1.25]]], Ż: ['Z', [[0.6, -0.9], [1.4, -0.9]]],
};
const baseOf = (ch: string) => ACCENT[ch]?.[0] ?? ch;

function glyphKey(s: Phaser.Scene, ch: string) {
  const key = 'gl' + ch, u = 9, pad = 14;
  tex(s, key, u * 2 + pad * 2, u * 4 + pad * 2, (g) => {
    g.lineWidth = 7.5; g.lineJoin = 'bevel'; g.lineCap = 'butt'; g.strokeStyle = '#fff';
    for (const line of GLYPHS[baseOf(ch)].split(';')) {
      const p = line.split(',').map((q) => [pad + +q[0] * u, pad + +q[1] * u] as Pt);
      if (p.length === 2 && p[0][0] === p[1][0] && p[0][1] === p[1][1]) {
        poly(g, ngon(p[0][0], p[0][1], 5.4, 5, 0.3), '#fff');
        continue;
      }
      // końce wydłużone o pół grubości, żeby rogi były pełne
      for (const [a, b] of [[0, 1], [p.length - 1, p.length - 2]]) {
        const dx = p[a][0] - p[b][0], dy = p[a][1] - p[b][1], d = Math.hypot(dx, dy) || 1;
        p[a] = [p[a][0] + (dx / d) * 3.2, p[a][1] + (dy / d) * 3.2];
      }
      g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.stroke();
    }
    if (ACCENT[ch]) {
      g.lineWidth = 5.5; g.beginPath();
      ACCENT[ch][1].forEach(([x, y]) => g.lineTo(pad + x * u, pad + y * u)); g.stroke();
    }
  });
  return key;
}

export class PolyText extends Phaser.GameObjects.Container {
  private text = '';
  constructor(s: Phaser.Scene, x: number, y: number, private size: number, private color = 0x000000, private align = 0.5) {
    super(s, x, y);
    s.add.existing(this);
  }
  recolor(color: number) {
    this.color = color;
    for (const g of this.list) (g as Phaser.GameObjects.Image).setTint(color);
    return this;
  }
  set(text: string) {
    if (text === this.text) return this;
    this.text = text;
    this.removeAll(true);
    const k = this.size / 50, adv = (c: string) => (c === ' ' ? 18 : c === '.' || c === 'I' || c === '!' ? 20 : 30) * k;
    let x = -[...text].reduce((n, c) => n + adv(c), 0) * this.align;
    for (const c of text) {
      const a = adv(c);
      if (GLYPHS[baseOf(c)]) this.add(new Phaser.GameObjects.Image(this.scene, x + a / 2, 0, glyphKey(this.scene, c)).setScale(k / TS).setTint(this.color));
      x += a;
    }
    return this;
  }
}
