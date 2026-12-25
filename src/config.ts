// Logiczny rozmiar świata; płótno jest większe (RENDER_SCALE), żeby krawędzie były ostre.
export const W = 1280;
export const H = 720;
export const RENDER_SCALE = 1.5;
export const INK = 0x000000;

export interface Platform { x: number; y: number; w: number; h: number; main?: boolean }

/** x,y to lewy górny róg. Na wszystkie platformy można wskoczyć od dołu. */
export const PLATFORMS: Platform[] = [
  { x: 330, y: 480, w: 620, h: 46, main: true },
  { x: 130, y: 370, w: 150, h: 24 },
  { x: 1000, y: 370, w: 150, h: 24 },
  { x: 555, y: 290, w: 170, h: 24 },
];
export const MAIN = PLATFORMS[0];

export const PLAYER = {
  speed: 340, accelGround: 3600, accelAir: 2300,
  gravity: 1750, fastFall: 1800, maxFall: 900,
  jump: 660, doubleJump: 600, jumpCut: 0.45,
  coyote: 0.09, buffer: 0.12,
  slideSpeed: 600, slideTime: 0.42,
  rollSpeed: 600, rollTime: 0.36, rollCooldown: 0.9,
  halfW: 11, standH: 90, crouchH: 32,
};

/** Kolejne fale: co WAVE_TIME sekund zmienia się kolor tła i dochodzą zagrożenia. */
export const WAVE_TIME = 15;
/** Co ile fal pojawia się boss. */
export const BOSS_EVERY = 4;
export const WAVE_COLORS = [0xffc928, 0xff9233, 0xff6b5e, 0xf37bb8, 0xa98bff, 0x5fb8ff, 0x3fd9b0];
