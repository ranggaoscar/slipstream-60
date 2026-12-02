# Slipstream 60: Whitepass Relay

**Play in the browser:** https://ranggaoscar.github.io/slipstream-60/ · **Second-monitor board:** https://ranggaoscar.github.io/slipstream-60/?view=board  ·  **Demo video:** https://youtu.be/n7AOcq2fEpM

A flight leaves a rival for the next person in line. Fly the original Kestrel W60 over an alpine viaduct: **catch a signal in a blue ring, cross one lane, deliver it through the lime frame**. Each 60-second run follows the same route for everyone at the booth that day. There are no accounts, bots posing as people, or internet services in the game.

## Play on the booth PC

**From an already built copy on Windows:** double-click `Start Arcade.cmd`, keep the terminal window open, and use [the game](http://127.0.0.1:4191/) or [the scoreboard](http://127.0.0.1:4191/?view=board). Node.js is the only runtime prerequisite for the local server. On any platform run `node tools/serve-booth.mjs` instead. Do not open `dist/index.html` via `file://`.

Use **← / →**, **A / D**, a controller’s D-pad or left stick, or the two on-screen buttons. Line up with the ring first. At “Signal aboard”, follow the coloured frame. A delivery pays 180 points; a single effective lane change while carrying adds 60 before the streak multiplier (up to 5×). An unmatched ring/frame pays nothing; striped barriers cost up to 75 points, never below zero. Sound is optional and starts off. On weak graphics hardware try [Lite mode](http://127.0.0.1:4191/?quality=lite); the scoring and course are identical.

**Pass the seat.** A finished flight with at least one delivery leaves an anonymous echo, even if the pilot skips saving a nickname. The next challenger sees the previous flight’s actual lane changes and score gap. The echo cannot collide or take signals. An idle run does not replace it. At the finish, check the three sector splits, save the score if desired, then press `Next pilot`. Echoes expire on a new local day. A denied storage write leaves the most recent echo playable for this open session, not after reload.

**Spectator display.** Open the scoreboard from the game, move it to the second monitor, then press `Fullscreen`. Use the **same URL origin and browser profile** for both windows. Live timing uses `BroadcastChannel`; saved ranks use localStorage, sorted by score, deliveries, then submission time. The local top ten is separate from the original scoring board: previous scores are not erased or unfairly compared. There is no global or prize-validation server.

## Build from source

Requirements: Node.js 22.12+ (or current LTS), a browser with WebGL 2, and Blender 4.4+ only if regenerating the ship assets.

```sh
npm ci
npm test
npm run build
node tools/serve-booth.mjs
```

`npm run dev` starts Vite instead. `dist/` is portable static output with bundled fonts, model, panorama and deck textures. The Windows launcher can reuse an existing local server if it is serving this build. The original aircraft and generator are retained alongside the new assets.

| Part | Source |
| --- | --- |
| Course, timing, scoring | `src/game.js`, `tests/game.test.mjs`, `tests/whitepass.test.mjs` |
| Anonymous input replay | `src/echo.js` |
| Spectator timing and storage | `src/telemetry.js`, `src/leaderboard.js` |
| Aircraft and environment | `tools/kestrel.blend`, `tools/build_kestrel.py`, `tools/bake_whitepass.py` |
| Renderer and camera | `src/whitepass-scene.js`, `src/flight-camera.js` |
| UI, controls and synthesized audio | `index.html`, `src/main.js`, `src/whitepass.css`, `src/audio.js` |

To regenerate the Kestrel, run `blender --background --python-exit-code 1 --python tools/build_kestrel.py`. To regenerate the original landscapes, run `python tools/bake_whitepass.py` with NumPy and Pillow. Neither is needed to play. For the current Chromium acceptance test, start the built server and run `python tests/whitepass_qa.py --native` (Python Playwright and Chromium required). A run without `--native` tests SwiftShader. For renderer timing use `python tests/frame_probe.py`; results and screenshots land in `qa-output/whitepass/`.

## Methodology

The baseline could earn 2,325 points without input. Whitepass changes what counts: a delivery must connect two different lanes. A day selects one of eight routes; the first pair always teaches centre → right, the sectors get faster, and no pair requires crossing two lanes. Replay runs the same deterministic scoring clock as the live pilot, not a guessed path or a stored final score. The 3D model and lit mountain panorama are original project assets; the mountain light also supplies the aircraft reflections on the full-quality path.

The project is MIT-licensed. See [third-party notices](THIRD_PARTY_NOTICES.md), [build brief](docs/BUILD_BRIEF.md), and the [AI workflow log](AI_SHOWCASE.md). This is an independent game; no sponsor or Riot artwork, logos, data, or gameplay assets are included.
