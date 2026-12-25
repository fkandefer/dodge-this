export type PerkId = 'jump' | 'roll' | 'speed' | 'magnet' | 'armor' | 'focus' | 'combo' | 'small' | 'luck' | 'blades' | 'counter' | 'glide' | 'salto';

export interface Perk { id: PerkId; name: string; desc: string; max: number; cost?: number }

/** Atuty na jedną rundę. Te z `cost` trzeba najpierw odblokować w sklepie. */
export const PERKS: Perk[] = [
  { id: 'jump', name: 'WIĘCEJ SKOKU', desc: 'Dodatkowy skok\nw powietrzu', max: 2 },
  { id: 'roll', name: 'ZWINNOŚĆ', desc: 'Rolka odnawia się\no 30% szybciej', max: 3 },
  { id: 'speed', name: 'LEKKIE STOPY', desc: 'Biegasz\no 12% szybciej', max: 3 },
  { id: 'magnet', name: 'MAGNES', desc: 'Odłamki same\ndo Ciebie lecą', max: 2 },
  { id: 'armor', name: 'PANCERZ', desc: 'Tarcza teraz i na\npoczątku każdej fali', max: 1 },
  { id: 'focus', name: 'ZIMNA KREW', desc: 'Unik o włos na chwilę\nzwalnia czas', max: 2 },
  { id: 'combo', name: 'DŁUGIE KOMBO', desc: 'Kombo trzyma się\n2 sekundy dłużej', max: 2 },
  { id: 'small', name: 'MAŁY CEL', desc: 'Jesteś o 15%\nmniejszy', max: 2 },
  { id: 'luck', name: 'SZCZĘŚCIE', desc: 'Power-upy pojawiają\nsię dużo częściej', max: 2 },
  { id: 'blades', name: 'SHURIKENY', desc: 'Sam rzucasz gwiazdkami\nw rakiety i piły', max: 3, cost: 60 },
  { id: 'counter', name: 'KONTRA', desc: 'Rolka niszczy to,\nprzez co przelatuje', max: 1, cost: 120 },
  { id: 'glide', name: 'SZYBOWANIE', desc: 'Trzymaj skok,\nżeby opadać powoli', max: 1, cost: 200 },
  { id: 'salto', name: 'SALTO BOMBA', desc: 'Skok w powietrzu\nrozwala wszystko obok', max: 2, cost: 300 },
];

export interface Skin { id: string; name: string; color: number; cost: number }
export const SKINS: Skin[] = [
  { id: 'none', name: 'KLASYK', color: 0xffffff, cost: 0 },
  { id: 'red', name: 'KREW', color: 0xe3182d, cost: 50 },
  { id: 'blue', name: 'LÓD', color: 0x2fe0ff, cost: 150 },
  { id: 'green', name: 'JAD', color: 0x66ff3c, cost: 350 },
  { id: 'gold', name: 'MISTRZ', color: 0xffe14a, cost: 700 },
];
