# APEXLINE — Verify Report

## v2 FIX PASS (one pass only, breadth-first) — 3 Dec 2026, 11:40–~14:30 WITA

**Trigger:** R1 (10:00 today) rank 970/4,221, score 58.21% — below top-200 pace. Per the racing brief §12, one fix pass runs; v3+ forbidden; last-version cutoff 16:00 WITA today. Fernando GO 11:39 WITA ("GO, jalankan fix pass v2").

### DELTA STATEMENT (mandatory before any resubmit)

**What changes in v2:** 1 track → **3 tracks**. Crescent Loop (2.4 km, 9 corners) stays the default; two new circuits join it, built from the same data-table format and the same single renderer — no new mechanic, no new system, breadth only:
- **NEEDLE CIRCUIT** — tight technical loop, 1.8 km, **11 named corners** (NEEDLE, HOOK, COIL, PINCH, KNOT, SNAKE, TWIST, CORK, LOOP, WIGGLE, VICE).
- **GALE RING** — fast flowing oval/sweeper, 1.9 km, **6 named corners** (GALE, SWEEPER, BANKER, RING, DRAFT, SLIPSTREAM). (Km corrected 3.1 → 1.9 after the first probe run: 1.59 m/px vs 0.96–0.97 for the other two; now 0.98 m/px, consistent.)
- Total: **3 tracks, 26 corners** (9 + 11 + 6). A track picker on the menu (LEFT/RIGHT or click) selects the circuit; the race, setups, feats, drift, weather and AI all run unchanged on whichever track is picked.
- Everything else is FROZEN: 10 cars, 3 laps, 3 setups, 10 feats, drift boost, boost pads, weather, AI field, win condition (top 3), receipt format.

**Expected judge-visible improvement:** the menu now shows 3 tracks by name with km and corner counts (breadth the judge can count in one glance), the footer strip counts 3 TRACKS / 26 CORNERS, the track map and the results screen name the circuit raced. The Gap Audit (11:00 today) found the breadth gap is the #1 separator — kiencx SPRINGTIDE v3 runs 18 tracks / 147 corners against our 1 / 9. v2 closes the track gap from 18× to 6× and the corner gap from 16× to ~5.7×, with a track picker that is itself a priced choice (a tight track rewards grip, a fast ring rewards top speed).

**How it is measured:** probe P1 (all 3 tracks are closed loops, every named corner on-track); probe P4 breadth (TRACKS = 3, total corners = 26); a new probe "all tracks raceable" (the autopilot completes 3 laps on EACH track); the menu screenshot shows the picker with all 3 tracks; the number ledger traces every title count to a shot. A v2 that fails any of these does not ship.

## v2 verify results

### D3 probe — ALL PASS (tools/probe.mjs, 12 checks, re-run 3 Dec ~12:00 after the Gale km fix)

- P1 tracks: Crescent 2462px (2.4 km, 0.97 m/px) closureGap 11.2, 9 corners; Needle 1876px (1.8 km, 0.96 m/px) closureGap 3.6, 11 corners; Gale 1949px (1.9 km, 0.98 m/px) closureGap 6.9, 6 corners; all corners on-track.
- P4 breadth: TRACKS = 3, TOTAL_CORNERS = 26, cars 10, feats 10, weather 3. Counting frames present (roster, per-track map corner labels, feats row, footer strip "3 TRACKS · 26 CORNERS", track picker).
- All tracks raceable (new probe): autopilot completes 3 laps on EACH track. Crescent P1 [50.8, 45.47, 45.47]; Needle P5 [73.85, 65.45, 65.33] (slowest — tight technical, as designed); Gale P1 [43.28, 38.07, 38.0] (fastest — fast oval, as designed).
- P2 laps (default track): phase = results, lapTimes 50.8 / 45.5 / 45.5, race 158.4s.
- P3 AI: 9/9 AI finish lap 1 in 53.3–62.0s (<90s), 0s off-track each.
- Feats: 10/10 in one run (P1, grade S, best 45.47s, 9 overtakes, 12 boosts).
- Determinism: two same-seed runs identical (lap times, rank, feats).
- Cover staging: lap 2, P3, drift 0.82, 158 km/h, 36 skid marks, 10 cars.
- Setups functional: maxKmh nitro 264.5 > balanced 250 > grip 225; off-track 0s each.

