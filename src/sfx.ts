/** Dźwięki syntezowane w locie, bez plików audio. */
class Sfx {
  muted = false;
  private ctx?: AudioContext;
  private noiseBuf?: AudioBuffer;

  /** Przed pierwszym kliknięciem przeglądarka blokuje dźwięk, a zakolejkowany wybuchłby naraz. */
  private get silent() { return this.muted || navigator.userActivation?.hasBeenActive === false; }

  private get ac() {
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
  private env(vol: number, dur: number) {
    const a = this.ac, g = a.createGain();
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    g.connect(a.destination);
    return g;
  }
  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number) {
    if (this.silent) return;
    const a = this.ac, o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(to, a.currentTime + dur);
    o.connect(this.env(vol, dur));
    o.start(); o.stop(a.currentTime + dur);
  }
  private noise(from: number, to: number, dur: number, vol: number) {
    if (this.silent) return;
    const a = this.ac;
    if (!this.noiseBuf) {
      this.noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = a.createBufferSource(), f = a.createBiquadFilter();
    n.buffer = this.noiseBuf; f.type = 'lowpass';
    f.frequency.setValueAtTime(from, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(to, a.currentTime + dur);
    n.connect(f).connect(this.env(vol, dur));
    n.start(); n.stop(a.currentTime + dur);
  }

  jump() { this.tone('triangle', 260, 520, 0.12, 0.16); }
  double() { this.tone('triangle', 380, 860, 0.16, 0.16); }
  roll() { this.noise(2600, 300, 0.22, 0.2); }
  slide() { this.noise(1400, 500, 0.3, 0.14); }
  warn() { this.tone('square', 720, 700, 0.07, 0.04); }
  laser() { this.tone('sawtooth', 1300, 90, 0.4, 0.13); this.noise(5000, 400, 0.3, 0.1); }
  boom() { this.noise(1600, 60, 0.45, 0.35); this.tone('sine', 130, 35, 0.35, 0.3); }
  pickup() { this.tone('triangle', 520, 1040, 0.1, 0.16); setTimeout(() => this.tone('triangle', 780, 1560, 0.16, 0.16), 80); }
  near(n: number) { const f = 440 * 2 ** (Math.min(n, 14) / 12); this.tone('square', f, f * 1.5, 0.09, 0.07); }
  shard() { this.tone('triangle', 1250, 1700, 0.06, 0.09); }
  throwBlade() { this.noise(6000, 2500, 0.08, 0.08); }
  bossHit() { this.tone('square', 190, 60, 0.22, 0.16); this.noise(2500, 200, 0.2, 0.2); }
  roar() { this.tone('sawtooth', 75, 38, 0.9, 0.25); this.noise(500, 80, 0.8, 0.25); }
  buy() { this.tone('triangle', 390, 780, 0.12, 0.18); setTimeout(() => this.tone('triangle', 585, 1170, 0.25, 0.18), 100); }
  nope() { this.tone('square', 170, 120, 0.14, 0.08); }
  shieldHit() { this.tone('square', 900, 180, 0.25, 0.1); }
  wave() { this.tone('sawtooth', 110, 220, 0.4, 0.09); }
  death() { this.noise(3000, 50, 0.8, 0.45); this.tone('sawtooth', 420, 40, 0.7, 0.18); }
}
export const sfx = new Sfx();
