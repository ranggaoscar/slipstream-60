# Slipstream 60

A one-minute aerial reaction arcade for an event booth. Fly an original 3D courier, chain lime relay gates for a multiplier, and stay clear of amber blockers. The runway gets quicker through three 20-second phases. On the score screen, save a nickname or skip straight to the next pilot.

## Play on the booth PC

**From an already built copy on Windows:** double-click `Start Arcade.cmd`, keep the terminal window open, and use [the game](http://127.0.0.1:4191/) or [the scoreboard](http://127.0.0.1:4191/?view=board). Node.js is the only runtime prerequisite for the local server. On any platform run `node tools/serve-booth.mjs` instead. Do not open `dist/index.html` via `file://`.

Use **← / →**, **A / D** or the on-screen directional buttons. Sound starts off. Save writes to this browser only; `Next pilot` skips an unsaved score. Gates are worth 100 × streak multiplier (up to 5×); each blocker costs 75, with a zero floor. Missing a gate resets your combo.

For two displays, move the scoreboard window to the second monitor and use its `Fullscreen` button. Both windows must use **the same URL origin and same browser profile**. The daily board keeps the local top ten, then ties break by gates cleared and submission time. This leaderboard is local to the booth PC, not multiplayer, not shared across browsers/PCs, and not for remote prize validation. No account, internet, CDN or analytics is needed after the build.

## Build from source

Requirements: Node.js 22.12+ (or current LTS), a browser with WebGL 2, and Blender 4.4+ only if regenerating the ship assets.

```sh
npm ci
npm test
npm run build
node tools/serve-booth.mjs
```

`npm run dev` starts the development server instead. `dist/` is portable static output and can be served in a subdirectory. Do not commit `dist/`; the model and editable source are tracked separately in `public/models/relay-ship.glb` and `tools/relay-ship.blend`. Regenerate them with `blender --background --python-exit-code 1 --python tools/build_relay_ship.py`. For browser QA, see `tests/booth_qa.py`.

## Methodology

Start with a rule a walk-up player understands in seconds: line up to collect, dodge the blocker. Three lanes and one input per lane change keep controls consistent on a keyboard and a touchscreen. Deterministic course phrases ramp the pace, never require a two-lane jump between paired gates, and stay separate from 3D animation. The 3D scene previews the route before the run starts; gate and blocker shapes differ as well as colours. A wall-clock timer and one-tap handoff keep the queue moving. The leaderboard stays on the booth machine so a WAN outage does not interrupt competitive play.

The project is MIT-licensed. See [third-party notices](THIRD_PARTY_NOTICES.md), [build brief](docs/BUILD_BRIEF.md), and the [AI workflow log](AI_SHOWCASE.md). This is an independent game; no sponsor or Riot artwork, logos, data, or gameplay assets are included.
