import Phaser from 'phaser';
import { TS } from './art';

/** Kąty bezwzględne w radianach: 0 = pion, plus = w stronę patrzenia. A = przód, B = tył. */
interface Pose {
  torso: number; head: number;
  armAU: number; armAL: number; armBU: number; armBL: number;
  legAU: number; legAL: number; legBU: number; legBL: number;
}
export type Move = 'idle' | 'run' | 'rise' | 'fall' | 'tuck' | 'slide' | 'crouch';

const L = { torso: 35, armU: 12, armL: 17, legU: 17, legL: 20 };
const PIVOT = 38; // środek obrotu nad stopami
const PIVOT_TUCK = 24; // to samo dla ciała zwiniętego w kulkę

const POSES: Record<Exclude<Move, 'run'>, Pose> = {
  idle: { torso: 0.02, head: -0.1, armAU: 0.3, armAL: 0.5, armBU: -0.35, armBL: -0.1, legAU: 0.22, legAL: 0.08, legBU: -0.15, legBL: -0.28 },
  rise: { torso: 0.15, head: -0.15, armAU: 2.2, armAL: 2.7, armBU: -0.9, armBL: -0.4, legAU: 1.25, legAL: -0.1, legBU: -0.2, legBL: -0.9 },
  fall: { torso: 0.05, head: 0.1, armAU: 1.7, armAL: 2.3, armBU: -1.7, armBL: -2.2, legAU: 0.7, legAL: -0.1, legBU: -0.3, legBL: -0.75 },
  tuck: { torso: 1.15, head: 1.1, armAU: 0.1, armAL: 0.7, armBU: -0.3, armBL: 0.5, legAU: 1.75, legAL: -0.3, legBU: 1.45, legBL: -0.6 },
  slide: { torso: -1.35, head: -0.75, armAU: 0.9, armAL: 1.3, armBU: -1.4, armBL: -1.2, legAU: 1.55, legAL: 1.5, legBU: 1.9, legBL: 0.6 },
  crouch: { torso: 1.2, head: 0.35, armAU: 0.5, armAL: 1.2, armBU: -0.9, armBL: -0.6, legAU: 1.9, legAL: -0.6, legBU: 1.2, legBL: -1.3 },
};

function runPose(ph: number): Pose {
  const leg = (p: number) => {
    const u = Math.sin(p) * 0.95 + 0.15;
    return [u, u - 0.2 - 1.15 * Math.max(0, Math.cos(p))];
  };
  const arm = (p: number) => { const u = Math.sin(p) * 0.95 - 0.1; return [u, u + 0.85]; };
  const [a, b] = [leg(ph), leg(ph + Math.PI)], [c, d] = [arm(ph + Math.PI), arm(ph)];
  return { torso: 0.3 + Math.sin(ph * 2) * 0.03, head: 0, armAU: c[0], armAL: c[1], armBU: d[0], armBL: d[1], legAU: a[0], legAL: a[1], legBU: b[0], legBL: b[1] };
}

type Part = Phaser.GameObjects.Image & { v?: { x: number; y: number; r: number } };

export class Ninja {
  readonly root: Phaser.GameObjects.Container;
  private parts: Record<string, Part> = {};
  private pose: Pose = { ...POSES.idle };
  private phase = 0;
  private still = 0;
  private tuck = 0;
  private broken = false;
  size = 1;
  /** Kolor oczu i szalika; null = klasyczny ninja bez szalika. */
  private color: number | null = null;
  private scarf: Phaser.GameObjects.Graphics;
  private rope: { x: number; y: number }[] = [];

  constructor(private s: Phaser.Scene, depth: number) {
    this.root = s.add.container(0, 0).setDepth(depth);
    this.scarf = s.add.graphics().setDepth(depth + 1);
    const add = (name: string, key: string) => {
      const t = s.textures.get(key).getSourceImage();
      const i = new Phaser.GameObjects.Image(s, 0, 0, key).setOrigin(0.5, (4 * TS) / t.height).setScale(1 / TS);
      this.parts[name] = i;
      this.root.add(i);
    };
    add('armBU', 'armU'); add('armBL', 'armL'); add('legBU', 'legU'); add('legBL', 'legL');
    add('torso', 'torso');
    add('legAU', 'legU'); add('legAL', 'legL'); add('armAU', 'armU'); add('armAL', 'armL');
    const head = new Phaser.GameObjects.Image(s, 0, 0, 'headSide').setOrigin(0.27, 0.74).setScale(33 / 256);
    this.parts.head = head;
    this.root.add(head);
  }

  setColor(color: number | null) {
    this.color = color;
    // mnożenie barwi tylko biel, więc czerń zostaje czarna, a oczy świecą
    this.parts.head.setTint(color ?? 0xffffff);
    this.scarf.clear();
  }

  reset() {
    this.broken = false;
    this.rope = [];
    this.still = 0;
    this.root.setVisible(true).setAlpha(1);
    for (const p of Object.values(this.parts)) p.setAlpha(1);
  }

