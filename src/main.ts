import Phaser from 'phaser';
import { H, RENDER_SCALE, W } from './config';
import { Game } from './game';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * RENDER_SCALE,
  height: H * RENDER_SCALE,
  backgroundColor: '#000000',
  antialias: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: Game,
});

// uchwyt do testów, tylko w trybie deweloperskim
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
