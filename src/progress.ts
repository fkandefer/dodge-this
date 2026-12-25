import type { PerkId } from './perks';

/** Liczniki jednej rundy; z nich rozliczane są misje. */
export interface RunStats { time: number; near: number; combo: number; shards: number; rolled: number; crashed: number; boss: number; runs: number; wave: number }
export const emptyRun = (): RunStats => ({ time: 0, near: 0, combo: 0, shards: 0, rolled: 0, crashed: 0, boss: 0, runs: 0, wave: 1 });

interface MissionDef { stat: keyof RunStats; total: boolean; base: number; grow: number; text: (n: number) => string }
const MISSIONS: Record<string, MissionDef> = {
  time: { stat: 'time', total: false, base: 25, grow: 12, text: (n) => `Przetrwaj ${n} s` },
  near: { stat: 'near', total: false, base: 4, grow: 3, text: (n) => `Uniki o włos w rundzie: ${n}` },
  combo: { stat: 'combo', total: false, base: 3, grow: 1, text: (n) => `Zrób kombo x${n}` },
  wave: { stat: 'wave', total: false, base: 3, grow: 1, text: (n) => `Dojdź do fali ${n}` },
  shards: { stat: 'shards', total: true, base: 40, grow: 30, text: (n) => `Zbierz odłamki: ${n}` },
  rolled: { stat: 'rolled', total: true, base: 4, grow: 3, text: (n) => `Rolki przez zagrożenie: ${n}` },
  crashed: { stat: 'crashed', total: true, base: 6, grow: 5, text: (n) => `Rozbij rakiety o platformy: ${n}` },
  runs: { stat: 'runs', total: true, base: 4, grow: 2, text: (n) => `Zagraj rundy: ${n}` },
  boss: { stat: 'boss', total: true, base: 1, grow: 1, text: (n) => `Pokonaj bossa: ${n}` },
};
export interface Mission { id: string; goal: number; have: number }

interface Save { best: number; shards: number; perks: PerkId[]; skins: string[]; skin: string; missions: Mission[]; levels: Record<string, number>; done: number }
const KEY = 'dodge-this.save', OLD_BEST = 'dodge-this.best';

export class Progress {
  data: Save = { best: 0, shards: 0, perks: [], skins: ['none'], skin: 'none', missions: [], levels: {}, done: 0 };

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) Object.assign(this.data, JSON.parse(raw));
      else this.data.best = Number(localStorage.getItem(OLD_BEST)) || 0;
    } catch { /* tryb prywatny albo uszkodzony zapis: zaczynamy od zera */ }
    this.data.missions = this.data.missions.filter((m) => MISSIONS[m.id]);
    for (const id of ['near', 'time', 'runs']) if (this.data.missions.length < 3) this.add(id);
    while (this.data.missions.length < 3) this.addRandom();
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* jw. */ } }

  text(m: Mission) { return MISSIONS[m.id].text(m.goal); }
  get reward() { return 15 + Math.min(35, this.data.done * 2); }

  private add(id: string) {
    if (this.data.missions.some((m) => m.id === id)) return;
    const d = MISSIONS[id];
    this.data.missions.push({ id, goal: d.base + d.grow * (this.data.levels[id] ?? 0), have: 0 });
  }
  private addRandom(except?: string) {
    const ids = Object.keys(MISSIONS).filter((id) => id !== except && !this.data.missions.some((m) => m.id === id));
    this.add(ids[Math.floor(Math.random() * ids.length)]);
  }

  /** Rozlicza rundę. Zwraca opisy ukończonych misji i zarobek z nich. */
  finish(run: RunStats) {
    const d = this.data, done: string[] = [];
    let bonus = 0;
    d.best = Math.max(d.best, run.time);
    for (const m of [...d.missions]) {
      const def = MISSIONS[m.id], v = Math.floor(run[def.stat]);
      m.have = def.total ? m.have + v : Math.max(m.have, v);
      if (m.have < m.goal) continue;
      done.push(this.text(m));
      bonus += this.reward;
      d.done++;
      d.levels[m.id] = (d.levels[m.id] ?? 0) + 1;
      d.missions.splice(d.missions.indexOf(m), 1);
      this.addRandom(m.id);
    }
    d.shards += run.shards + bonus;
    this.save();
    return { done, bonus };
  }
}