  /** x, y = stopy. spin = obrót całego ciała (salto, rolka). */
  update(dt: number, x: number, y: number, facing: number, move: Move, speed: number, spin: number, grounded: boolean, faceFront = false) {
    if (this.broken) return;
    if (move === 'run') this.phase += dt * Math.max(5, speed * 0.045);
    this.still = move === 'idle' ? this.still + dt : 0;
    const target = move === 'run' ? runPose(this.phase) : POSES[move];
    const k = 1 - Math.exp(-dt * (move === 'run' ? 30 : move === 'idle' ? 14 : 24));
    for (const key in target) {
      const q = key as keyof Pose;
      this.pose[q] += (target[q] - this.pose[q]) * k;
    }
    const p = this.pose, breathe = move === 'idle' ? Math.sin(this.still * 3) * 0.05 : 0;
    const sh = { x: Math.sin(p.torso) * L.torso, y: -Math.cos(p.torso) * L.torso - breathe * 10 };
    const low: number[] = [4];

    const put = (name: string, x0: number, y0: number, a: number, len: number) => {
      this.parts[name].setPosition(x0, y0).setRotation(-a);
      const e = { x: x0 + Math.sin(a) * len, y: y0 + Math.cos(a) * len };
      low.push(e.y);
      return e;
    };
    const chain = (n: string, x0: number, y0: number, au: number, al: number, lu: number, ll: number) => {
      const j = put(n + 'U', x0, y0, au, lu);
      put(n + 'L', j.x, j.y, al, ll);
    };
    chain('legB', 0, 0, p.legBU, p.legBL, L.legU, L.legL);
    chain('legA', 0, 0, p.legAU, p.legAL, L.legU, L.legL);
    this.parts.torso.setPosition(sh.x, sh.y).setRotation(p.torso);
    // ramiona wychodzą odrobinę poniżej szyi
    const ax = sh.x - Math.sin(p.torso) * 3, ay = sh.y + Math.cos(p.torso) * 3;
    chain('armB', ax, ay, p.armBU + breathe, p.armBL, L.armU, L.armL);
    chain('armA', ax, ay, p.armAU - breathe, p.armAL, L.armU, L.armL);

    const front = faceFront || this.still > 2.5;
    const head = this.parts.head;
    const key = front ? 'headFront' : 'headSide';
    if (head.texture.key !== key) head.setTexture(key).setOrigin(front ? 0.5 : 0.27, front ? 0.98 : 0.74);
    head.setPosition(sh.x, sh.y - (front ? 1 : 0)).setRotation(front ? 0 : p.head);

    // Najniższy punkt pozy stawiamy na ziemi, więc stopy nigdy nie wiszą
    this.tuck += ((move === 'tuck' ? 1 : 0) - this.tuck) * k;
    const pivot = PIVOT + (PIVOT_TUCK - PIVOT) * this.tuck;
    const shift = pivot - Math.max(...low);
    for (const q of Object.values(this.parts)) { q.y += shift; q.x -= sh.x * 0.45; }
    this.root.setPosition(x, y - (pivot + (grounded ? 0 : 20 * this.tuck)) * this.size).setScale(facing * this.size, this.size).setRotation(spin * facing);
    this.drawScarf(dt, facing);
  }

  private drawScarf(dt: number, facing: number) {
    if (this.color === null) return;
    const h = this.parts.head, z = this.size, r = this.root;
    const lx = h.x * r.scaleX, ly = (h.y + 1) * z, c = Math.cos(r.rotation), s = Math.sin(r.rotation);
    const neck = { x: r.x + lx * c - ly * s, y: r.y + lx * s + ly * c };
    const seg = 7 * z;
    if (!this.rope.length || Math.hypot(this.rope[0].x - neck.x, this.rope[0].y - neck.y) > 90) this.rope = Array.from({ length: 8 }, (_, i) => ({ x: neck.x - facing * i * seg, y: neck.y }));
    this.rope[0] = neck;
    const t = this.s.time.now / 1000;
    for (let i = 1; i < this.rope.length; i++) {
      const p = this.rope[i], q = this.rope[i - 1];
      p.x -= facing * 50 * dt;
      p.y += (55 + Math.sin(t * 9 - i) * 90) * dt;
      const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      p.x = q.x + ((p.x - q.x) / d) * seg; p.y = q.y + ((p.y - q.y) / d) * seg;
    }
    const up: Phaser.Math.Vector2[] = [], dn: Phaser.Math.Vector2[] = [];
    this.rope.forEach((p, i) => { const w = (2.2 + i * 0.5) * z; up.push(new Phaser.Math.Vector2(p.x, p.y - w)); dn.push(new Phaser.Math.Vector2(p.x, p.y + w)); });
    const pts = up.concat(dn.reverse());
    this.scarf.clear().lineStyle(3, 0).strokePoints(pts, true).fillStyle(this.color).fillPoints(pts, true);
  }

  /** Śmierć: ninja rozpada się na kawałki. */
  shatter() {
    this.scarf.clear();
    this.broken = true;
    this.root.setRotation(0);
    for (const p of Object.values(this.parts)) p.v = { x: Phaser.Math.Between(-420, 420), y: Phaser.Math.Between(-620, -120), r: Phaser.Math.FloatBetween(-12, 12) };
  }

  updateShattered(dt: number) {
    if (!this.broken) return;
    for (const p of Object.values(this.parts)) {
      if (!p.v) continue;
      p.v.y += 1300 * dt;
      p.x += p.v.x * dt; p.y += p.v.y * dt; p.rotation += p.v.r * dt;
    }
  }

  /** Smuga po rolce: blaknąca kopia aktualnej pozy. */
  ghost() {
    const c = this.s.add.container(this.root.x, this.root.y).setDepth(this.root.depth - 1).setScale(this.root.scaleX, this.root.scaleY).setRotation(this.root.rotation).setAlpha(0.3);
    for (const p of Object.values(this.parts)) {
      c.add(new Phaser.GameObjects.Image(this.s, p.x, p.y, p.texture.key).setOrigin(p.originX, p.originY).setScale(p.scaleX).setRotation(p.rotation));
    }
    this.s.tweens.add({ targets: c, alpha: 0, duration: 260, onComplete: () => c.destroy() });
  }
}
