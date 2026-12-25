import Phaser from 'phaser';
import { BOSS_EVERY, H, MAIN, PLATFORMS, RENDER_SCALE, W, WAVE_COLORS, WAVE_TIME } from './config';
import { makeTextures, PolyText, TS } from './art';
import { Bot } from './bot';
import { t, toggleLang } from './i18n';
import { Controls, type Input } from './input';
import { Boss, Director, Laser, Rocket, Saw, type Hazard } from './hazards';
import { Ninja } from './ninja';
import { PERKS, SKINS, type Perk, type PerkId } from './perks';
import { Player, type Box } from './player';
import { emptyRun, Progress } from './progress';
import { sfx } from './sfx';
import { Cards, label, slab } from './ui';

type State = 'menu' | 'play' | 'choice' | 'dead' | 'shop';
type PowerKind = 'shield' | 'slow' | 'blast';
interface Pickup { kind: PowerKind; x: number; y: number; t: number; img: Phaser.GameObjects.Image }

interface Crystal { x: number; y: number; vx: number; vy: number; t: number; img: Phaser.GameObjects.Image }
interface Blade { x: number; y: number; t: number; a: number; target: Hazard; img: Phaser.GameObjects.Image }

const STEP = 1 / 120;
const SLOW_TIME = 4;
const PICKUP_LIFE = 9;
const NEAR = 24; // tyle pikseli od śmierci to jeszcze unik o włos
const COMBO_TIME = 5;
const COMBO_MAX = 5; // najwyższa premia za jeden unik
const IDLE_DEMO = 20; // po tylu sekundach w menu pokaz rusza sam
const LANG = { x: 1090, y: 62, w: 166, h: 38 };
const SHOP = { x: 976, y: 440, w: 280, h: 150 };

export class Game extends Phaser.Scene {
  state: State = 'menu';
  time0 = 0; // czas przetrwania w sekundach
  run = emptyRun();
  progress = new Progress();
  perks: Partial<Record<PerkId, number>> = {};
  boss: Boss | null = null;
  combo = 0;
  player = new Player();
  hazards: Hazard[] = [];
  shield = false;
  slow = 0;

  private controls!: Controls;
  private ninja!: Ninja;
  private director!: Director;
  private pickups: Pickup[] = [];
  private nextPickup = 0;
  private lastPower?: PowerKind;
  private acc = 0;
  private waveT = 0;
  private comboT = 0;
  private focus = 0;
  private bladeT = 0;
  private saltoT = 0;
  private nextCrystal = 0;
  private crystals: Crystal[] = [];
  private blades: Blade[] = [];
  private cards: Cards | null = null;
  private offer: Perk[] = [];
  private demo = false;
  private bot = new Bot();
  private choiceT = 0;
  private demoText!: PolyText;
  private langText!: PolyText;
  private shopFrom: 'menu' | 'dead' = 'menu';
  private wave = 0;
  private stateTime = 0;
  private grace = 0; // chwila nietykalności po utracie tarczy
  private ghostT = 0;
  private paused = false;
  private bgColor = Phaser.Display.Color.IntegerToRGB(WAVE_COLORS[0]);
  private latch = { jump: false, roll: false, slide: false };

  private bg!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Image;
  private bars!: Phaser.GameObjects.Graphics;
  private timer!: PolyText;
  private bestText!: PolyText;
  private title!: PolyText;
  private sub!: PolyText;
  private hint!: Phaser.GameObjects.Text;
  private veil!: Phaser.GameObjects.Rectangle;
  private panels!: Phaser.GameObjects.Graphics;
  private missionText!: Phaser.GameObjects.Text;
  private shopText!: Phaser.GameObjects.Text;
  private missionHead!: PolyText;
  private shopHead!: PolyText;
  private comboText!: PolyText;
  private shardText!: PolyText;

  constructor() { super('game'); }

  preload() {
    this.load.image('headSide', 'assets/head_side.png');
    this.load.image('headFront', 'assets/head_front.png');
  }

