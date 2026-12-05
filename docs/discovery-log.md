# Discovery log: card-swiper

Date: 2026-12-05 · Mode: full, incomplete (29 web queries + 6 GitHub API queries + npm; below the 40-query minimum,
and first-hand checks were blocked by the session's network policy, see Coverage in `DISCOVERY.md`).

## Decomposition (written before searching)

- Objects: a generated arithmetic statement (`7 × 8 = 54`) or a question about the result (odd/even, greater/less than X,
  comparison of two expressions); the answer is yes/no.
- Capabilities: yes/no by swipe (left/right, Tinder-style); per-card timer that shrinks on mistakes and grows on streaks;
  a win condition (reach the maximum timer); score by speed; streak bonuses; free in the browser on phone and desktop.
- Audiences → products: casual players → hyper-casual math games (Freaking Math and clones); adults training mental math →
  brain-training apps (Elevate, Lumosity, Math Workout); kids and teachers → fact-fluency games (Prodigy, Boom Cards, plays.org);
  web-game players → portals (Poki, CrazyGames, itch.io, Yandex Games, VK Games); developers → open-source clones on GitHub;
  quiz makers → swipe true/false quiz templates (EdApp "Swipe it Right", FactFlick).
- Languages: en, ru, be, pl, de.

## Matrix

| Facet \ language | en | ru | be | pl | de |
| --- | --- | --- | --- | --- | --- |
| math true/false + timer | 6 ✓ | 3 ✓ | 1 – | 1 – | 1 ✓ |
| swipe mechanic + math | 5 ✓ | 1 – | – | – | (in de query) – |
| mixed rules (odd/even, greater) | 1 ✓ | – | – | – | – |
| audience: brain training | 2 ✓ | – | – | – | – |
| audience: classroom | 1 ✓ | – | – | – | – |
| audience: web portals | 2 ✓ | 1 ✓ | – | – | – |
| audience: open source | 2 web + 6 GitHub ✓ | – | – | – | – |
| community (Reddit, Telegram) | 1 – | 1 – | – | – | – |
| components (swipe libraries) | npm ✓ | – | – | – | – |

## Queries

| # | Channel | Query | Result |
| --- | --- | --- | --- |
| 1 | web en | math game swipe true or false equations timer | Endless Math, Truly Deeply Mathy, True or False Math, MathReality (tilt), Sporcle quizzes, SwipeRight (other format) |
| 2 | web en | "Freaking Math" game true false | Freaking Math+ (iOS), Kids True False Maths, Extreme Math True or False |
| 3 | web en | site:github.com freaking math clone html5 | RPM Rapid Plus Math, SpeedMath, Freaky Math (CodeCanyon, paid) |
| 4 | web en | tinder style swipe quiz math true false browser game | Frazy Numbers (Product Hunt), FactFlick, Swipe Quiz (trivia), EdApp template |
| 5 | web en | brain training app "is the answer even" "true or false" mental arithmetic speed | Math Flash, many brain-training apps; true/false format is common |
| 6 | web ru | математическая игра верно неверно свайп пример на время | Экстремальная математика правда или ложь, Yandex Games speed-count (+2 s per right answer), Найди ошибку |
| 7 | web pl | gra matematyczna prawda fałsz na czas przesuń | nothing relevant (general quiz app) |
| 8 | web en | site:play.google.com math true or false swipe game | MathMe (feed swipe), MathSwipe: Brain Challenge (title only), MathSprint |
| 9 | GitHub API | freaking math | miniclassic/freakingmath (libGDX, 2014), oaltena/vuemath (Vue clone), trungdq88/FreakingMathAndroid (MIT) |
| 10 | GitHub API | true false math game | noise |
| 11 | GitHub API | math swipe game | Maths-Infinity, constant-train, swipe-maths, math-swipe, MathSlash |
| 12 | GitHub API | swipe math | nothing new |
| 13 | GitHub API | math tinder | TinderMath (2018, no description) |
| 14 | GitHub API | mental math true false | Mental-Math-React, mathsprint (PWA, true/false 30 s), MathQuiz |
| 15 | web en | itch.io math true or false swipe game html5 | Math Slasher, Math Reverse, Mathemaplex, Odd or Even |
| 16 | web en | "Frazy Numbers" swipe equations | Product Hunt post only; SwipeSum, Number Swipe (other formats) |
| 17 | web en | MathSwipe brain challenge game true false equations swipe left right | BrainZap Rush (iOS: swipe right = correct, left = wrong, timer) |
| 18 | web be | матэматычная гульня праўда ці не прыклады на час | nothing in Belarusian |
| 19 | web en | math game "odd or even" "greater than" true false mixed rule swipe timer streak bonus | Rule It Out! (iOS, rule sorting), Maths Game: Odd-Even (swipe parity), a design doc with +10 s for 5 in a row |
| 20 | web en | free browser game mental math right or wrong timer gets shorter crazygames OR poki | Arithmetica (Poki, timer grows on fast right answers), One Plus Two, Math Duck |
| 21 | npm | react-tinder-card, @use-gesture/react, framer-motion | all MIT; react-tinder-card last published 2023 |
| 22 | web en | site:reddit.com freaking math game true false similar games | AlternativeTo lists 25+ alternatives to Freaking Math; no Reddit hits |
| 23 | web en | "swipe right" "swipe left" true false math equation game app | "easy!" (iOS, swipe true/false, $0.99), Swipe & Solve Math Puzzle (iOS, swipe right = true) |
| 24 | web en | classroom math true or false fluency game online free teachers timed equations | plays.org Maths True or False (one mistake = over), Prodigy, Boom Cards |
| 25 | web ru | "Безумная математика" OR "Freaking Math" игра верно неверно за секунду | same ru apps; VK Math Blitz |
| 26 | web en | math swipe game PWA open source github pages true false equations | paulgreg/math-game (React PWA), carton/tica-math, craftingweb/mathdash (correct/incorrect) |
| 27 | web en | Math Workout Lumosity Elevate "true or false" arithmetic speed game | Elevate has true/false minigames; Math Effect (5 s per equation) |
| 28 | web ru | site:t.me математика свайп игра верно неверно | nothing relevant |
| 29 | web de | Mathe Spiel richtig oder falsch wischen Zeit Kopfrechnen App | Wahr oder Falsch Mathematik, Mathe-Kaiser lite |

## First-hand checks

Agent fetch of 10 candidate pages (App Store, Poki, plays.org, itch.io, Product Hunt, Google Play): all failed,
hosts not allowed by the session network policy. GitHub raw READMEs were readable (vuemath, freakingmath, Mental-Math-React, mathsprint).

## Saturation

Hop 1 → hop 2 (AlternativeTo list, "easy!", Swipe & Solve, BrainZap Rush) added more apps of the same kind and no new kind.
Round 3 (de, classroom, brain training) added nothing new. Saturated for "what kinds exist"; not exhaustive for individual apps.
