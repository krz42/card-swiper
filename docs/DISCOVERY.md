# Discovery: card-swiper — матэматычная гульня-свайпер «так / не»

- Date: 2026-12-05 · Mode: full, **незавершаны** (29 вэб-пошукаў + 6 па GitHub API + npm, ніжэй за мінімум 40;
  праверка старонак з першых рук была заблакаваная сеткай сесіі)
- Idea (verbatim): «Што думаеш, пра гэты праект? Перапісаць на Раст, ці не трэба? Можа на нейкія Гітхаб пэйджс выкаціціць, каб бясплатна круціўся?»
  і далей: «Так, рабі ўсё. Я буду гуляць, пісаць свой фідбэк, пакуль не атрымаем нешта, ва што класна гуляць.»
- Стан праекта: прататып на React + CRA ужо існуе (4 коміты), а не новая ідэя.
- Query log: `discovery-log.md`

## Summary

Жанр «пэўны матэматычны прыклад, адказ праўда/няпраўда на час» шырока заняты. Ён пачаўся з **Freaking Math** (2014) і мае
25+ аналагаў на iOS/Android і ў браўзеры. **Свайп** як увод таксама ёсць: **BrainZap Rush**, **Swipe & Solve Math Puzzle**, «easy!».
**Розныя тыпы пытанняў** (цотнасць, больш/менш, параўнанне двух выразаў) у адной стужцы сустракаюцца толькі паасобку:
пра цотнасць ёсць асобная гульня, правілы асобна ёсць у Rule It Out. Таймер, які **расце за серыі і дае перамогу на максімуме**,
бліжэй за ўсё ў Arithmetica (Poki): там таймер расце, але перамогі няма. Бясплатнага адкрытага вэб-аналага з такім наборам не знайшлося.
Для pet-праекта, мэта якога ў тым, каб гуляць і рабіць самому, рэкамендацыя: **Build with reuse** (працягваць свой код, браць гатовыя бібліятэкі).

## Decomposition

- Data / objects: згенераваныя сцверджанні (`7 × 8 = 54`), пытанні пра вынік (цотны/няцотны, > X, < X), параўнанні двух выразаў.
- Capabilities: адказ свайпам улева/управа; таймер на картку, які скарачаецца за памылкі і расце за серыі; перамога на максімальным таймеры;
  ачкі за хуткасць; бонусы за серыі; бясплатна ў браўзеры на тэлефоне і камп'ютары.
- Audiences → products: казуальныя гульцы → hyper-casual (Freaking Math і клоны); дарослыя, што трэніруюць лік у розуме → brain training
  (Elevate, Lumosity, Math Workout); дзеці і настаўнікі → fact fluency (Prodigy, Boom Cards, plays.org); гульцы ў браўзеры → Poki,
  CrazyGames, itch.io, Yandex/VK Games; распрацоўшчыкі → клоны на GitHub; аўтары квізаў → шаблоны swipe true/false (EdApp, FactFlick).
- Domains: матэматычныя гульні, brain training, адукацыя, вэб-гульні.

## Results

Усе факты пра крамы і парталы — **claimed** (са старонак пошуку). Старонкі App Store, Google Play, Poki, plays.org, itch.io і Product Hunt
з гэтай сесіі недаступныя. README на GitHub прачытаныя (verified).

### Direct (той жа фармат: праўда/няпраўда пра прыклад, на час)

| Candidate | Covers | Gap vs card-swiper | Access | Activity | Found via | Verified? |
| --- | --- | --- | --- | --- | --- | --- |
| Freaking Math / Freaking Math+ | прыклад, праўда/няпраўда, ~1 с на адказ | толькі «ці правільна»; кнопкі, не свайп; няма перамогі | iOS/Android, бясплатна | 2014, класіка жанру | q2, q9 | claimed |
| BrainZap Rush | свайп управа = правільна, улева = не; таймер; +×, ÷ адкрываюцца пазней | толькі «ці правільна»; адна платформа | iOS | новая | q17 | claimed |
| Swipe & Solve Math Puzzle | свайп управа = true, улева = false | тое ж | iOS | новая | q23 | claimed (агрэгатар) |
| «easy!» | свайп true/false: матэматыка, выявы, логіка; 3 с на картку | платная, не толькі матэматыка | iOS, $0.99 | невядома | q23 | claimed |
| True or False Math (Peter Li) | true/false, 1 хвіліна, 4 дзеянні, лідэрборды | кнопкі; фіксаваны час | iOS, бясплатна | невядома | q1, q2 | claimed |
| Truly Deeply Mathy | 15 с, +1 с за правільны адказ | кнопкі | iOS | 2023 | q1 | claimed |
| Endless Math | 10 с на прыклад, TRUE/FALSE | кнопкі | iOS | 2025 | q1 | claimed |
| plays.org Maths True or False | у браўзеры, адна памылка — канец | кнопкі, ±, без серый | вэб, бясплатна з рэкламай | невядома | q24 | claimed |
| Extreme Math True or False | ~1 с на пытанне | кнопкі | iOS | невядома | q6 | claimed |

### Partial