  create() {
    makeTextures(this);
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(W / 2, H / 2);

    this.bg = this.add.image(W / 2, H / 2, 'bg').setDepth(0).setTint(WAVE_COLORS[0]);

    PLATFORMS.forEach((p, i) => {
      const inset = p.main ? 40 : 20;
      for (const cx of [p.x + inset, p.x + p.w - inset]) {
        for (let y = p.y - 6; y > -20; y -= 16) this.add.image(cx, y, 'link').setScale(((y / 16) | 0) % 2 ? 0.45 / TS : 1 / TS, 1 / TS).setDepth(5).setAlpha(0.22);
      }
      this.add.image(p.x - 6, p.y, 'plat' + i).setOrigin(0).setScale(1 / TS).setDepth(10);
    });

    this.ninja = new Ninja(this, 40);
    this.ring = this.add.image(0, 0, 'shieldRing').setScale(1 / TS).setDepth(42).setVisible(false);
    this.bars = this.add.graphics().setDepth(100);
    this.timer = new PolyText(this, W / 2, 52, 62).setDepth(100);
    this.bestText = new PolyText(this, W - 28, 36, 24, 0, 1).setDepth(100);
    this.title = new PolyText(this, W / 2, 130, 124).setDepth(101);
    this.sub = new PolyText(this, W / 2, 226, 32).setDepth(101);
    this.hint = this.add.text(W / 2, 640, '', {
      fontFamily: '"Arial Black", Arial, sans-serif', fontSize: '17px', color: '#000', align: 'center', lineSpacing: 7,
    }).setOrigin(0.5).setResolution(3).setDepth(101);

    this.veil = this.add.rectangle(W / 2, H / 2, W + 80, H + 80, 0, 0.45).setDepth(115).setVisible(false);
    this.panels = this.add.graphics().setDepth(100);
    this.missionHead = new PolyText(this, 164, 466, 24, 0xffffff).setDepth(101);
    this.missionText = label(this, 164, 536, 13).setDepth(101);
    this.shopHead = new PolyText(this, SHOP.x + SHOP.w / 2, 466, 24, 0xffffff).setDepth(101);
    this.shopText = label(this, SHOP.x + SHOP.w / 2, 536, 13).setDepth(101);
    this.comboText = new PolyText(this, W / 2, 112, 34).setDepth(100);
    this.add.image(36, 38, 'crystal').setScale(1.1 / TS).setDepth(121);
    this.shardText = new PolyText(this, 58, 38, 30, 0, 0).setDepth(121);

    this.langText = new PolyText(this, LANG.x + LANG.w / 2, LANG.y + LANG.h / 2, 19, 0xffffff).setDepth(101);
    this.demoText = new PolyText(this, W / 2, MAIN.y + 28, 24, 0xffffff).setDepth(101);

    this.controls = new Controls(this);
    this.input.keyboard!.on('keydown-M', () => { sfx.muted = !sfx.muted; });
    this.input.keyboard!.on('keydown-P', () => { if (this.state === 'play') this.setPaused(!this.paused); });
    this.game.events.on(Phaser.Core.Events.BLUR, () => { if (this.state === 'play') this.setPaused(true); });
    this.showMenu();
  }

  /* ---------- Stany ---------- */

  private showMenu() {
    this.state = 'menu';
    this.stateTime = 0;
    this.applySkin();
    this.title.set('DODGE THIS');
    this.sub.setAlpha(1).setScale(1).set(t().start);
    this.demoText.set(t().demo);
    this.hint.setText(t().help);
    this.showPanels(this.progress.data.missions.map((m) => `${this.progress.text(m)}  (${Math.min(m.have, m.goal)}/${m.goal})`));
    slab(this.panels, LANG.x, LANG.y, LANG.w, LANG.h, 0, 9);
    this.langText.set(t().otherLang);
    this.showBest();
  }

  private start(demo = false) {
    this.demo = demo;
    this.bot.reset();
    this.tweens.killTweensOf(this.sub);
    this.sub.setAlpha(1).setScale(1);
    this.demoText.set('');
    this.clearWorld();
    this.player.reset();
    this.ninja.reset();
    this.ninja.size = 1;
    this.applySkin();
    this.director = new Director(this);
    this.state = 'play';
    this.run = emptyRun();
    this.run.runs = 1;
    this.perks = {};
    this.time0 = this.wave = this.waveT = this.acc = this.slow = this.grace = 0;
    this.combo = this.comboT = this.focus = this.bladeT = this.saltoT = 0;
    this.shield = false;
    this.nextPickup = 10;
    this.nextCrystal = 1;
    this.latch = { jump: false, roll: false, slide: false };
    this.title.set('');
    this.sub.set('');
    this.hint.setText(demo ? t().demoHint : '').setY(demo ? 706 : 640);
    this.hidePanels();
  }