### Headless play-test (real input, CDP) — 35/35 PASS (tools/shots.mjs)

- Menu → track picker: RIGHT picks Needle, RIGHT picks Gale, LEFT back to Needle; click on the Gale row picks Gale (track = 2, screen stays menu); back to Crescent Loop.
- Enter opens the setup choice; Enter starts the countdown; countdown reaches the race.
- Holding Up accelerates the car: s −234 → −73, speed 65.6 px/s, race time 5.4s.
- All 4 screenshots + 2 track-map verification captures saved, each ≤256 KiB; zero console exceptions on every page (menu, play, all shot pages).

### Bugs found + fixed during the v2 pass

1. **v1 BUG — the real game was unplayable (cars never moved).** `beginRace()` rebuilt the field with `Object.assign(race.state, fresh.state)`, but `race.step` closes over the cars/track of the race it was created with — so the simulation stepped cars the renderer never drew, while the rendered cars (fresh state) never moved. The staged shots and the Node probe never hit it (they call `createRace` + `startRace` directly, no `Object.assign`). Found by the play-test (35/35 → 34/35, "holding Up accelerates" failed) and isolated by a key-event diagnostic (`/tmp/diag-keys.mjs`: drive.accel = true, track fine, time advancing, but player AND AI speed 0). Fixed: `beginRace()` and PLAY AGAIN now reassign the race object (`race = createRace(...)`) instead of `Object.assign` onto `race.state`. Play-test re-run: 35/35.
2. **v1 BUG — menu keyboard navigation was dead.** `input.js` never set the ACTION_UP/DOWN/LEFT/RIGHT flags on keydown (only the held booleans), so keyboard menu navigation and setup Left/Right did nothing in v1 (only Enter and clicks worked). Fixed: keydown now sets the ACTION_* flags on non-repeat presses. The track picker (LEFT/RIGHT) depends on this.
3. **Track picker double-fire.** A click on a track row also raised a confirm (pointerdown), which would start the race. Fixed: the menu branch handles a track-row click FIRST and consumes it, so it never also starts the race.
4. **Corner-label overlap on the track map.** Two top corners (CORK/LOOP on Needle) were both clamped to the same minimum y and overlapped; Gale's top labels (DRAFT/SLIPSTREAM) sat on the track line. Fixed: a dot too close to the subtitle/panel edge gets its label on the other side of the dot instead of being clamped onto a neighbour. Re-rendered and visually verified (see below).
5. **Menu "FEATS 0/10 · BEST" line clipped by the panel bottom edge.** Moved the seed/feats lines up 8px (440→432, 462→454). Visually verified.
6. Gale km 3.1 → 1.9 (m/px consistency, probe-driven).

### Screenshots (real renders, seed 20261203, 1280×720 JPEG)

- 1-cover.jpg: 5b8c9332… (68,448 B) — LAP 2/3, P3, 158 km/h, DRIFT 82% → BOOST, BEST 0:50.80, timer 1:05.30 (lap 1 push 50.80s → 14.50s into lap 2, consistent).
- 2-menu.jpg: 438fe927… (101,392 B) — track picker (3 tracks by name + km + corners, Crescent selected), track map (9 named corners), roster 10 cars, footer "10 CARS · 3 LAPS · 3 TRACKS · 26 CORNERS · 3 SETUPS · 10 FEATS · 3 WEATHERS".
- 3-choice.jpg: f98474fd… (88,852 B) — 3 setups, benefit AND cost each (NITRO 230, GRIP 180, BALANCED 200 km/h).
- 4-end.jpg: a9d1976f… (76,271 B) — "CRESCENT LOOP — RACE RESULTS", 1st RACE WINNER, race 2:21.73, best 0:45.47, lap chart (50.80 / 45.47 / 45.47), 10 feats ★, seed 20261203, WEATHER DUSK, SETUP BALANCED.
- Track-map verification captures (visually verified, not submission shots): menu-track1-needle.jpg f3e2c650… (100,520 B) — Needle is a distinct twisty star-shaped loop, 11 corner names all readable, no self-intersection; menu-track2-gale.jpg dba2f913… (97,443 B) — Gale is a smooth fast oval, 6 corner names all readable. Both in /tmp/trackmaps/ (ephemeral; hashes recorded here and in the number ledger).