| Candidate | Covers | Gap | Access | Verified? |
| --- | --- | --- | --- | --- |
| Arithmetica (Poki) | таймер расце за хуткія правільныя адказы | выбар адказу, не так/не | вэб, рэклама | claimed |
| Yandex Games, хуткі лік | 30 с, +2 с за правільны адказ, 2 с замарозкі за памылку | выбар з 4 | вэб | claimed |
| Maths Game: Odd-Even | свайп улева = няцотны, управа = цотны | толькі цотнасць | iOS | claimed |
| Rule It Out! | сартаванне лікаў па правіле (больш/менш), бонусы за хуткасць | не прыклады | iOS | claimed |
| Math Slasher (itch.io) | «рассячы правільныя сцверджанні» | іншы ўвод | вэб | claimed |
| Frazy Numbers | «tinder-style» свайп прыкладаў да правільнага адказу, 2 лідэрборды | выбар адказу | невядома | claimed |
| Elevate, Lumosity, Math Effect | true/false міні-гульні сярод іншых | частка вялікай платнай апкі | iOS/Android | claimed |

### Components (code)

| Component | What | Licence | Activity | Reuse for |
| --- | --- | --- | --- | --- |
| oaltena/vuemath | клон Freaking Math на Vue | не пазначана | 2018 | толькі як прыклад |
| miniclassic/freakingmath | Freaking Math на libGDX | не пазначана | 2014 | толькі як прыклад |
| bengibson1951-bit/mathsprint | PWA: True or False 30 с, Quick Pick, Type It; рэкорды на прыладзе; en/sv | не пазначана | 2026-11 | ідэі (рэжымы, працуе афлайн) |
| paulgreg/math-game | React PWA для дзяцей, выкладка на GitHub Pages | MIT | — | прыклад выкладкі |
| @use-gesture/react | жэсты (drag, swipe) для React | MIT | 2024 | свайп на тэлефоне |
| framer-motion / motion | анімацыі для React | MIT | 2026-12 | анімацыя адлёту карткі (неабавязкова) |
| react-tinder-card | гатовая картка-свайпер | MIT | 2023, старая | можна, але дробная залежнасць |
| Vite + GitHub Actions `deploy-pages` | зборка і бясплатны хостынг | MIT | актыўныя | зборка і выкладка |

### Context

- AlternativeTo: 25+ альтэрнатыў Freaking Math (у т.л. адкрытая «Mental Math»).
- Дызайн-дакумент vgwb (IEEDO) «math speed»: +10 с за 5 правільных запар, −3 с за памылку. Падобна да правілаў card-swiper.

## Coverage

- Matrix: 13/45 клетак (en поўна; ru, de, be, pl часткова). Не шукалася: uk, lt; Telegram Mini Apps; VK Games і Yandex Games праз іх пошук.
- Channels unreachable: apps.apple.com, play.google.com, poki.com, plays.org, itch.io, producthunt.com (сетка сесіі не дазваляе).
  Таму **кожны факт пра гатовыя гульні — claimed**. Hugging Face і Zenodo не дачыняюцца да справы (дадзеных няма).
- Snowball hops: 2; насычанасць па відах гульняў дасягнутая, па асобных апках — не (іх сотні).
- Optional note: калі ведаеш гульню, якая падабаецца па адчуванні, назаві, і я параўнаю з ёй.

## What would ours do better?

| Criterion (checkable) | card-swiper (planned) | Freaking Math | BrainZap Rush | Status |
| --- | --- | --- | --- | --- |
| Бясплатна ў браўзеры, без усталявання і рэкламы | так (GitHub Pages) | не (апка, рэклама) | не (iOS) | known |
| Адкрыты код | так | не | не | known |
| Свайп пальцам і мышшу + клавішы | так | не (кнопкі) | свайп | claimed |
| Некалькі тыпаў пытанняў у адной стужцы (цотнасць, больш/менш, параўнанне) | так | не | не | claimed |
| Перамога на максімальным таймеры (а не бясконцая гульня) | так | не | невядома | unknown → /evaluate |
| Беларуская мова інтэрфейсу | магчыма | не | не | claimed |

## Recommendation

- Decision: **Build with reuse**: працягнуць card-swiper, узяць Vite, жэсты (@use-gesture або свой Pointer Events), GitHub Pages.
- Why Adopt/Extend are not enough: гатовыя гульні закрытыя, на iOS або з рэкламай. Іх нельга змяняць пад свой густ, а мэта праекта якраз у тым,
  каб ітэраваць правілы пасля сваіх гульняў. Пашыраць няма чаго: адкрытыя клоны старыя і без ліцэнзіі.
- Abandon alternative (Adopt): калі мэта толькі пагуляць, а не рабіць, хапае BrainZap Rush або Freaking Math.
- Next step: /evaluate можна прапусціць. Розніца ў «адчуванні гульні», і праверыць яе можна толькі сваімі гульнямі,
  а крамы з гэтай сесіі недаступныя. Далей: Definition (`PRODUCT.md`) + `ROADMAP.md` для V1.
- Re-run discovery before: публічным запускам (крамы прыкладанняў, рэклама, плацяжы).