  private die() {
    this.state = 'dead';
    this.stateTime = 0;
    this.slow = 0;
    this.combo = 0;
    this.boss?.leave();
    this.boom(this.player.x, this.player.cy, 1.1);
    this.ninja.shatter();
    sfx.death();
    this.shake(0.016, 350);
    this.cameras.main.flash(140, 255, 255, 255);
    this.tweens.killTweensOf(this.sub);
    this.sub.setAlpha(1).setScale(1);
    if (this.demo) { // wynik bota nie rusza rekordu, misji ani odłamków gracza
      this.title.set(t().demoOver);
      this.sub.set(t().wave(this.wave + 1));
      return;
    }
    const before = this.progress.data.best;
    this.run.time = this.time0;
    const { done, bonus } = this.progress.finish(this.run);
    const record = this.time0 > before;
    this.title.set(record ? t().record : t().over);
    this.sub.set(record ? t().again : t().toRecord((before - this.time0).toFixed(1)));
    this.hint.setText(t().overHint(this.run.shards, bonus));
    this.showPanels([
      ...done.map((m) => `✓ ${m}`),
      ...this.progress.data.missions.map((m) => `${this.progress.text(m)}  (${Math.min(m.have, m.goal)}/${m.goal})`),
    ].slice(0, 4));
    if (done.length) sfx.buy();
    this.showBest();
  }

  private showPanels(missions: string[]) {
    const g = this.panels.clear();
    slab(g, 24, 440, 280, 150, 0);
    slab(g, SHOP.x, SHOP.y, SHOP.w, SHOP.h, 0);
    this.missionHead.set(t().missions + ' +' + this.progress.reward);
    this.missionText.setText(missions.join('\n'));
    this.shopHead.set(t().shop);
    const d = this.progress.data;
    const left = [...PERKS.filter((p) => p.cost && !d.perks.includes(p.id)).map((p) => p.cost!), ...SKINS.filter((k) => !d.skins.includes(k.id)).map((k) => k.cost)];
    const cheapest = Math.min(...left);
    this.shopText.setText(t().shopHow + '\n' + (!left.length ? t().shopAll : cheapest <= d.shards ? t().shopCan : t().shopNeed(cheapest - d.shards)));
  }
  private hidePanels() {
    this.panels.clear();
    for (const q of [this.missionHead, this.shopHead, this.langText]) q.set('');
    for (const q of [this.missionText, this.shopText]) q.setText('');
  }

  private applySkin() {
    const k = SKINS.find((q) => q.id === this.progress.data.skin);
    this.ninja.setColor(!k || k.id === 'none' ? null : k.color);
  }

  /* ---------- Sklep ---------- */

  private openShop(sel = 0) {
    if (this.state === 'menu' || this.state === 'dead') this.shopFrom = this.state;
    this.state = 'shop';
    this.cards?.destroy();
    this.hidePanels();
    this.title.set('');
    this.hint.setText('');
    this.sub.set('');
    this.demoText.set('');
    this.veil.setVisible(true).setFillStyle(WAVE_COLORS[0], 0.94);
    const d = this.progress.data, perks = PERKS.filter((p) => p.cost);
    this.cards = new Cards(this, [
      ...perks.map((p) => ({ title: t().perk[p.id][0], desc: t().perk[p.id][1], icon: 'ic-' + p.id, foot: d.perks.includes(p.id) ? t().inPool : t().price(p.cost!), dim: !d.perks.includes(p.id) && d.shards < p.cost! })),
      ...SKINS.map((k) => ({ title: t().skin[k.id], desc: '', icon: 'headSkin', tint: k.color, foot: d.skin === k.id ? t().worn : d.skins.includes(k.id) ? t().wear : t().price(k.cost), dim: !d.skins.includes(k.id) && d.shards < k.cost })),
      { title: t().back, desc: 'ESC', foot: '' },
    ], [4, 5, 1], 215, 158, 84, sel);
  }

  private shopStep(dt: number) {
    if (this.controls.back) return this.toMenu();
    const i = this.cards!.step(dt, this.controls);
    if (i < 0) return;
    const d = this.progress.data, perks = PERKS.filter((p) => p.cost);
    if (i === perks.length + SKINS.length) return this.toMenu();
    const pay = (cost: number) => { if (d.shards < cost) { sfx.nope(); return false; } d.shards -= cost; sfx.buy(); return true; };
    if (i < perks.length) {
      if (d.perks.includes(perks[i].id) || !pay(perks[i].cost!)) return;
      d.perks.push(perks[i].id);
    } else {
      const k = SKINS[i - perks.length];
      if (!d.skins.includes(k.id)) { if (!pay(k.cost)) return; d.skins.push(k.id); }
      d.skin = k.id;
    }
    this.progress.save();
    this.openShop(i);
  }

