# APEXLINE — Number Ledger (M-21)

Title (recommended for submit, written LAST from the verified build):
**APEXLINE — 10 cars, 3 laps: 1 track, 9 corners, 3 setups, 10 feats**

Run seed: **20261203** (all 4 shots). One seed; counts, track and weather
identical in every shot. The cover and end shots are staged from two
drives of that seed (hold-mode for the P4 cover, push-mode for the win),
so race times/best laps differ between shots — recorded below, not hidden.
Title numbers are identical in every shot: zero contradictions.

| Title number | Meaning | Visible in | Verified by |
|---|---|---|---|
| 10 cars | Player + 9 AI (car table) | Shot 1: 10 cars mid-race, badges 1–10. Shot 2: roster of 10 | CARS.length = 10, distinct colors + names; probe P4 PASS |
| 3 laps | LAP 1/3, 2/3, 3/3 | Shot 1: "LAP 2/3". Shot 4: per-lap chart, 3 rows | LAPS = 3; staged race lapTimes length 3; probe P2 PASS |
| 1 track | Crescent Loop, one circuit (+ weather axis) | Shot 1: whole loop in frame. Shot 2: track map | 1 TRACK_POINTS loop; WEATHER = 3 (CLEAR/DUSK/RAIN); probe P4 PASS |
| 9 corners | 9 named corners on the loop | Shot 2: map names all 9. Shot 1: curbs at corners | CORNERS.length = 9; probe P1 PASS |
| 3 setups | NITRO / GRIP / BALANCED | Shot 3: 3 cards, benefit AND cost each. Shot 2: footer | SETUPS.length = 3; probe "setups functional" PASS (maxKmh nitro 264.5 > balanced 250 > grip 225) |
| 10 feats | 10 feats earnable in one run | Shot 4: row of 10, all ★. Shot 2: menu "FEATS 0/10" | FEATS.length = 10; autopilot earned 10/10 in one run; probe PASS |

## Cross-shot consistency (non-title numbers, recorded)

- Seed: 20261203 on Shot 2 (menu) and Shot 4 (results). Same seed, same AI spread, same weather (DUSK), same grid.
- Cover timer 1:11.60 in LAP 2/3: cover-run lap 1 was 52.85s, so 71.60s is 18.75s into lap 2 — consistent inside the cover run.
- Results: lap times 50.80 + 45.47 + 45.47 = 2:21.73 race time; best lap 45.47 — internally consistent inside the end run.
- Cover BEST 0:52.85 vs results best 0:45.47: different drives of the same seed (hold vs push). NOT a title number; no title contradiction. If the parent wants one-run purity, the cover would have to come from the push run — which cannot show P4 mid-pack. Recorded as known variance.

## Screenshot hashes (sha256, final JPGs)

- 1-cover.jpg: 936d1d93e63b9d3a7e0bbd86a9a46eb6c07b1875af203533085770f991326a27 (75,012 B)
- 2-menu.jpg: 90b8a19c9e4cd9e0c35a2e40cd0de48aff28c6fedd2355e48f1b764825dcaf8a (107,999 B)
- 3-choice.jpg: 6806190eace3377e0dcf1675efc123bf31cac43ac4023e0b8e0b1fca0a8fd55c (97,887 B)
- 4-end.jpg: a399e92c2c882b1bfc013932f8f0cc33244ac561bffcfdc3fab4362feeb98274 (85,297 B)
- All 1280×720, each ≤256 KiB. Dossier (local main.ts run): d7e0c9c11510377e73eb71a180a15f197c270457ff8fd35c4de2fab57fb3c14f (576,362 B, ≤1.5 MiB).
