import { H, MAIN, PLATFORMS, W } from './config';
import { Boss, Laser, Rocket, Saw, type Hazard } from './hazards';
import type { Input } from './input';
import type { PerkId } from './perks';
import { Player, type Box } from './player';

/*
 * Bot pokazowy. Kilkanaście razy na sekundę symuluje ~200 krótkich planów ruchu na kopii
 * gracza i zagrożeń (ta sama fizyka co w grze) i wykonuje najlepszy.
 * Nie oszukuje: widzi tylko to, co jest już na planszy razem z ostrzeżeniami.
 * Myli się jak człowiek (HUMAN), żeby pokaz kiedyś się kończył.
 */
interface Plan { x1: number; x2: number; sw: number; jumps: number[]; hold: number; roll: number; down: [number, number] }
interface Spot { x: number; y: number }
export interface World {
  player: Player; hazards: Hazard[]; boss: Boss | null;
  crystals: Spot[]; pickups: Spot[];
  time: number;
  grace: number; slowLeft: number;
}

const HORIZON = 1.15, DT = 1 / 60, REPLAN = 1 / 15, NEVER = 99;
const NEAR = 24;

/** Ludzkie błędy; rosną od zera sekund do `tired`. Wyzerowane szanse = bot niemal nie do pokonania. */
export const HUMAN = {
  misjudge: [0.05, 0.5], // szansa, że źle oceni odległość od danego zagrożenia
  lapse: [0.004, 0.03], // szansa na zagapienie się przy każdym planowaniu
  lapseTime: 0.4,
  tired: 100,
};

type Move = Omit<Plan, 'x1' | 'x2' | 'sw'>;
const mv = (o: Partial<Move>): Move => ({ jumps: [], hold: NEVER, roll: NEVER, down: [NEVER, NEVER], ...o });
const MOVES: Move[] = [
  mv({}),
  mv({ jumps: [0] }), mv({ jumps: [0.12] }), mv({ jumps: [0.28] }), mv({ jumps: [0.5] }),
  mv({ jumps: [0], hold: 0.07 }),
  mv({ jumps: [0, 0.25] }), mv({ jumps: [0, 0.45] }), mv({ jumps: [0.15, 0.5] }),
  mv({ roll: 0 }), mv({ roll: 0.12 }), mv({ roll: 0.3 }), mv({ jumps: [0], roll: 0.3 }),
  mv({ down: [0, 0.5] }), mv({ down: [0.2, 0.75] }), mv({ down: [0, NEVER] }),
  mv({ down: [0, 0.12], jumps: [0.03] }), // zejście z małej platformy albo skok ze ślizgu
];
const PLANS: Plan[] = [];
for (const m of MOVES) for (const x1 of [0, -1, 1]) for (const x2 of [0, -1, 1]) for (const sw of x1 === x2 ? [NEVER] : [0.16, 0.42]) PLANS.push({ ...m, x1, x2, sw });

const crossed = (T: number, a: number, b: number) => T >= a && T < b;

function inputAt(p: Plan, a: number, b: number, out: Input) {
  out.x = a < p.sw ? p.x1 : p.x2;
  out.down = a >= p.down[0] && a < p.down[1];
  out.slide = crossed(p.down[0], a, b);
  out.jump = p.jumps.some((T) => crossed(T, a, b));
  out.jumpHeld = a < p.hold;
  out.roll = crossed(p.roll, a, b);
  return out;
}
const blank = (): Input => ({ x: 0, down: false, jump: false, jumpHeld: false, roll: false, slide: false });

const PERK_ORDER: PerkId[] = ['armor', 'small', 'blades', 'counter', 'jump', 'salto', 'focus', 'roll', 'luck', 'speed', 'magnet', 'combo', 'glide'];

export class Bot {
  private plan: Plan = PLANS[0];
  private t = 0;
  private lapse = 0;
  /** Zapas odległości (px), jaki bot widzi przy każdym zagrożeniu; ujemny = pomyłka. */
  private margins = new WeakMap<Hazard, number>();
  private ghost = new Player();
  private sim = blank();
  private out = blank();

  reset() { this.plan = PLANS[0]; this.t = NEVER; this.lapse = 0; }

  pickPerk(offer: { id: PerkId }[]) {
    return offer.reduce((best, p, i) => (PERK_ORDER.indexOf(p.id) < PERK_ORDER.indexOf(offer[best].id) ? i : best), 0);
  }