  private toMenu() {
    this.demo = false;
    this.shield = false;
    this.slow = 0;
    this.tweens.killTweensOf(this.sub);
    this.hint.setY(640);
    this.cards?.destroy();
    this.cards = null;
    this.veil.setVisible(false);
    this.clearWorld();
    this.player.reset();
    this.ninja.reset();
    this.ninja.size = 1;
    this.wave = 0;
    this.showMenu();
  }

  /* ---------- Fale i atuty ---------- */

  private endWave() {
    for (const h of [...this.hazards]) this.wreck(h);
    this.hazards = [];
    this.boss = null;
    this.wave++;
    this.waveT = 0;
    this.run.wave = this.wave + 1;
    sfx.wave();
    const pool = PERKS.filter((p) => (!p.cost || this.demo || this.progress.data.perks.includes(p.id)) && this.lvl(p.id) < p.max);
    this.offer = Phaser.Utils.Array.Shuffle(pool).slice(0, 3);
    if (!this.offer.length) { this.gain(20); return this.beginWave(); }
    this.state = 'choice';
    this.choiceT = 0;
    this.veil.setVisible(true).setFillStyle(0, 0.25);
    this.sub.setAlpha(1).setScale(1).set(t().pick);
    this.cards = new Cards(this, this.offer.map((p) => ({ title: t().perk[p.id][0], desc: t().perk[p.id][1], icon: 'ic-' + p.id, foot: p.max > 1 ? t().level(this.lvl(p.id) + 1, p.max) : '' })),
      [this.offer.length], 250, 270, 255, this.offer.length === 3 ? 1 : 0);
  }

  private choiceStep(dt: number) {
    let i: number;
    if (this.demo) {
      this.choiceT += dt;
      const want = this.bot.pickPerk(this.offer);
      if (this.choiceT > 0.7) this.cards!.highlight(want);
      i = this.choiceT > 1.5 ? want : -1;
    } else i = this.cards!.step(dt, this.controls);
    if (i < 0) return;
    this.cards!.destroy();
    this.cards = null;
    this.veil.setVisible(false);
    this.addPerk(this.offer[i].id);
    sfx.pickup();
    this.state = 'play';
    this.beginWave();
  }

  private beginWave() {
    this.grace = 0.8;
    if (this.lvl('armor')) this.shield = true;
    const boss = (this.wave + 1) % BOSS_EVERY === 0;
    if (boss) { this.boss = new Boss(this, (this.wave + 1) / BOSS_EVERY); this.hazards.push(this.boss); }
    this.sub.set(boss ? t().boss : t().wave(this.wave + 1)).setAlpha(1).setScale(1.5);
    this.tweens.killTweensOf(this.sub);
    this.tweens.add({ targets: this.sub, scale: 1, duration: 200, ease: 'Back.out' });
    this.tweens.add({ targets: this.sub, alpha: 0, delay: boss ? 2600 : 1100, duration: 300, onComplete: () => { this.sub.setAlpha(1); if (this.state === 'play' && !this.paused) this.sub.set(''); } });
  }

  lvl(id: PerkId) { return this.perks[id] ?? 0; }

  addPerk(id: PerkId) {
    this.perks[id] = this.lvl(id) + 1;
    const m = this.player.mods;
    m.airJumps = 1 + this.lvl('jump');
    m.rollCd = 0.7 ** this.lvl('roll');
    m.speed = 1 + 0.12 * this.lvl('speed');
    m.size = this.ninja.size = 0.85 ** this.lvl('small');
    m.glide = this.lvl('glide') > 0;
    if (id === 'armor') this.shield = true;
  }

  private setPaused(v: boolean) {
    this.paused = v;
    this.tweens.killTweensOf(this.sub);
    this.sub.setAlpha(1).setScale(1);
    this.title.set(v ? t().paused : '');
    this.sub.set(v ? t().resume : '');
  }

  private showBest() { const b = this.progress.data.best; this.bestText.set(b ? t().best + b.toFixed(1) : ''); }

  private clearWorld() {
    this.hazards.forEach((h) => h.destroy());
    this.hazards = [];
    this.boss = null;
    for (const list of [this.pickups, this.crystals, this.blades]) { list.forEach((p) => p.img.destroy()); list.length = 0; }
  }

  /* ---------- Pętla ---------- */

  update(_: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.05);
    const input = this.controls.read();
    if (this.paused) { if (this.controls.confirm || this.controls.tap) this.setPaused(false); return; }
    this.stateTime += dt;

