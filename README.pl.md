[English](README.md) | **Polski**

# Dodge This

Ninja na platformie zawieszonej w powietrzu. Ze wszystkich stron lecą rakiety, piły i lasery. Wytrzymaj jak najdłużej.

### [▶ Zagraj w przeglądarce](https://fkandefer.github.io/dodge-this/)

![Rozgrywka: ninja unika rakiet i pił, wybiera atut i pokonuje bossa](docs/gameplay.gif)

*Na nagraniu gra bot pokazowy. Wciśnij **B** w menu, żeby zobaczyć go na żywo.*

## Na czym to polega

- **Uniki o włos.** Przepuść zagrożenie tuż obok siebie, żeby nabić kombo i zdobyć odłamki. Zbieranie odłamków podtrzymuje kombo.
- **Atuty.** Przetrwaj 15-sekundową falę i wybierz 1 z 3 atutów na resztę rundy. Jest ich 13, większość ma kilka poziomów.
- **Boss.** Co czwartą falę pojawia się wielka głowa. Naprowadź na nią rakiety.
- **Power-upy.** Tarcza, spowolnienie czasu i wybuch czyszczący planszę.
- **Misje i sklep.** Odłamki zostają między rundami i odblokowują nowe atuty oraz kolory ninja.

## Sterowanie

| Ruch | Klawiatura | Pad |
| --- | --- | --- |
| Bieg | ← → lub A D | Lewa gałka |
| Skok, drugi w powietrzu | Spacja, ↑ lub W | A |
| Ślizg, przytrzymany: kucanie | ↓ lub S | Gałka w dół |
| Rolka z chwilową nietykalnością | Shift, X lub K | B lub X |
| Zejście z małej platformy | ↓ + skok | Gałka w dół + A |

**P** pauza, **M** dźwięk, **L** język (w menu), **Enter** sklep, **B** pokaz bota. Na ekranach dotykowych pojawiają się przyciski.

Gra domyślnie jest po angielsku. Język zmienisz w menu klawiszem **L** albo przyciskiem w prawym górnym rogu.

## Uruchomienie u siebie

Potrzebny jest [Node.js](https://nodejs.org) 22.12 lub nowszy.

```bash
git clone https://github.com/fkandefer/dodge-this.git
cd dodge-this
npm install
npm run dev
```

`npm run build` tworzy gotową grę w `dist/`. Każdy push na `phaser` publikuje ją na GitHub Pages.

## Od środka

Gra powstała w [Phaserze 3](https://phaser.io), TypeScripcie i Vite. Głowy ninja są wycięte z oryginalnych rysunków z folderu [`art/`](art). Cała reszta, razem z literami i dźwiękami, powstaje w kodzie w tym samym stylu.

| Plik | Co robi |
| --- | --- |
| `src/config.ts` | Platformy, prędkości, kolory fal |
| `src/hazards.ts` | Rakiety, piły, lasery, boss i trudność |
| `src/player.ts` | Fizyka ruchu |
| `src/ninja.ts` | Szkielet i pozy |
| `src/bot.ts` | Bot pokazowy: 15 razy na sekundę symuluje ok. 200 planów i myli się jak człowiek |
| `src/perks.ts`, `src/progress.ts` | Atuty, ceny, misje, zapis postępu |
| `src/i18n.ts` | Teksty po angielsku i polsku |
| `src/art.ts` | Wszystkie rysowane grafiki i litery |
| `src/game.ts` | Pętla gry, kombo, menu |

Pierwsza wersja, zrobiona w Unity w 2019 roku, jest na gałęzi [`master`](https://github.com/fkandefer/dodge-this/tree/master).
