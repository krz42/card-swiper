# Card Swiper

A fast math game for the browser. Each card shows a sum or a question about it: swipe right for **yes**,
left for **no**, before the clock runs out. Streaks add time; reach the 30-second clock and answer once more to win.

Play: https://krz42.github.io/card-swiper/

## Controls

- Phone: drag the card, or tap **NO** / **YES**
- Desktop: drag with the mouse, or `←` / `→` (also `A` / `D`); `P` pause, `R` restart

## Development

```bash
npm install
npm run dev        # local server
npm test           # rules and question generator
npm run build      # type check and production build into dist/
npm run simulate   # bots play thousands of games to check the balance
```

The rules live in `src/game/engine.ts` as a pure reducer, so they can be tested and simulated without a browser.
Every push to `master` is tested and deployed to GitHub Pages by `.github/workflows/deploy.yml`.