    this.controls.showTouch(this.state === 'play' && !this.demo);
    if (this.demo && this.controls.any) this.toMenu();
    else if (this.state === 'choice') this.choiceStep(dt);
    else if (this.state === 'shop') this.shopStep(dt);
    else if (this.state !== 'play') {
      const c = this.controls, tap = c.tap, ready = this.stateTime > 0.45;
      const onShop = !!tap && tap.x > SHOP.x && tap.x < SHOP.x + SHOP.w && tap.y > SHOP.y && tap.y < SHOP.y + SHOP.h;
      const onDemo = !!tap && Math.abs(tap.x - W / 2) < 170 && Math.abs(tap.y - MAIN.y - 28) < 34;
      const onLang = !!tap && tap.x > LANG.x - 10 && tap.x < W && tap.y > LANG.y - 10 && tap.y < LANG.y + LANG.h + 14;
      if (this.state === 'menu' && (c.lang || onLang)) { toggleLang(); this.showMenu(); }
      else if (this.state === 'menu' && ready && (c.demo || onDemo || this.stateTime > IDLE_DEMO)) this.start(true);
      else if (this.demo && this.stateTime > 3) this.start(true);
      else if (ready && (c.enter || onShop)) this.openShop();
      else if (ready && (c.confirm || tap)) this.start();
      else if (this.state === 'dead') {
        this.ninja.updateShattered(dt);
        this.stepHazards(dt);
      }
    } else {
      this.acc += dt;
      // przy >120 Hz klatka może nie mieć kroku fizyki, więc wciśnięcia czekają na najbliższy
      const l = this.latch;
      l.jump ||= input.jump; l.roll ||= input.roll; l.slide ||= input.slide;
      while (this.acc >= STEP && this.state === 'play') {
        this.acc -= STEP;
        this.tick(STEP, { ...input, ...l });
        l.jump = l.roll = l.slide = false;
      }
    }
    this.render(dt);
  }

  private tick(dt: number, input: Input) {
    const p = this.player;
    if (this.demo) input = this.bot.input(dt, { player: p, hazards: this.hazards, boss: this.boss, crystals: this.crystals, pickups: this.pickups, grace: this.grace, slowLeft: Math.max(this.slow, this.focus), time: this.time0 });
    this.time0 += dt;
    this.slow = Math.max(0, this.slow - dt);
    this.grace = Math.max(0, this.grace - dt);
    this.focus = Math.max(0, this.focus - dt);
    const hdt = this.slow > 0 || this.focus > 0 ? dt * 0.4 : dt;

    p.step(dt, input);
    this.playerFx();
    this.director.step(hdt, this.time0, p, this.hazards, !!this.boss);
    this.stepHazards(hdt);
    this.stepPickups(dt);
    this.stepCrystals(dt);
    this.stepBlades(dt);

    if (p.y > H + 90) {
      if (!this.shield) return this.die();
      this.breakShield();
      p.launch(1180);
    }
    const box = p.box;
    this.stepNear(box, dt);
    if (!p.invulnerable && this.grace <= 0) {
      const hit = this.hazards.find((h) => !h.dead && h.hits(box));
      if (hit) {
        if (!this.shield) return this.die();
        this.breakShield();
        hit.scored = true;
        if (hit instanceof Rocket || hit instanceof Saw) hit.blow();
      }
    }

    if (this.boss) {
      for (const h of this.hazards) if (h instanceof Rocket && h.active && Math.hypot(h.x - this.boss.x, h.y - this.boss.y) < 74) { h.blow(); this.boss.damage(1); }
      if (this.boss.dead) {
        if (this.boss.beaten) { this.run.boss++; this.gain(25); this.float(this.boss.x, this.boss.y, '+25', 46); }
        this.endWave();
      }
    } else {
      this.waveT += dt;
      if (this.waveT >= WAVE_TIME) this.endWave();
    }
  }

  /** Zniszczenie przez gracza: nie liczy się jako unik. */
  private wreck(h: Hazard) { h.scored = true; h.blow(); }

  /* ---------- Uniki o włos i kombo ---------- */

  private stepNear(box: Box, dt: number) {
    const p = this.player;
    const wide = { l: box.l - NEAR, r: box.r + NEAR, t: box.t - NEAR, b: box.b + NEAR };
    for (const h of this.hazards) {
      if (h.dead) continue;
      if (h.hits(wide)) {
        // nietykalność po tarczy nie nabija kombo, rolka tak
        if (this.grace <= 0) h.grazed = true;
        if (p.invulnerable && !h.rolled && !(h instanceof Boss) && h.hits(box)) {
          h.rolled = true;
          this.run.rolled++;
          if (this.lvl('counter') && !(h instanceof Laser)) { this.near(h); this.wreck(h); }
        }
      } else if (h.grazed && !h.scored) this.near(h);
    }
    if (this.combo > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
  }

  private near(h: Hazard) {
    h.scored = true;
    this.run.near++;
    this.combo++;
    this.run.combo = Math.max(this.run.combo, this.combo);
    this.comboT = this.comboMax;
    const n = Math.min(COMBO_MAX, this.combo);
    this.gain(n);
    sfx.near(this.combo);
    this.float(this.player.x, this.player.cy - 66, t().near + n, 20 + n);
    if (this.lvl('focus')) this.focus = 0.35 * this.lvl('focus');
  }
  private get comboMax() { return COMBO_TIME + 2 * this.lvl('combo'); }

  gain(n: number) { this.run.shards += n; }

  private float(x: number, y: number, text: string, size: number) {
    const t = new PolyText(this, Phaser.Math.Clamp(x, 110, W - 110), Math.max(40, y), size).setDepth(60).set(text).setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 130, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: t.y - 46, alpha: 0, delay: 380, duration: 380, onComplete: () => t.destroy() });
  }

  /* ---------- Odłamki i shurikeny ---------- */

  private stepCrystals(dt: number) {
    const p = this.player;
    this.nextCrystal -= dt;
    if (this.nextCrystal <= 0) {
      this.nextCrystal = Phaser.Math.FloatBetween(1.6, 2.6);
      if (this.crystals.length < 5) {
        const q = Phaser.Utils.Array.GetRandom(PLATFORMS);
        const x = Phaser.Math.Between(q.x + 10, q.x + q.w - 10), y = q.y - Phaser.Math.Between(26, 150);
        this.crystals.push({ x, y, vx: 0, vy: 0, t: 0, img: this.add.image(x, y, 'crystal').setDepth(19).setScale(0) });
      }
    }
    const reach = 130 * this.lvl('magnet');
    this.crystals = this.crystals.filter((c) => {
      c.t += dt;
      const dx = p.x - c.x, dy = p.cy - c.y, d = Math.hypot(dx, dy) || 1;
      if (d < reach) { c.x += (dx / d) * 520 * dt; c.y += (dy / d) * 520 * dt; }
      if (Math.abs(dx) < 26 && Math.abs(dy) < 54) {
        this.gain(1);
        if (this.combo) this.comboT = this.comboMax; // odłamki podtrzymują kombo
        sfx.shard();
        this.shards(c.x, c.y, 4, 'shardW');
        c.img.destroy();
        return false;
      }
      if (c.t > 9) { c.img.destroy(); return false; }
      c.img.setPosition(c.x, c.y + Math.sin(c.t * 4) * 4).setScale(Math.min(1, c.t * 6) / TS).setAlpha(c.t > 7 && Math.floor(c.t * 9) % 2 ? 0.35 : 1);
      return true;
    });
  }

  private stepBlades(dt: number) {
    const p = this.player, n = this.lvl('blades');
    this.bladeT -= dt;
    this.saltoT = Math.max(0, this.saltoT - dt);
    if (n && this.bladeT <= 0) {
      let best: Hazard | null = null, bestD = 460;
      for (const h of this.hazards) {
        if (!((h instanceof Rocket || h instanceof Saw) && h.active) && !(h instanceof Boss)) continue;
        const d = Math.hypot(h.x - p.x, h.y - p.cy);
        if (d < bestD) { bestD = d; best = h; }
      }
      if (best) {
        this.bladeT = [0, 4.5, 3.3, 2.4][n];
        sfx.throwBlade();
        this.blades.push({ x: p.x, y: p.cy, t: 0, a: 0, target: best, img: this.add.image(p.x, p.cy, 'shuriken').setScale(1 / TS).setDepth(39) });
      }
    }
    this.blades = this.blades.filter((b) => {
      b.t += dt;
      const h = b.target as Rocket | Saw | Boss;
      if (!h.dead) {
        b.a = Math.atan2(h.y - b.y, h.x - b.x);
        if (Math.hypot(h.x - b.x, h.y - b.y) < (h instanceof Boss ? 60 : 26)) {
          if (h instanceof Boss) h.damage(1); else this.wreck(h);
          b.t = 9;
        }
      }
      b.x += Math.cos(b.a) * 820 * dt; b.y += Math.sin(b.a) * 820 * dt;
      b.img.setPosition(b.x, b.y).setRotation(b.t * 25);
      return b.t < 1.5 || (b.img.destroy(), false);
    });
  }

  private stepHazards(dt: number) {
    for (const h of this.hazards) if (!h.dead) h.step(dt, this.player);
    // zniknęło samo (laser zgasł, rakieta rozbiła się obok), a było blisko: to też unik
    if (this.state === 'play') for (const h of this.hazards) if (h.dead && h.grazed && !h.scored) this.near(h);
    this.hazards = this.hazards.filter((h) => !h.dead);
  }

  private breakShield() {
    this.shield = false;
    this.grace = 1;
    sfx.shieldHit();
    this.shake(0.007, 160);
    this.shards(this.player.x, this.player.cy, 14, 'shardW');
  }

  /* ---------- Power-upy ---------- */

  private stepPickups(dt: number) {
    const p = this.player;
    this.nextPickup -= dt;
    if (this.nextPickup <= 0 && this.pickups.length < 2) {
      this.nextPickup = Phaser.Math.FloatBetween(10, 14) * 0.6 ** this.lvl('luck');
      const kinds = (['shield', 'slow', 'blast'] as PowerKind[]).filter((k) => k !== this.lastPower && !(k === 'shield' && this.shield));
      this.spawnPickup(Phaser.Utils.Array.GetRandom(kinds));
    }
    for (const u of this.pickups) {
      u.t += dt;
      u.img.y = u.y + Math.sin(u.t * 3.5) * 5;
      u.img.rotation = Math.sin(u.t * 2.2) * 0.12;
      const left = PICKUP_LIFE - u.t;
      u.img.setScale(Math.min(1, u.t * 6) / TS).setAlpha(left < 2.5 && Math.floor(u.t * 9) % 2 ? 0.35 : 1);
      if (Math.abs(p.x - u.x) < 36 && Math.abs(p.cy - u.y) < 56) { this.collect(u); u.t = Infinity; }
    }
    this.pickups = this.pickups.filter((u) => u.t < PICKUP_LIFE || (u.img.destroy(), false));
  }

  spawnPickup(kind: PowerKind) {
    this.lastPower = kind;
    // z dala od gracza, żeby trzeba było zaryzykować
    const free = PLATFORMS.filter((q) => !this.pickups.some((u) => u.x > q.x && u.x < q.x + q.w && Math.abs(u.y + 40 - q.y) < 2));
    const far = free.filter((q) => Math.abs(q.x + q.w / 2 - this.player.x) > 130 || Math.abs(q.y - this.player.y) > 60);
    const q = Phaser.Utils.Array.GetRandom(far.length ? far : free);
    const x = Phaser.Math.Between(q.x + 40, q.x + q.w - 40), y = q.y - 40;
    this.pickups.push({ kind, x, y, t: 0, img: this.add.image(x, y, 'pu-' + kind).setDepth(20).setScale(0) });
  }

  private collect(u: Pickup) {
    sfx.pickup();
    this.shards(u.x, u.y, 10, 'shardW');
    if (u.kind === 'shield') this.shield = true;
    if (u.kind === 'slow') this.slow = SLOW_TIME;
    if (u.kind === 'blast') {
      this.boom(u.x, u.y, 2.6);
      this.shake(0.012, 300);
      this.hazards.forEach((h) => this.wreck(h));
    }
  }

  /* ---------- Efekty ---------- */

  shake(power: number, ms: number) { this.cameras.main.shake(ms, power); }

  puff(x: number, y: number) {
    const i = this.add.image(x, y, 'shard').setScale(0.7 / TS).setDepth(27).setAlpha(0.5).setRotation(Math.random() * 6);
    this.tweens.add({ targets: i, alpha: 0, scale: 0.2 / TS, duration: 380, onComplete: () => i.destroy() });
  }

  shards(x: number, y: number, n: number, key = 'shard') {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(40, 130);
      const i = this.add.image(x, y, key).setScale(Phaser.Math.FloatBetween(0.5, 1.3) / TS).setDepth(50).setRotation(a);
      this.tweens.add({ targets: i, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, rotation: a + 5, alpha: 0, duration: Phaser.Math.Between(280, 560), ease: 'Quad.out', onComplete: () => i.destroy() });
    }
  }

  boom(x: number, y: number, size: number) {
    sfx.boom();
    const i = this.add.image(x, y, 'boom').setScale((size * 0.3) / TS).setDepth(51).setRotation(Math.random() * 6);
    this.tweens.add({ targets: i, scale: size / TS, duration: 110, ease: 'Quad.out' });
    this.tweens.add({ targets: i, alpha: 0, scale: (size * 0.7) / TS, delay: 110, duration: 170, onComplete: () => i.destroy() });
    this.shards(x, y, Math.round(8 + size * 6));
  }

  private playerFx() {
    const p = this.player;
    for (const e of p.events) {
      if (e === 'jump') sfx.jump();
      if (e === 'double') { sfx.double(); this.shards(p.x, p.y - 6, 5); this.saltoBomb(); }
      if (e === 'roll') { sfx.roll(); this.ghostT = 0; }
      if (e === 'slide') sfx.slide();
      if (e === 'land') { this.puff(p.x - 10, p.y - 3); this.puff(p.x + 10, p.y - 3); }
    }
    p.events.length = 0;
  }

  private saltoBomb() {
    const n = this.lvl('salto'), p = this.player;
    if (!n || this.saltoT > 0) return;
    this.saltoT = 2.5;
    const r = 90 + 45 * n;
    this.boom(p.x, p.cy, r / 70);
    for (const h of this.hazards) if ((h instanceof Rocket || h instanceof Saw || h instanceof Boss) && Math.hypot(h.x - p.x, h.y - p.cy) < r + (h instanceof Boss ? 50 : 15)) {
      if (h instanceof Boss) h.damage(1); else this.wreck(h);
    }
  }

  private render(dt: number) {
    const p = this.player;
    const target = Phaser.Display.Color.IntegerToRGB(WAVE_COLORS[(this.state === 'menu' ? 0 : this.wave) % WAVE_COLORS.length]);
    const c = this.bgColor, k = Math.min(1, dt * 2.5);
    c.r += (target.r - c.r) * k; c.g += (target.g - c.g) * k; c.b += (target.b - c.b) * k;
    this.bg.setTint(this.slow > 0 ? 0xffffff : Phaser.Display.Color.GetColor(c.r, c.g, c.b));

    if (this.state !== 'dead' && !(this.state === 'shop' && this.shopFrom === 'dead')) {
      this.ninja.update(this.state === 'choice' ? 0 : dt, p.x, p.y, p.facing, p.move, Math.abs(p.vx), p.spin, p.grounded, this.state === 'menu');
      this.ninja.root.setAlpha(this.grace > 0 && Math.floor(this.grace * 14) % 2 ? 0.35 : 1);
      if (this.state === 'play' && (p.roll > 0 || p.slide > 0)) {
        this.ghostT -= dt;
        if (this.ghostT <= 0) { this.ghostT = 0.045; this.ninja.ghost(); }
      }
    }
    for (const h of this.hazards) if (h instanceof Laser) h.render();

    this.ring.setVisible(this.shield && (this.state === 'play' || this.state === 'choice')).setPosition(p.x, p.cy);
    this.ring.rotation += dt * 1.5;

    const g = this.bars.clear();
    if (this.state === 'play') {
      // pasek odnowienia rolki pod stopami, znika gdy gotowa
      if (p.rollCd > 0) {
        const u = 1 - p.rollCd / p.rollCdMax;
        g.fillStyle(0xffffff).fillRect(p.x - 20, p.y + 8, 40 * u, 4);
      }
      if (this.slow > 0) {
        const w = 260 * (this.slow / SLOW_TIME);
        g.fillStyle(0).fillRect(W / 2 - w / 2, 84, w, 6);
      }
    }
    const playing = this.state === 'play', combo = playing && this.combo > 0;
    this.comboText.set(combo ? 'X' + this.combo : '').setScale(1 + Math.max(0, this.comboT - this.comboMax + 0.15) * 3);
    if (combo) { const w = 90 * (this.comboT / this.comboMax); g.fillStyle(0).fillRect(W / 2 - w / 2, 134, w, 5); }
    if (this.boss && playing) {
      slab(g, W / 2 - 160, 664, 320, 26, 0, 8);
      slab(g, W / 2 - 154, 669, Math.max(12, 308 * (this.boss.hp / this.boss.maxHp)), 16, 0xffffff, 5);
    }
    const veiled = this.state === 'choice';
    this.shardText.set(String(playing || this.demo || this.state === 'choice' ? this.run.shards : this.progress.data.shards)).recolor(veiled ? 0xffffff : 0);
    this.timer.set(this.state === 'menu' || this.state === 'shop' ? '' : this.time0.toFixed(1));
    // po śmierci tytuł zajmuje górę, więc wynik ląduje na platformie
    const dead = this.state === 'dead';
    this.timer.setPosition(W / 2, dead ? MAIN.y + 34 : 52).setScale(dead ? 0.8 : 1).recolor(dead ? 0xffffff : 0);
  }
}