### Legibility (read all 4 shots at full size + the 2 track maps)

- Cover: title/position/lap/speed/drift/comment/best/timer/minimap — all readable. PASS.
- Menu: APEXLINE, "3 laps. 10 cars. 3 tracks.", menu items, track picker (3 rows, selected highlighted), seed/weather, feats line, roster (10 cars), footer strip — all readable. PASS.
- Choice: 3 setup cards, each with benefit AND cost + top speed + grip/handling — all readable. PASS.
- End: track name + RACE RESULTS, 1st RACE WINNER, race/best/fastest times, 3 lap rows, 10 feat tiles, seed/weather/setup line — all readable. PASS. (Minor, v1: the GRADE S badge circle sits half outside the panel's right edge; the text itself is fully readable — not fixed, cosmetic.)
- Needle map: 11 corner names readable (CORK/LOOP separated after the label fix). Gale map: 6 corner names readable (DRAFT/SLIPSTREAM inside the oval after the label fix). Both loops are visibly distinct shapes, non-self-intersecting.
- Readable at 768×480 (text large, high contrast). No overlap, no truncation in any shot.

### Number ledger — zero title contradictions

tools/number-ledger.md (v2). Title: "APEXLINE — 10 cars, 3 laps: 3 tracks, 26 corners, 3 setups, 10 feats". Every title number traces to a shot + element, one consistent run (seed 20261203). Cover BEST 0:50.80 = end lap 1 0:50.80 (same push-mode lap 1) — the v1 hold/push variance is gone.

### Self-test — PASS (re-run for v2)

- main.ts runs twice, byte-identical output: dossier.json 540,073 B (≤1.5 MiB), sha256 d202ea7882c8781b126ca0ada12a616bf96dc12c62ff820ce2f7d1ce7e29d303, identical across both runs (cmp clean). Runs used fresh MAKEFUN_OUTPUT_DIR dirs (/tmp/apexline-v2-out1, /tmp/apexline-v2-out2).
- NOTE: the default /output dir is STALE — a first run against it refused ("screenshots/ has 5 files … 2-howto.jpg") because a leftover 2-howto.jpg from an earlier (word-game) run was still in /output/screenshots/ and cpSync merges without cleaning. Always run main.ts into a FRESH output dir (or clean /output first). The parent must do the same at package time.
- All game JS files pass node --check.
- No eval / new Function / service worker / cookie / http(s) URLs in game/.
- main.ts: 0 rmSync( calls; absolute repoRoot idiom intact.
- Screenshots are real renders of the game's own code (headless Chrome, ?shot= staging, seed 20261203).

### Residual risks

- Player experience UNVALIDATED (no human playtest) — same as v1; the headless play-test drives with real input but is not a human.
- The v1 real-game bug (cars never moved) means v1's R1 score (58.21%) was earned by the staged shots only; v2's fix is verified by the play-test, not by a human driving it.
- Mock judge not re-run for v2 (parent runs it at final verify; v1's mock judge beat HARVESTIDE both directions, margin 5).
- The 2 track-map verification captures live in /tmp (ephemeral) — the submission shots are the 4 in screenshots/; the track maps are also visible in the menu shot (Crescent) and the picker lists all 3 tracks by name.

### Submit-ready state (v2)

READY to package (parent's steps): push the v2 HEAD commit, bundle transcripts, re-run kit check + CCLS gate on the new HEAD, submit with title "APEXLINE — 10 cars, 3 laps: 3 tracks, 26 corners, 3 setups, 10 feats" before the 16:00 WITA last-version cutoff today. v3+ is FORBIDDEN — this is the one allowed fix pass.

---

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
