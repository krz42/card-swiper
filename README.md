# Card Swiper

A yes-or-no card game for the browser, built like a roguelite. Every card asks something: is the sum right, are all the faces
the same, do the dice add up to nine? Swipe right for **yes**, left for **no**, before the line around the card burns down.

Play: https://krz42.github.io/card-swiper/

## How a run goes

- You have three hearts. A mistake or a card that runs out of time breaks one; a beaten boss brings one back.
- A level is ten cards; the first two are shorter. After each one you may choose one of three bonuses, or take a random one unseen. They add up.
- A level without mistakes brings clean bonuses. After any other, chance puts a curse on each of them.
- Every third level a boss changes one rule: the sides swap, the cards spin, only lies count.
- New kinds of cards join the deck as you go, and the time gets shorter.

## Controls

- Phone: drag the card, or tap the buttons
- Desktop: drag with the mouse, or `←` / `→` (also `A` / `D`), `↑` for "maybe" once you have it; `P` pause, `R` start over

The game speaks Belarusian and English. An unfinished run waits for you after a reload.

## Development

```bash
npm install
npm run dev        # local server
npm test           # rules, cards and words
npm run build      # type check and production build into dist/
npm run simulate   # bots play thousands of runs to check the balance
```

- `src/game`: the rules, as a pure reducer (`engine.ts`), so they can be tested and simulated without a browser. Cards, deals and
  bosses are data.
- `src/i18n`: the words, one JSON file per language. The tests check that a language has every key.
- `src/ui`: the drawings, all SVG in code. `src/fx`: background, particles and sound, all made in the browser; there are no media files.

Every push to `master` is tested and deployed to GitHub Pages by `.github/workflows/deploy.yml`.
