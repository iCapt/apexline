# APEXLINE — Number Ledger (M-21) — v2

Title (written LAST from the verified build):
**APEXLINE — 10 cars, 3 laps: 3 tracks, 26 corners, 3 setups, 10 feats**

Run seed: **20261203** (all 4 shots). One seed; counts, track and weather
identical in every shot. The cover and end shots are staged from two
drives of that seed, but both use the push-mode lap 1 (50.80s), so the
cover BEST and the end lap 1 agree — the v1 hold/push variance is gone.
Title numbers are identical in every shot: zero contradictions.

| Title number | Meaning | Visible in | Verified by |
|---|---|---|---|
| 10 cars | Player + 9 AI (car table) | Shot 1: 10 cars mid-race, badges 1–10. Shot 2: roster of 10 | CARS.length = 10, distinct colors + names; probe P4 PASS |
| 3 laps | LAP 1/3, 2/3, 3/3 | Shot 1: "LAP 2/3". Shot 4: per-lap chart, 3 rows | LAPS = 3; staged race lapTimes length 3; probe P2 PASS |
| 3 tracks | Crescent Loop + Needle Circuit + Gale Ring (one data table, one renderer) | Shot 2: picker lists all 3 by name + km + corners; footer "3 TRACKS". Track-map captures show Needle + Gale as distinct loops | TRACKS.length = 3; probe P1 PASS (all 3 closed loops) + P4 PASS (TRACKS=3) |
| 26 corners | 9 + 11 + 6 named corners across the 3 tracks | Shot 2: menu map names all 9 Crescent corners; footer "26 CORNERS". Track-map captures name all 11 Needle + all 6 Gale corners | TOTAL_CORNERS = 9+11+6 = 26; probe P1 PASS (corners on-track) + P4 PASS |
| 3 setups | NITRO / GRIP / BALANCED | Shot 3: 3 cards, benefit AND cost each. Shot 2: footer | SETUPS.length = 3; probe "setups functional" PASS (maxKmh nitro 264.5 > balanced 250 > grip 225) |
| 10 feats | 10 feats earnable in one run | Shot 4: row of 10, all ★. Shot 2: menu "FEATS 0/10" | FEATS.length = 10; autopilot earned 10/10 in one run; probe PASS |

Per-track corner lists (all named, all on-track per probe P1):
- Crescent Loop (2.4 km): PIT BEND, FINAL BEND, HAIRPIN, CRESCENT, KINK, ESSES, SWEEPER, CAROUSEL, DIPPER (9)
- Needle Circuit (1.8 km): NEEDLE, HOOK, COIL, PINCH, KNOT, SNAKE, TWIST, CORK, LOOP, WIGGLE, VICE (11)
- Gale Ring (1.9 km): GALE, SWEEPER, BANKER, RING, DRAFT, SLIPSTREAM (6)

## Cross-shot consistency (non-title numbers, recorded)

- Seed: 20261203 on Shot 2 (menu) and Shot 4 (results). Same seed, same AI spread, same weather (DUSK), same grid.
- Cover timer 1:05.30 in LAP 2/3: cover-run lap 1 (push) was 50.80s, so 65.30s is 14.50s into lap 2 — consistent inside the cover run.
- Results: lap times 50.80 + 45.47 + 45.47 = 2:21.73 race time; best lap 45.47 — internally consistent inside the end run.
- Cover BEST 0:50.80 = results lap 1 0:50.80: same push-mode lap 1 in both staged drives. No variance (v1's hold/push BEST gap is gone).
- All tracks raceable (probe): Crescent P1 [50.8, 45.47, 45.47]; Needle P5 [73.85, 65.45, 65.33]; Gale P1 [43.28, 38.07, 38.0]. Needle slowest (tight technical), Gale fastest (fast oval) — as designed.

## Screenshot hashes (sha256, final JPGs)

- 1-cover.jpg: 5b8c9332aab08b62a00ec10054fda7c19b5d133782450a4234510921251d5fc0 (68,448 B)
- 2-menu.jpg: 438fe92701793c83be456bcdc8da3b18a2d6c2ee3086cee688e8a37d2cadcf67 (101,392 B)
- 3-choice.jpg: f98474fd4f809a9c56cf353f0b177905a557f33d22bbbab31eee8f0c5c57b4e8 (88,852 B)
- 4-end.jpg: a9d1976f81506e47601d7314860b39f5806fb5385ae774b0e9ade983d754495f (76,271 B)
- All 1280×720, each ≤256 KiB.
- Dossier (main.ts, fresh output dir, two runs byte-identical): d202ea7882c8781b126ca0ada12a616bf96dc12c62ff820ce2f7d1ce7e29d303 (540,073 B, ≤1.5 MiB).
- Track-map verification captures (not submission shots; /tmp, visually verified):
  - menu-track1-needle.jpg: f3e2c650d0c4f9cc8b8fbd48fce279f9360ce884467b74d475fdd5bb2f7bbe8f (100,520 B)
  - menu-track2-gale.jpg: dba2f9133e923af7d5e47cac8f411286a0fb4b8aab3a024af1760bb88bb449d3 (97,443 B)
