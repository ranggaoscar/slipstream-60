# AI workflow log — Slipstream 60

This records actual sessions. The local baseline used Hermes/ROCK only; WebStorm, JetBrains Air and Junie were not used in that baseline. Do not treat this file as an eligible JetBrains bonus artifact until there is real JetBrains evidence.

## 2026-12-02 — Hermes baseline

- Read the sponsor rules and compared existing Magrade runtimes before selecting a fresh Three.js build. Kept the game independent of Magrade IP and sponsor artwork.
- Translated the booth loop into testable modules: wall-clock timer, deterministic lane phrases, streak/punishment, next-player reset, and daily local score preservation.
- Authored a Blender Python generator and exported a 13-mesh, five-material GLB for the courier. Built the HUD, synthesized cues and same-PC board without cloud runtime dependencies.
- Found a real Vite parse failure in the sky shader from a multiline JavaScript string. Corrected it to a template literal and reran the build.

## Booth acceptance — Hermes

Node fetch rejected the initial local port with `bad port`. Moved the launcher, QA default and operator links to 4191. Verified HTTP 200 and the game title, then replayed a full round in Chromium: results visible after 60.38 s, 125 points, same-browser second-screen update and reload persistence, clean next-pilot reset, and emulated touch and rotation. No external requests or browser errors. The seven unit tests passed. This is not a physical handset test or JetBrains evidence.

## Evidence structure for later WebStorm / Junie / Air sessions

For each session record tool and date, the exact task, one agent proposal accepted or rejected, the relevant diff/commit, and a verified before/after result. Redact account information and secrets. Only record actual usage and measurements.

## 2026-12-02 — Claude Code release pass

- Reviewed the final rendered frames for the first time (earlier passes could not view images). Found and fixed two UI defects: a broken focus outline on the result heading and live feedback text drawn over the aircraft. Re-ran native Chromium QA: 59.95 s round, 0 external requests, 0 browser errors.
- Published the repository with a GitHub Actions workflow that runs `npm test` before every GitHub Pages deploy. Ran the full QA suite against the public URL: 59.99 s round, echo replay identical (22,560), idle run 0, 0 external requests, 0 browser errors. Made the QA asset check base-path aware so it works under `/slipstream-60/`.
- Cut the demo video from the real QA recording with `tools/make_demo_video.py` (no staged gameplay).

## WebStorm + Junie session — to be completed

Planned task and prompt: [docs/JUNIE_SESSION.md](docs/JUNIE_SESSION.md). Nothing below is claimed until it has happened.

- Date / tool versions:
- Prompt given to Junie:
- Proposal accepted (and why):
- Proposal changed or rejected (and why):
- IDE verification (test run, debugger, build):
- Commit:
