import Phaser from 'phaser';
import { H, MAIN, PLATFORMS, W } from './config';
import { TS } from './art';
import { sfx } from './sfx';
import type { Box, Player } from './player';
import type { Game } from './game';

const rnd = Phaser.Math.FloatBetween;
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function circleHits(b: Box, x: number, y: number, r: number) {
  const dx = x - Math.max(b.l, Math.min(b.r, x)), dy = y - Math.max(b.t, Math.min(b.b, y));
  return dx * dx + dy * dy < r * r;
}

export abstract class Hazard {
  dead = false;
  /** Unik o włos: był blisko / już policzony / już przetoczony. */
  grazed = false;
  scored = false;
  rolled = false;
  constructor(protected g: Game) {}
  abstract step(dt: number, p: Player): void;
  /** Sam ruch, bez grafiki i dźwięku; true = koniec życia. Tego samego używa bot do przewidywania. */
  abstract move(dt: number, p: Player): boolean;
  /** Kopia do symulacji: wolno na niej wołać tylko move() i hits(). */
  clone(): this { return Object.assign(Object.create(Object.getPrototypeOf(this)), this); }
  abstract hits(b: Box): boolean;
  abstract destroy(): void;
  /** Zniszczenie wybuchem (power-up, tarcza, ściana). */
  abstract blow(): void;
}

/** Migający trójkąt na krawędzi, z której zaraz coś wyleci. */
class EdgeWarning {
  private img: Phaser.GameObjects.Image;
  private t = 0;
  constructor(g: Game, x: number, y: number) {
    this.img = g.add.image(Phaser.Math.Clamp(x, 34, W - 34), Phaser.Math.Clamp(y, 34, H - 34), 'warn').setScale(1 / TS).setDepth(60);
    sfx.warn();
  }
  step(dt: number) { this.t += dt; this.img.setScale((1 + Math.abs(Math.sin(this.t * 11)) * 0.35) / TS); }
  destroy() { this.img.destroy(); }
}

export class Rocket extends Hazard {
  x: number; y: number;
  private a: number;
  private life = 6;
  private wait = 0.75;
  private smoke = 0;
  private warn?: EdgeWarning;
  private body: Phaser.GameObjects.Image;
  private flame: Phaser.GameObjects.Image;

  constructor(g: Game, p: Player, private speed: number, private turn: number, sides: string[]) {
    super(g);
    const side = pick(sides);
    this.x = side === 'l' ? -40 : side === 'r' ? W + 40 : rnd(120, W - 120);
    this.y = side === 't' ? -40 : side === 'b' ? H + 40 : rnd(60, 420);
    this.a = Math.atan2(p.cy - this.y, p.x - this.x);
    this.warn = new EdgeWarning(g, this.x, this.y);
    this.flame = g.add.image(0, 0, 'flame').setOrigin(1, 0.5).setDepth(29).setScale(1 / TS);
    this.body = g.add.image(0, 0, 'rocket').setDepth(30).setScale(1 / TS);
    this.place();
  }
  private place() {
    const up = Math.cos(this.a) < 0 ? -1 : 1; // oko zawsze u góry
    this.body.setPosition(this.x, this.y).setRotation(this.a).setScale(1 / TS, up / TS);
    this.flame.setPosition(this.x - Math.cos(this.a) * 17, this.y - Math.sin(this.a) * 17).setRotation(this.a)
      .setScale(rnd(0.6, 1.1) / TS, rnd(0.8, 1.15) / TS);
  }
  private crashed = false;
  move(dt: number, p: Player) {
    if (this.wait > 0) { this.wait -= dt; return false; }
    this.life -= dt;
    const want = Math.atan2(p.cy - this.y, p.x - this.x);
    this.a = Phaser.Math.Angle.RotateTo(this.a, want, this.turn * dt);
    this.x += Math.cos(this.a) * this.speed * dt;
    this.y += Math.sin(this.a) * this.speed * dt;
    const nx = this.x + Math.cos(this.a) * 18, ny = this.y + Math.sin(this.a) * 18;
    this.crashed = PLATFORMS.some((q) => nx > q.x && nx < q.x + q.w && ny > q.y && ny < q.y + q.h);
    return this.crashed || this.life <= 0;
  }
  step(dt: number, p: Player) {
    const end = this.move(dt, p);
    if (this.wait > 0) { this.warn?.step(dt); return; }
    this.warn?.destroy(); this.warn = undefined;
    this.place();
    this.smoke -= dt;
    if (this.smoke <= 0) { this.smoke = 0.06; this.g.puff(this.x - Math.cos(this.a) * 32, this.y - Math.sin(this.a) * 32); }
    if (this.crashed) this.g.run.crashed++;
    if (end) this.blow();
  }
  get active() { return !this.dead && this.wait <= 0; }
  hits(b: Box) {
    if (this.wait > 0) return false;
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return [-12, 3, 18].some((d) => circleHits(b, this.x + c * d, this.y + s * d, d === 18 ? 6 : 9));
  }
  blow() { if (this.dead) return; if (this.wait <= 0) this.g.boom(this.x, this.y, 0.55); this.destroy(); }
  destroy() { this.dead = true; this.warn?.destroy(); this.body.destroy(); this.flame.destroy(); }
}

export class Saw extends Hazard {
  x: number; y: number;
  private vx = 0; private vy = 0;
  private wait = 0.85;
  private t = 0;
  private baseY: number;
  private warn?: EdgeWarning;
  private body: Phaser.GameObjects.Image;
  private eyes: Phaser.GameObjects.Image;

  constructor(g: Game, p: Player, speed: number, private kind: 'floor' | 'wave' | 'drop' | 'spit', from?: { x: number; y: number; a: number }) {
    super(g);
    const d = pick([-1, 1]);
    if (from) {
      this.x = from.x; this.y = from.y; this.wait = 0;
      this.vx = Math.cos(from.a) * speed; this.vy = Math.sin(from.a) * speed;
    } else if (kind === 'drop') {
      this.x = Phaser.Math.Clamp(p.x + rnd(-60, 60), 60, W - 60); this.y = -50; this.vy = speed * 1.05;
    } else {
      this.x = d > 0 ? -50 : W + 50; this.vx = d * speed;
      this.y = kind === 'floor' ? MAIN.y - 28 : rnd(210, 380);
    }
    this.baseY = this.y;
    if (!from) this.warn = new EdgeWarning(g, this.x, this.y);
    this.body = g.add.image(this.x, this.y, 'saw').setDepth(30).setScale(1 / TS);
    this.eyes = g.add.image(this.x, this.y, 'eyes').setDepth(31).setScale(0.8 / TS);
  }
  move(dt: number) {
    if (this.wait > 0) { this.wait -= dt; return false; }
    this.t += dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.kind === 'wave') this.y = this.baseY + Math.sin(this.t * 3.2) * 85;
    return this.x < -70 || this.x > W + 70 || this.y > H + 70;
  }
  step(dt: number) {
    const end = this.move(dt);
    if (this.wait > 0) { this.warn?.step(dt); return; }
    this.warn?.destroy(); this.warn = undefined;
    this.body.setPosition(this.x, this.y).setRotation(this.t * 11 * (Math.sign(this.vx) || 1));
    this.eyes.setPosition(this.x, this.y);
    if (end) this.destroy();
  }
  get active() { return !this.dead && this.wait <= 0; }
  hits(b: Box) { return this.wait <= 0 && circleHits(b, this.x, this.y, 27); }
  blow() { if (this.dead) return; if (this.wait <= 0) this.g.boom(this.x, this.y, 0.6); this.destroy(); }
  destroy() { this.dead = true; this.warn?.destroy(); this.body.destroy(); this.eyes.destroy(); }
}

export type LaserKind = 'high' | 'low' | 'level' | 'vertical' | 'diagonal';

/** Promień przez cały ekran: najpierw cienka przerywana linia, potem strzał. */
export class Laser extends Hazard {
  private static HALF = 9;
  private t = 0;
  private fired = false;
  private fire: number;
  private end: number;
  private gfx: Phaser.GameObjects.Graphics;
  private gun: Phaser.GameObjects.Image;
  private ox: number; private oy: number; private a: number;

  constructor(g: Game, p: Player, kind: LaserKind, warnTime: number, private from?: { x: number; y: number }) {
    super(g);
    this.fire = warnTime; this.end = warnTime + 0.45;
    const left = Math.random() < 0.5;
    if (from) {
      this.ox = from.x; this.oy = from.y; this.a = Math.atan2(p.cy - from.y, p.x - from.x);
    } else if (kind === 'vertical') {
      this.ox = Phaser.Math.Clamp(p.x + rnd(-40, 40), 40, W - 40); this.oy = 0; this.a = Math.PI / 2;
    } else if (kind === 'diagonal') {
      this.ox = left ? 0 : W; this.oy = rnd(0, 160);
      this.a = Math.atan2(p.cy - this.oy, p.x - this.ox);
    } else {
      // 'high' da się przejść ślizgiem, 'low' skokiem
      this.ox = left ? 0 : W; this.a = left ? 0 : Math.PI;
      this.oy = kind === 'high' ? MAIN.y - 54 : kind === 'low' ? MAIN.y - 16 : p.cy;
    }
    this.gfx = g.add.graphics().setDepth(28);
    this.gun = g.add.image(0, 0, 'cannon').setDepth(32).setRotation(this.a).setScale(1 / TS, (Math.cos(this.a) < -0.01 ? -1 : 1) / TS).setVisible(!from);
    sfx.warn();
    this.draw();
  }
  private draw() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    const slideIn = Math.min(1, this.t / 0.2);
    const kick = this.fired ? -10 * (1 - (this.t - this.fire) / 0.45) : 0;
    const off = -44 + slideIn * 50 + kick;
    this.gun.setPosition(this.ox + c * off, this.oy + s * off);
    const g = this.gfx.clear(), skip = this.from ? 6 : 36, x0 = this.ox + c * skip, y0 = this.oy + s * skip;
    if (!this.fired) {
      const u = this.t / this.fire, len = 1500, blink = u > 0.7 && Math.floor(this.t * 22) % 2 === 0;
      g.lineStyle(blink ? 5 : 1.5 + u * 1.5, blink ? 0xffffff : 0, 1);
      for (let d = 0; d < len; d += 26) g.lineBetween(x0 + c * d, y0 + s * d, x0 + c * (d + 14), y0 + s * (d + 14));
    } else {
      // czarny, zębaty płaszcz i biały rdzeń
      const f = Math.max(0, 1 - (this.t - this.fire) / 0.45), w = Laser.HALF * (0.55 + 0.45 * f);
      for (const [half, jag, col] of [[w + 6, 6, 0], [w, 3, 0xffffff]] as const) {
        const up: Phaser.Math.Vector2[] = [], dn: Phaser.Math.Vector2[] = [];
        for (let d = 0; d <= 1500; d += 30) {
          const h1 = half + rnd(-jag, jag) * 0.5, h2 = half + rnd(-jag, jag) * 0.5;
          up.push(new Phaser.Math.Vector2(x0 + c * d - s * h1, y0 + s * d + c * h1));
          dn.push(new Phaser.Math.Vector2(x0 + c * d + s * h2, y0 + s * d - c * h2));
        }
        g.fillStyle(col).fillPoints(up.concat(dn.reverse()), true);
      }
    }
  }
  move(dt: number) {
    this.t += dt;
    this.fired = this.t >= this.fire;
    return this.t >= this.end;
  }
  step(dt: number) {
    const was = this.fired, end = this.move(dt);
    if (this.fired && !was) { sfx.laser(); this.g.shake(0.004, 120); }
    if (end) this.destroy();
  }
  /** Rysowanie raz na klatkę, nie na krok fizyki. */
  render() { if (!this.dead) this.draw(); }
  hits(b: Box) {
    if (!this.fired || this.t > this.end - 0.08) return false;
    const nx = -Math.sin(this.a), ny = Math.cos(this.a);
    const cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2;
    if ((cx - this.ox) * Math.cos(this.a) + (cy - this.oy) * Math.sin(this.a) < 0) return false; // za plecami działka
    const dist = Math.abs((cx - this.ox) * nx + (cy - this.oy) * ny);
    return dist < Laser.HALF + (Math.abs(nx) * (b.r - b.l) + Math.abs(ny) * (b.b - b.t)) / 2;
  }
  blow() { if (this.dead) return; this.g.boom(this.gun.x, this.gun.y, 0.6); this.destroy(); }
  destroy() { this.dead = true; this.gfx.destroy(); this.gun.destroy(); }
}

/** Wielka głowa ninja. Obrywa od rakiet, które gracz na nią naprowadzi. */
export class Boss extends Hazard {
  x = W / 2; y = -140;
  hp: number;
  readonly maxHp: number;
  beaten = false;
  private t = 0;
  private drift = 0;
  private next = 2.2;
  private aim = 0; // >0: stoi i celuje oczami
  private spit = 0;
  private hurt = 0;
  private left = 40;
  private img: Phaser.GameObjects.Image;

  constructor(g: Game, private level: number) {
    super(g);
    this.scored = true; // samo stanie obok bossa nie daje kombo
    this.hp = this.maxHp = 5 + level * 2;
    this.img = g.add.image(this.x, this.y, 'headFront').setDepth(26).setScale(165 / 256);
    sfx.roar();
  }
  move(dt: number) {
    this.t += dt; this.left -= dt;
    const leaving = this.left <= 0;
    this.y += ((leaving ? -200 : 160 + Math.sin(this.t * 1.7) * 14) - this.y) * Math.min(1, dt * 2);
    if (this.aim > 0) this.aim -= dt;
    else { this.drift += dt * (0.55 + this.level * 0.08); this.x = W / 2 + Math.sin(this.drift) * 430; }
    return leaving && this.y < -130;
  }
  step(dt: number, p: Player) {
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.move(dt)) return this.destroy();
    const leaving = this.left <= 0;

    if (!leaving) this.next -= dt;
    if (this.next <= 0) {
      this.next = Math.max(1.9, 3.3 - this.level * 0.3);
      if (Math.random() < 0.55) {
        this.aim = 1.45;
        for (const d of [-34, 34]) this.g.hazards.push(new Laser(this.g, p, 'level', 1, { x: this.x + d, y: this.y - 24 }));
      } else this.spit = 0.55;
    }
    if (this.spit > 0) {
      this.spit -= dt;
      if (this.spit <= 0) {
        const a = Math.atan2(p.cy - this.y, p.x - this.x), n = this.level > 1 ? [-0.45, 0, 0.45] : [-0.28, 0.28];
        for (const d of n) this.g.hazards.push(new Saw(this.g, p, 300, 'spit', { x: this.x, y: this.y + 50, a: a + d }));
      }
    }
    const shake = this.spit > 0 || this.hurt > 0 ? rnd(-6, 6) : 0;
    this.img.setPosition(this.x + shake, this.y).setAlpha(this.hurt > 0 && Math.floor(this.hurt * 24) % 2 ? 0.45 : 1).setTint(this.spit > 0 || this.aim > 0 ? 0xff5040 : 0xffffff);
  }
  hits(b: Box) { return this.y > 40 && (circleHits(b, this.x, this.y - 22, 56) || circleHits(b, this.x, this.y + 40, 28)); }
  damage(n: number) {
    if (this.dead || this.hurt > 0.2) return;
    this.hp -= n; this.hurt = 0.4;
    sfx.bossHit(); this.g.shake(0.008, 160); this.g.shards(this.x, this.y, 14);
    if (this.hp <= 0) {
      this.beaten = true;
      for (let i = 0; i < 6; i++) this.g.boom(this.x + rnd(-80, 80), this.y + rnd(-70, 70), rnd(0.8, 1.7));
      this.g.shake(0.02, 500);
      this.destroy();
    }
  }
  /** Odlatuje, np. po śmierci gracza, żeby nie zasłaniać wyniku. */
  leave() { this.left = 0; this.aim = this.spit = 0; }
  blow() { this.damage(2); }
  destroy() { this.dead = true; this.img.destroy(); }
}

/** Dobiera zagrożenia do czasu gry. Tu reguluje się trudność. */
export class Director {
  private next = { rocket: 1.2, saw: 9, laser: 16 };
  constructor(private g: Game) {}

  step(dt: number, t: number, p: Player, list: Hazard[], boss: boolean) {
    // 0 na starcie, 1 po dwóch minutach, potem rośnie już wolno, bo gracz ma coraz więcej atutów
    const hard = t < 120 ? t / 120 : Math.min(1.35, 1 + (t - 120) / 500);
    const lerp = (a: number, b: number) => a + (b - a) * hard;
    const n = this.next;
    if (boss) {
      // w walce z bossem lecą tylko rakiety z boków: to amunicja gracza
      n.rocket -= dt;
      if (n.rocket <= 0) { n.rocket = 1.9; list.push(new Rocket(this.g, p, 270, 2.3, ['l', 'r'])); }
      return;
    }
    n.rocket -= dt; n.saw -= dt; n.laser -= dt;

    if (n.rocket <= 0) {
      const alive = list.filter((h) => h instanceof Rocket).length;
      if (alive < Math.round(lerp(2, 6))) list.push(new Rocket(this.g, p, lerp(235, 370) * rnd(0.9, 1.1), lerp(1.7, 2.3), t > 40 ? ['l', 'r', 't', 'b'] : ['l', 'r', 't']));
      n.rocket = lerp(2.6, 0.95) * rnd(0.8, 1.2);
    }
    if (n.saw <= 0) {
      list.push(new Saw(this.g, p, lerp(270, 430), pick(t > 30 ? ['floor', 'wave', 'drop'] : ['floor', 'wave'])));
      n.saw = lerp(5.5, 2) * rnd(0.8, 1.2);
    }
    if (n.laser <= 0) {
      const kinds: LaserKind[] = ['high', 'high', 'low', 'level', 'vertical'];
      if (t > 40) kinds.push('diagonal', 'diagonal');
      const warn = lerp(1.15, 0.8);
      list.push(new Laser(this.g, p, pick(kinds), warn));
      if (t > 60 && Math.random() < 0.4) list.push(new Laser(this.g, p, 'vertical', warn + 0.35));
      n.laser = lerp(5.5, 2.2) * rnd(0.8, 1.2);
    }
  }
}
