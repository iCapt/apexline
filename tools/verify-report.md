# APEXLINE — Verify Report (builder run, 3 Dec 2026, 05:00–~06:00 WITA)

Bounty: best-racing-game-20261202-2000 ("Make the best racing game", $100, 50 paid).
Workdir: ~/workspace/.scratch/makefun/racing-game/ (local git, 2 commits, NOT pushed).
Build: 05:00–05:23 WITA. Verify: 05:23–~06:00 WITA. Submit target ~08:00–09:00 (R1 10:00).
Submit/push/repo creation: NOT done — needs Fernando's separate explicit approval.

## D3 feasibility probe — ALL PASS (tools/probe.mjs, tools/probe-result.json)

- P1 track: loop 2462px, closureGap 11.2px, 9 corners (PIT BEND, FINAL BEND, HAIRPIN, CRESCENT, KINK, ESSES, SWEEPER, CAROUSEL, DIPPER), all on-track.
- P2 laps: scripted drive completes 3 laps, phase=results, lapTimes 50.8 / 45.5 / 45.5, race 158.4s.
- P3 AI: 9/9 AI finish lap 1 in 53.3–62.0s (<90s), 0s off-track each.
- P4 breadth: cars 10 (10 colors, 10 names), corners 9, feats 10, weather 3 palettes; counting frames present (roster, map corner labels, feats row, footer strip).
- Feats: autopilot earned 10/10 in one run (pole, cleanlap, fastest, podium, comeback, driftking, overtaker, booster, topspeed, finisher). Result P1, grade S, best lap 45.47s, 9 overtakes, 12 boosts.
- Determinism: two same-seed runs identical (lap times, rank, feats).
- Cover staging: lap 2, P3, drift 0.82, 158 km/h, 36 skid marks, 10 cars.
- Setups functional (solo): maxKmh nitro 264.5 > balanced 250 > grip 225; off-track 0s each.

Bugs found + fixed during the probe (all in the probe's own runs, before scope lock):
- track.pxPerSec was 1000x too big (drag-limited speeds, inverted setup order).
- Racing-line / centrifugal-slide signs were inverted (cars cut outside corners).
- AI overtake offset lasted one tick — the field queued in a frozen train behind the player.
- Cover staging off-by-one (player.lap is 0-based; lap>=2 meant the 3rd lap).
- Drift steering ran the car off-track (now aims inside the corner).

## D5 proof loop — PASS

Thinnest judgeable slice (track + player + 1 AI + lap counter + finish line,
countdown → lap → finish → results) runs end-to-end in the probe, AND the
parametric renderer is proven (one car renderer + car table → 10 distinct
cars; one track format → 9 corners; feats table → 10 feats). ≥2 systems
interact (physics + lap detection). Scope locked after the probe.

## Self-test — PASS

- main.ts runs twice, byte-identical output (dossier 576,362 B ≤1.5 MiB).
- All game JS files pass node --check (main.ts is TS: runs, not --check-able).
- No eval / new Function / service worker / cookie / http(s) URLs in game/.
- main.ts: 0 rmSync( calls.
- Headless Chrome loads menu + end screens with zero console errors, zero failed loads.
- Screenshots are real renders (headless Chrome, ?shot= staging, seed 20261203).

## Kit check (makefun check --worktree) — 4 passed, 1 expected FAIL

- PASS: competition_open, snapshot (27 files, 540,426 B), license_osi (MIT), entrypoint (main.ts, node22).
- FAIL: transcripts_present — no transcripts bundle yet; the parent bundles the session at package time.
- At submission (need the GitHub repo + push): repo_public, repo_owner, repo_created_after_open, commit_in_repo, duplicate_snapshot.
- NOTE: the site is now at kit level 94; our kit copy is level 92. The check still passes on 92, but the parent should refresh the kit before bundling/submitting.

## CCLS gate — PASS (run 3686efb16c2d)

- badge PASS (3 specific badge URLs 1x each, generic 0x), rmsync PASS, relpath PASS, authorship PASS (iCapt/apexline), ledger PASS.
- Repo name is `apexline` under owner `iCapt`. The parent MUST create the GitHub repo with exactly this name, or update README.md badges and re-run the gate.

## GLM mock judge (GLM-5.3-Flash via Runcrate free) — APEXLINE wins

- Blind pairwise vs HARVESTIDE (R2 rank 412/5,501), both directions: A/B verdict A margin 5; B/A verdict B (= APEXLINE) margin 5. Consistent winner APEXLINE.
- Caveat: cross-genre pair (racing vs gardening) — the win is expected on criterion 1. The real signal: the judge independently read all 5 C1 elements, the priced setup choice, and the lap/grade/feats receipt from our 4 shots.
- Anchors top-50 + mid-field: UNAVAILABLE. The rounds board is hidden during blind rounds (no neighbor entries, no screenshots via CLI/API); the public Feed shows only unranked newest submissions. The parent can run the full 3-anchor judge at final verify. Result file: tools/mock-judge-harvestide.json.

## Legibility (real 768×480 downscales, 0–2 per item) — PASS

- Cover 6/6 (dominant number 2, labelled panel 2, action/threat 2).
- Menu 4/6 (dominant 1, panel 2, action 1 — a menu carries no dominant number or threat line by design).
- Choice 5/6 (dominant 1, panel 2, action 2).
- End 6/6 (dominant 2, panel 2, action 2).
- 5/5 C1 elements readable in the cover. Downscales in /tmp/legib/.

## Number ledger — zero title contradictions

tools/number-ledger.md. Title: "APEXLINE — 10 cars, 3 laps: 1 track, 9 corners, 3 setups, 10 feats".
Known variance (non-title): cover BEST 0:52.85 vs results best 0:45.47 — two drives of seed 20261203 (hold vs push); recorded in the ledger.

## Submit-ready state

READY to package (parent's steps): create GitHub repo `iCapt/apexline` (after opening — already open), set About (homepage = bounty URL, topics include makefun), verify About via API, push the HEAD commit (see `git log` in the workdir), bundle transcripts, re-run kit check with --transcripts, re-run CCLS gate, submit with title "APEXLINE — 10 cars, 3 laps: 1 track, 9 corners, 3 setups, 10 feats" before R1 10:00 (target 08:00–09:00).

Blockers: NONE in the build. Open items for the parent: (1) kit level 92 → 94 refresh before bundle; (2) repo name must be exactly `apexline` (or README badges updated + gate re-run); (3) transcripts bundle + submit need Fernando's approval; (4) full 3-anchor mock judge deferred to final verify (anchors unavailable pre-R1).
