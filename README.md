**English** | [Polski](README.pl.md)

# Dodge This

A ninja on a platform hanging in mid-air. Rockets, saws and lasers come from every side. Last as long as you can.

### [▶ Play in your browser](https://fkandefer.github.io/dodge-this/)

![Gameplay: the ninja dodges rockets and saws, picks a perk and beats the boss](docs/gameplay.gif)

*The demo bot playing. Press **B** in the menu to watch it live.*

## How it works

- **Close calls.** Let a hazard pass right next to you to build a combo and earn shards. Collecting shards keeps the combo alive.
- **Perks.** Survive a 15-second wave, then pick 1 of 3 perks for the rest of the run. There are 13, and most can be levelled up.
- **Boss.** Every fourth wave a giant head shows up. Lure its rockets back into it.
- **Power-ups.** A shield, slow motion and a blast that clears the screen.
- **Missions and shop.** Shards carry over between runs and unlock new perks and ninja colors.

## Controls

| Move | Keyboard | Gamepad |
| --- | --- | --- |
| Run | ← → or A D | Left stick |
| Jump, again in mid-air | Space, ↑ or W | A |
| Slide, hold to crouch | ↓ or S | Stick down |
| Roll, briefly invulnerable | Shift, X or K | B or X |
| Drop from a small platform | ↓ + jump | Stick down + A |

**P** pause, **M** sound, **L** language (in the menu), **Enter** shop, **B** demo bot. On-screen buttons appear on touch devices.

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/fkandefer/dodge-this.git
cd dodge-this
npm install
npm run dev
```

`npm run build` puts the finished game in `dist/`. Every push to `phaser` publishes it to GitHub Pages.

## Under the hood

Built with [Phaser 3](https://phaser.io), TypeScript and Vite. The ninja's heads are cut from the original drawings in [`art/`](art). Everything else, including the lettering and sound effects, is generated in code to match them.

| File | What it does |
| --- | --- |
| `src/config.ts` | Platforms, speeds, wave colors |
| `src/hazards.ts` | Rockets, saws, lasers, the boss and difficulty |
| `src/player.ts` | Movement physics |
| `src/ninja.ts` | Skeleton and poses |
| `src/bot.ts` | Demo bot: simulates about 200 plans, 15 times a second, and makes human mistakes |
| `src/perks.ts`, `src/progress.ts` | Perks, prices, missions, saved progress |
| `src/i18n.ts` | English and Polish texts |
| `src/art.ts` | All drawn graphics and lettering |
| `src/game.ts` | Game loop, combo, menus |

The first version, made in Unity in 2019, is on the [`master`](https://github.com/fkandefer/dodge-this/tree/master) branch.