  input(dt: number, w: World): Input {
    this.lapse -= dt;
    if (this.t >= REPLAN && this.lapse <= 0) {
      const k = Math.min(1, w.time / HUMAN.tired), chance = ([a, b]: number[]) => Math.random() < a + (b - a) * k;
      for (const h of w.hazards) if (!this.margins.has(h)) this.margins.set(h, !(h instanceof Boss) && chance(HUMAN.misjudge) ? -9 - Math.random() * 9 : 4);
      if (chance(HUMAN.lapse)) this.lapse = HUMAN.lapseTime; // ten plan pociągnie dłużej, bez poprawek
      // dotychczasowy plan też startuje, z małą premią, żeby bot się nie miotał
      const s = this.t, old = this.plan, shift = (T: number) => (T === NEVER ? NEVER : T - s);
      const keep: Plan = { ...old, x1: s < old.sw ? old.x1 : old.x2, sw: shift(old.sw), jumps: old.jumps.map(shift), hold: shift(old.hold), roll: shift(old.roll), down: [shift(old.down[0]), shift(old.down[1])] };
      let best = keep, bestScore = this.score(keep, w) + 6;
      for (const p of PLANS) {
        const v = this.score(p, w);
        if (v > bestScore) { bestScore = v; best = p; }
      }
      this.plan = best;
      this.t = 0;
    }
    inputAt(this.plan, this.t, this.t + dt, this.out);
    this.t += dt;
    return this.out;
  }

  private score(plan: Plan, w: World): number {
    const p = this.ghost.copyFrom(w.player);
    const hz = w.hazards.map((h) => h.clone());
    const margins = w.hazards.map((h) => this.margins.get(h) ?? 4);
    const boss = hz.find((h) => h instanceof Boss) as Boss | undefined;
    const got = new Set<Spot>();
    const wide: Box = { l: 0, r: 0, t: 0, b: 0 }, tight: Box = { l: 0, r: 0, t: 0, b: 0 };
    let v = 0;

    for (let t = 0; t < HORIZON; t += DT) {
      p.step(DT, inputAt(plan, t, t + DT, this.sim));
      for (const e of p.events) v -= e === 'roll' ? 9 : e === 'double' ? 3 : e === 'jump' ? 1.5 : 0;
      p.events.length = 0;
      if (p.y > H + 60) return -10000 + t * 3000 + v;
      const hdt = t < w.slowLeft ? DT * 0.4 : DT;
      const b = p.box, safe = p.invulnerable || t < w.grace;
      wide.l = b.l - NEAR; wide.r = b.r + NEAR; wide.t = b.t - NEAR; wide.b = b.b + NEAR;
      for (let i = 0; i < hz.length; i++) {
        const h = hz[i], m = margins[i];
        if (h.dead) continue;
        if (h.move(hdt, p)) { h.dead = true; if (h instanceof Rocket) v += 12; continue; }
        if (boss && h instanceof Rocket && h.active && Math.hypot(h.x - boss.x, h.y - boss.y) < 74) { h.dead = true; v += 70; continue; }
        tight.l = b.l - m; tight.r = b.r + m; tight.t = b.t - m; tight.b = b.b + m;
        if (!safe && h.hits(tight)) return -10000 + t * 3000 + v;
        if (!h.scored && !h.grazed && t >= w.grace && h.hits(wide)) { h.grazed = true; v += 10; }
      }
      for (const [list, prize] of [[w.crystals, 26], [w.pickups, 90]] as const) for (const c of list) {
        if (!got.has(c) && Math.abs(p.x - c.x) < 26 && Math.abs(p.cy - c.y) < 50) { got.add(c); v += prize - t * 8; }
      }
    }

    // Gdzie kończymy: nad przepaścią źle, blisko nagród i z dala od nadlatujących rzeczy dobrze
    const over = PLATFORMS.some((q) => p.x > q.x && p.x < q.x + q.w && p.y <= q.y + 1);
    if (!over) v -= 220 + Math.max(0, p.y - MAIN.y) * 1.5;
    if (p.y > MAIN.y + 5) v -= 250;
    v -= Math.abs(p.x - W / 2) * 0.03;
    if (p.rollCd <= 0) v += 6;
    let pull = 0;
    for (const [list, k] of [[w.crystals, 34], [w.pickups, 80]] as const) for (const c of list) {
      if (!got.has(c)) pull = Math.max(pull, k * Math.max(0, 1 - Math.hypot(p.x - c.x, p.cy - c.y) / 700));
    }
    v += pull;
    for (const h of hz) {
      if (h.dead || h instanceof Laser) continue;
      const q = h as Rocket | Saw | Boss, d = Math.hypot(q.x - p.x, q.y - p.cy), r = h instanceof Boss ? 260 : 150;
      if (d < r) v -= (1 - d / r) * 45;
    }
    return v;
  }
}
