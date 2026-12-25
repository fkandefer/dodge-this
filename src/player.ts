import { MAIN, PLATFORMS, PLAYER as P, W } from './config';
import type { Input } from './input';
import type { Move } from './ninja';

export type PlayerEvent = 'jump' | 'double' | 'land' | 'slide' | 'roll';
export interface Box { l: number; r: number; t: number; b: number }

/** Sama fizyka gracza, bez rysowania. x,y = środek stóp. */
export class Player {
  x = 0; y = 0; vx = 0; vy = 0;
  facing = 1;
  grounded = true;
  spin = 0;
  slide = 0; roll = 0; rollCd = 0;
  events: PlayerEvent[] = [];
  /** Zmieniane przez atuty. */
  mods = { airJumps: 1, rollCd: 1, speed: 1, size: 1, glide: false };
  rollCdMax = 1;
  private crouching = false;
  private airJumps = 1;
  private canAirRoll = true;
  private flipping = 0;
  private coyote = 0;
  private buffer = 0;
  private drop = 0;
  private cuttable = false;

  constructor() { this.reset(); }

  reset() {
    Object.assign(this, { x: W / 2, y: MAIN.y, vx: 0, vy: 0, facing: 1, grounded: true, spin: 0, slide: 0, roll: 0, rollCd: 0, crouching: false, airJumps: 1, mods: { airJumps: 1, rollCd: 1, speed: 1, size: 1, glide: false }, canAirRoll: true, flipping: 0, coyote: 0, buffer: 0, drop: 0, cuttable: false });
    this.events = [];
  }

  copyFrom(o: Player) { Object.assign(this, o); this.events = []; return this; }

  get invulnerable() { return this.roll > 0; }
  get low() { return this.slide > 0 || this.crouching; }

  get box(): Box {
    const k = this.mods.size, h = (this.low ? P.crouchH : P.standH) * k;
    // w salcie ciało jest zwinięte, więc trafić je trudniej
    const lift = this.flipping > 0 ? 14 * k : 0;
    return { l: this.x - P.halfW * k, r: this.x + P.halfW * k, t: this.y - h + lift, b: this.y - 2 - lift };
  }
  get cy() { return this.y - (this.low ? 16 : 45) * this.mods.size; }

  get move(): Move {
    if (this.roll > 0 || this.flipping > 0) return 'tuck';
    if (this.slide > 0) return 'slide';
    if (!this.grounded) return this.vy < 60 ? 'rise' : 'fall';
    if (this.crouching) return 'crouch';
    return Math.abs(this.vx) > 40 ? 'run' : 'idle';
  }

  /** Odbicie w górę: tarcza ratuje przed przepaścią. */
  launch(v: number) { this.vy = -v; this.grounded = false; this.airJumps = this.mods.airJumps; this.canAirRoll = true; this.cuttable = false; }

  step(dt: number, i: Input) {
    const ax = i.x;
    this.rollCd = Math.max(0, this.rollCd - dt);
    this.drop = Math.max(0, this.drop - dt);
    this.buffer = i.jump ? P.buffer : Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);

    if (i.roll && this.roll <= 0 && this.rollCd <= 0 && (this.grounded || this.canAirRoll)) {
      if (ax) this.facing = Math.sign(ax);
      if (!this.grounded) this.canAirRoll = false;
      this.roll = P.rollTime; this.rollCd = this.rollCdMax = P.rollCooldown * this.mods.rollCd + P.rollTime;
      this.slide = 0; this.flipping = 0; this.spin = 0; this.vy = 0;
      this.events.push('roll');
    }

    if (this.roll > 0) {
      this.roll -= dt;
      this.vx = this.facing * P.rollSpeed;
      this.spin = (1 - Math.max(0, this.roll) / P.rollTime) * Math.PI * 2;
      if (this.roll <= 0) { this.spin = 0; this.vx = this.facing * P.speed; }
    } else {
      if (i.slide && this.grounded && this.slide <= 0) {
        if (ax) this.facing = Math.sign(ax);
        if (ax || Math.abs(this.vx) > 80) {
          this.slide = P.slideTime;
          this.vx = this.facing * P.slideSpeed;
          this.events.push('slide');
        }
      }
      if (!this.grounded) this.slide = 0;
      if (this.slide > 0) {
        this.slide -= dt;
        this.vx -= Math.sign(this.vx) * 520 * dt;
      } else {
        this.crouching = this.grounded && i.down;
        const target = this.crouching ? 0 : ax * P.speed * this.mods.speed;
        const acc = (this.grounded ? P.accelGround : P.accelAir) * dt;
        this.vx += Math.max(-acc, Math.min(acc, target - this.vx));
        if (ax && !this.crouching) this.facing = Math.sign(ax);
      }
    }

    if (this.buffer > 0 && this.roll <= 0) {
      const onSmall = this.grounded && this.y < MAIN.y - 1;
      if (i.down && onSmall) {
        this.drop = 0.18; this.grounded = false; this.coyote = 0; this.buffer = 0; this.crouching = false; this.slide = 0;
      } else if (this.coyote > 0) {
        this.vy = -P.jump; this.jumped(); this.events.push('jump');
      } else if (this.airJumps > 0) {
        this.airJumps--;
        this.vy = -P.doubleJump; this.jumped(); this.flipping = 0.42; this.events.push('double');
      }
    }
    if (this.cuttable && !i.jumpHeld && this.vy < 0) { this.vy *= P.jumpCut; this.cuttable = false; }
    if (this.flipping > 0) {
      this.flipping -= dt;
      this.spin = this.flipping > 0 ? (1 - this.flipping / 0.42) * Math.PI * 2 : 0;
    }

    if (!this.grounded && this.roll <= 0) this.vy += (P.gravity + (i.down ? P.fastFall : 0)) * dt;
    const gliding = this.mods.glide && i.jumpHeld && !i.down;
    this.vy = Math.min(this.vy, gliding ? 130 : P.maxFall);

    const feet = this.y;
    this.x = Math.max(16, Math.min(W - 16, this.x + this.vx * dt));
    this.y += this.vy * dt;

    const was = this.grounded;
    this.grounded = false;
    if (this.vy >= 0 && this.drop <= 0) {
      for (const p of PLATFORMS) {
        if (feet <= p.y + 0.01 && this.y >= p.y - 0.01 && this.x > p.x - 8 && this.x < p.x + p.w + 8) {
          this.y = p.y; this.vy = 0; this.grounded = true;
          this.airJumps = this.mods.airJumps; this.canAirRoll = true;
          if (this.flipping > 0) { this.flipping = 0; this.spin = 0; }
          if (!was) this.events.push('land');
          break;
        }
      }
    }
    if (!this.grounded) this.crouching = false;
  }

  private jumped() {
    this.buffer = 0; this.coyote = 0; this.grounded = false; this.cuttable = true;
    this.slide = 0; this.crouching = false;
  }
}
