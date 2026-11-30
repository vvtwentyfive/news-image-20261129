# The World in One Image — Sunday 29 November 2026

[![make.fun bounty](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129)
![rank](https://make.fun/badge/news-image-20261129/vvtwentyfive/news-image-20261129/rank.svg)
![reward](https://make.fun/badge/news-image-20261129/vvtwentyfive/news-image-20261129/reward.svg)

An original, code-drawn front page summing up world news of **Sunday 29 November 2026** in one 1024×1024 image. Every story below happened or was first reported on 29 Nov 2026. No photographs, no copied artwork, no logos — all illustration and text are rendered procedurally in `main.ts`.

## Stories in the image

**Lead — Politics, Madrid, Spain: Spain swings right.**
The conservative People's Party (PP, 132 seats) and Vox (52 seats) won a combined majority (bloc 186 of 350, above the 176 needed); Prime Minister Pedro Sánchez (PSOE, 116 seats) conceded defeat, ending eight years in power since 2018. Turnout was 79.6%, the highest since 1982.
Sources: Reuters, "Spain's PM Sanchez concedes defeat in election, EFE reports" (29 Nov 2026); The Times live coverage (29 Nov 2026).

**Conflict — Ukraine: 1,246 drones.**
Russia said it shot down 1,246 Ukrainian drones overnight; strikes across Ukraine (Zaporizhzhia, Odesa, Kharkiv) killed at least 10 people.
Sources: CBS News / Euronews / The Hindu reports of 29 Nov 2026 (via One Turn's 29 Nov 2026 day page).

**Economy — Energy: OPEC+ holds.**
At its 29 November ministerial meeting, OPEC+ kept current output targets (through Q1 2027) and postponed 2027 quota decisions to 6 June 2027. Output last month was 27.16 million barrels a day.
Sources: Reuters reports of 29 Nov 2026 (via Gulf Business, Barron's, Asia Today).

**Health — DR Congo: Ebola deaths pass 6,000.**
Government data reported 29 Nov 2026 put deaths at 6,025 with 12,254 confirmed cases across eight provinces in the outbreak declared in May.
Source: Reuters, "Ebola deaths in Congo exceed 6,000, government data shows" (29 Nov 2026).

**Sport — Qatar Grand Prix: Antonelli wins.**
Kimi Antonelli (Mercedes) won the Qatar Grand Prix at Lusail — his 10th victory of the season — by 31.4 seconds over George Russell, over 57 laps.
Sources: Reuters, "Antonelli wins in Qatar as debris dashes Russell's hopes" (29 Nov 2026); Pirelli press release (29 Nov 2026).

**Ticker:** El Niño floods hit Peru and Ecuador (29 Nov reports); "The Hunger Games: Sunrise on the Reaping" took about $83M at the Thanksgiving box office (29 Nov reports).

## How it works

`main.ts` (Node 22, standard library only) draws the whole image procedurally:

- A software rasterizer (rectangles, circles, lines, polygons) renders flat original scenes: a parliament building and ballot box, drones, an oil barrel and pumpjack, a medical shield and suited figure, and a generic race car.
- A hand-built 5×7 bitmap font renders all text in code (masthead date, headlines, seat chart, key numbers).
- A hand-rolled PNG encoder (filter bytes, `zlib.deflateSync`, CRC32) writes a 1024×1024 RGB PNG to `entry.png` in `MAKEFUN_OUTPUT_DIR` (or `/output`).

The program is deterministic (no randomness, no clock in the output): two runs produce byte-identical `entry.png`.

Run locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
