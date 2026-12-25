export type PerkId = 'jump' | 'roll' | 'speed' | 'magnet' | 'armor' | 'focus' | 'combo' | 'small' | 'luck' | 'blades' | 'counter' | 'glide' | 'salto';

export interface Perk { id: PerkId; max: number; cost?: number }

/** Atuty na jedną rundę; nazwy i opisy są w i18n.ts. Te z `cost` trzeba najpierw odblokować w sklepie. */
export const PERKS: Perk[] = [
  { id: 'jump', max: 2 },
  { id: 'roll', max: 3 },
  { id: 'speed', max: 3 },
  { id: 'magnet', max: 2 },
  { id: 'armor', max: 1 },
  { id: 'focus', max: 2 },
  { id: 'combo', max: 2 },
  { id: 'small', max: 2 },
  { id: 'luck', max: 2 },
  { id: 'blades', max: 3, cost: 60 },
  { id: 'counter', max: 1, cost: 120 },
  { id: 'glide', max: 1, cost: 200 },
  { id: 'salto', max: 2, cost: 300 },
];

export interface Skin { id: string; color: number; cost: number }
export const SKINS: Skin[] = [
  { id: 'none', color: 0xffffff, cost: 0 },
  { id: 'red', color: 0xe3182d, cost: 50 },
  { id: 'blue', color: 0x2fe0ff, cost: 150 },
  { id: 'green', color: 0x66ff3c, cost: 350 },
  { id: 'gold', color: 0xffe14a, cost: 700 },
];
