import Phaser from 'phaser';
import { W } from './config';
import { PolyText, TS } from './art';
import type { Controls } from './input';

/** Czarna płyta ze ściętymi rogami, jak reszta świata. */
export function slab(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, cut = 14, alpha = 1) {
  const p = [[x + cut, y], [x + w - cut * 0.6, y], [x + w, y + cut * 0.8], [x + w - 3, y + h - cut], [x + w - cut, y + h], [x + cut * 0.7, y + h - 2], [x, y + h - cut * 0.9], [x + 2, y + cut]];
  g.fillStyle(color, alpha).fillPoints(p.map(([a, b]) => new Phaser.Math.Vector2(a, b)), true);
}

export function label(s: Phaser.Scene, x: number, y: number, size: number, color = '#fff') {
  return s.add.text(x, y, '', { fontFamily: '"Arial Black", Arial, sans-serif', fontSize: size + 'px', color, align: 'center', lineSpacing: 5 }).setResolution(3).setOrigin(0.5);
}

export interface Card { title: string; desc: string; foot: string; icon?: string; tint?: number; dim?: boolean }

/** Karty wybierane strzałkami, cyfrą, padem albo dotykiem. */
export class Cards {
  private box: Phaser.GameObjects.Container;
  private frames: Phaser.GameObjects.Graphics;
  private items: { x: number; y: number }[] = [];
  private rows: number[] = [];
  private age = 0;
  sel = 0;

  constructor(private s: Phaser.Scene, private cards: Card[], perRow: number[], private cw: number, private ch: number, top: number, sel = 0) {
    this.sel = sel;
    this.box = s.add.container(0, 0).setDepth(120);
    this.frames = s.add.graphics();
    this.box.add(this.frames);
    let i = 0;
    perRow.forEach((n, r) => {
      this.rows.push(n);
      const gap = 18, x0 = (W - n * cw - (n - 1) * gap) / 2;
      for (let k = 0; k < n; k++, i++) this.build(cards[i], x0 + k * (cw + gap), top + r * (ch + 48));
    });
    this.paint();
  }
  private build(c: Card, x: number, y: number) {
    this.items.push({ x, y });
    const s = this.s, cx = x + this.cw / 2, big = this.ch > 200;
    const a = c.dim ? 0.45 : 1;
    if (c.icon) this.box.add(s.add.image(cx, y + (big ? 66 : 42), c.icon).setScale((big ? 1.35 : 0.85) / TS).setAlpha(a).setTint(c.tint ?? 0xffffff));
    const size = Math.min(big ? 26 : 20, ((this.cw - 24) / c.title.length) * 1.7);
    this.box.add(new PolyText(s, cx, y + (big ? 138 : 84), size, 0xffffff).set(c.title).setAlpha(a));
    this.box.add(label(s, cx, y + (big ? 180 : 112), big ? 15 : 12).setText(c.desc).setAlpha(a));
    this.box.add(label(s, cx, y + this.ch - 20, big ? 14 : 13).setText(c.foot));
  }
  private paint() {
    this.frames.clear();
    this.items.forEach((p, i) => {
      if (i === this.sel) slab(this.frames, p.x - 7, p.y - 7, this.cw + 14, this.ch + 14, 0xffffff, 18);
      slab(this.frames, p.x, p.y, this.cw, this.ch, 0);
    });
  }
  highlight(i: number) { if (i !== this.sel) { this.sel = i; this.paint(); } }
  /** Zwraca indeks wybranej karty albo -1. */
  step(dt: number, c: Controls): number {
    this.age += dt;
    let row = 0, start = 0;
    while (this.sel >= start + this.rows[row]) start += this.rows[row++];
    const col = this.sel - start, n = this.rows[row], was = this.sel;
    if (c.nav.x) this.sel = start + ((col + c.nav.x + n) % n);
    if (c.nav.y && this.rows[row + c.nav.y]) {
      const other = this.rows[row + c.nav.y];
      this.sel = (c.nav.y > 0 ? start + n : start - other) + Math.min(other - 1, Math.round((col / Math.max(1, n - 1)) * (other - 1)));
    }
    if (was !== this.sel) this.paint();
    if (this.age < 0.45) return -1; // gracz jeszcze wciska skok z rozgrywki
    if (c.digit > 0 && c.digit <= this.cards.length) return (this.sel = c.digit - 1);
    if (c.tap) {
      const i = this.items.findIndex((p) => c.tap!.x > p.x && c.tap!.x < p.x + this.cw && c.tap!.y > p.y && c.tap!.y < p.y + this.ch);
      if (i >= 0) return (this.sel = i);
    }
    return c.confirm || c.enter ? this.sel : -1;
  }
  destroy() { this.box.destroy(true); }
}
