import Phaser from 'phaser';
import { H, RENDER_SCALE, W } from './config';
import { PolyText } from './art';

export interface Input { x: number; down: boolean; jump: boolean; jumpHeld: boolean; roll: boolean; slide: boolean }

const BUTTONS = [
  { id: 'left', x: 85, y: H - 85, r: 62, rot: Math.PI },
  { id: 'right', x: 225, y: H - 85, r: 62, rot: 0 },
  { id: 'jump', x: W - 85, y: H - 95, r: 66, rot: -Math.PI / 2 },
  { id: 'slide', x: W - 225, y: H - 75, r: 54, rot: Math.PI / 2 },
  { id: 'roll', x: W - 95, y: H - 230, r: 50, rot: NaN },
] as const;

/** Klawiatura, pad i dotyk sprowadzone do jednego stanu na klatkę. */
export class Controls {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private prev = { jump: false, roll: false, down: false };
  private touchUi: Phaser.GameObjects.Container;
  confirm = false;
  enter = false;
  back = false;
  demo = false;
  lang = false;
  /** Cokolwiek wciśnięte: przerywa pokaz. */
  any = false;
  digit = 0;
  nav = { x: 0, y: 0 };
  /** Świeże dotknięcie lub kliknięcie, we współrzędnych świata. */
  tap: { x: number; y: number } | null = null;
  private touched = false;
  private fresh: { x: number; y: number } | null = null;
  private prevUi = { lang: true, demo: true, ok: true, enter: true, back: true, x: 0, y: 0 };

  constructor(private s: Phaser.Scene) {
    this.keys = s.input.keyboard!.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,SHIFT,X,K,ENTER,R,ESC,ONE,TWO,THREE,B,L') as typeof this.keys;
    s.input.addPointer(3);
    // zdarzenie zamiast odpytywania: szybkie stuknięcie potrafi zmieścić się między klatkami
    s.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.fresh = { x: p.x / RENDER_SCALE, y: p.y / RENDER_SCALE }; });
    this.touchUi = s.add.container(0, 0).setDepth(110).setAlpha(0.35).setVisible(false);
    for (const b of BUTTONS) {
      const g = s.add.graphics().setPosition(b.x, b.y);
      const oct = Array.from({ length: 8 }, (_, i) => new Phaser.Math.Vector2(Math.cos((i + 0.5) * Math.PI / 4) * b.r, Math.sin((i + 0.5) * Math.PI / 4) * b.r));
      g.fillStyle(0).fillPoints(oct, true);
      this.touchUi.add(g);
      if (Number.isNaN(b.rot)) this.touchUi.add(new PolyText(s, b.x, b.y, 38, 0xffffff).set('R'));
      else {
        const v = [0, 2.3, -2.3].map((a) => new Phaser.Math.Vector2(Math.cos(a + b.rot) * 24, Math.sin(a + b.rot) * 24));
        g.fillStyle(0xffffff).fillPoints(v, true);
      }
    }
  }

  read(): Input {
    const k = this.keys, touch = new Set<string>();
    for (const p of this.s.input.manager.pointers) {
      if (!p.isDown) continue;
      if (p.wasTouch) this.touched = true;
      for (const b of BUTTONS) if (Math.hypot(p.x / RENDER_SCALE - b.x, p.y / RENDER_SCALE - b.y) < b.r * 1.2) touch.add(b.id);
    }
    const pads = navigator.getGamepads?.() ?? [];
    const pad = [...pads].find((p) => p?.connected && p.mapping === 'standard');
    const btn = (n: number) => !!pad?.buttons[n]?.pressed;
    const sx = pad?.axes[0] ?? 0, sy = pad?.axes[1] ?? 0;

    const left = k.LEFT.isDown || k.A.isDown || touch.has('left') || btn(14) || sx < -0.35;
    const right = k.RIGHT.isDown || k.D.isDown || touch.has('right') || btn(15) || sx > 0.35;
    const down = k.DOWN.isDown || k.S.isDown || touch.has('slide') || btn(13) || sy > 0.55;
    const jump = k.UP.isDown || k.W.isDown || k.SPACE.isDown || touch.has('jump') || btn(0);
    const roll = k.SHIFT.isDown || k.X.isDown || k.K.isDown || touch.has('roll') || btn(1) || btn(2);
    const out: Input = {
      x: +right - +left, down, jumpHeld: jump,
      jump: jump && !this.prev.jump, roll: roll && !this.prev.roll, slide: down && !this.prev.down,
    };
    const u = this.prevUi, x = out.x, y = +down - +(k.UP.isDown || k.W.isDown || btn(12) || sy < -0.55);
    const ok = k.SPACE.isDown || k.R.isDown || btn(0) || btn(9);
    const enter = k.ENTER.isDown || btn(3), back = k.ESC.isDown || btn(1);
    this.confirm = ok && !u.ok;
    this.enter = enter && !u.enter;
    this.back = back && !u.back;
    this.tap = this.fresh;
    this.fresh = null;
    this.nav = { x: x !== u.x ? x : 0, y: y !== u.y ? y : 0 };
    this.digit = [k.ONE, k.TWO, k.THREE].findIndex((q) => q.isDown) + 1;
    const demo = k.B.isDown;
    const lang = k.L.isDown;
    this.demo = demo && !u.demo;
    this.lang = lang && !u.lang;
    this.any = this.confirm || this.enter || this.back || this.demo || !!this.tap || !!this.nav.x || !!this.nav.y || out.roll;
    this.prevUi = { lang, demo, ok, enter, back, x, y };
    this.prev = { jump, roll, down };
    return out;
  }

  showTouch(on: boolean) { this.touchUi.setVisible(on && this.touched); }
}
