# Dodge This

Ninja na platformie zawieszonej w powietrzu. Ze wszystkich stron lecą rakiety, piły i lasery. Wygrywa ten, kto wytrzyma dłużej.

**Zagraj: https://fkandefer.github.io/dodge-this/**

```
npm install
npm run dev      # gra z podglądem zmian na żywo
npm run build    # gotowa wersja w dist/
```

| Ruch | Klawiatura | Pad |
| --- | --- | --- |
| bieg | ← → / A D | lewa gałka |
| skok, drugi w powietrzu | spacja / ↑ / W | A |
| ślizg, przytrzymane: kucanie | ↓ / S | gałka w dół |
| rolka z nietykalnością | Shift / X / K | B / X |
| zejście z małej platformy | ↓ + skok | gałka w dół + A |

P: pauza, M: dźwięk, B w menu: pokaz bota. Na telefonie pojawiają się przyciski na ekranie.

## Co trzyma przy grze

- **Uniki o włos** nabijają kombo i dają odłamki. Zbieranie odłamków podtrzymuje kombo.
- **Fala trwa 15 s**, po niej wybierasz 1 z 3 atutów na resztę rundy.
- **Co czwartą falę boss**: naprowadź na niego rakiety.
- **Misje i sklep** (Enter): nowe atuty do puli i kolory ninja. Zapis w `localStorage`.

## Gdzie co jest

- `src/config.ts`: platformy, prędkości, skoki, kolory fal
- `src/hazards.ts`: rakiety, piły, lasery, boss; klasa `Director` steruje trudnością
- `src/perks.ts`: atuty, skórki i ich ceny
- `src/progress.ts`: misje i zapis postępu
- `src/ui.ts`: karty wyboru i panele
- `src/bot.ts`: bot pokazowy, planuje ruch przez symulację
- `src/player.ts`: fizyka ruchu
- `src/ninja.ts`: szkielet i pozy
- `src/art.ts`: rysowanie wszystkich grafik i liter
- `src/game.ts`: pętla gry, power-upy, efekty, menu
- `art/`: oryginalne rysunki
