# JetBrains session plan: arcade controller support

The hackathon requires real use of a JetBrains tool. This is the planned WebStorm + Junie task. It is a real gap: booths often use an arcade stick or a gamepad, and the game currently reads only the keyboard and on-screen buttons. Record what actually happens; if Junie's proposal is wrong, write down that you rejected it and why.

## Setup (once)

1. Open WebStorm, sign in with a JetBrains account or start the trial, and open this folder (`File → Open…`, the project root).
2. Let WebStorm detect `package.json`. Run `npm ci` in its terminal if `node_modules/` is missing.
3. Open the Junie tool window (`View → Tool Windows → Junie`; install the Junie plugin from Settings → Plugins if it is not listed).
4. Start screen recording (Win + Alt + R with Xbox Game Bar, or OBS) before the first prompt. Keep it under ~3 minutes of footage; only a 20–40 s cut goes in the demo video.

## Prompt to paste into Junie

```
Add Gamepad API support to this booth game for arcade sticks and controllers.

Requirements:
- New module src/gamepad.js exporting a pure function
  readSteer(prev, axes, buttons, deadzone = 0.5) -> { dir: -1 | 0 | 1, state }
  that turns the D-pad (buttons 14/15) or the left stick X axis (axes[0]) into
  ONE lane step per press: holding the stick must not repeat, returning to centre re-arms it.
- Button 0 (A / cross) and button 9 (Start) press #start in the lobby and #again on the result screen,
  only on the rising edge, and never while the nickname input has focus.
- Poll in the existing requestAnimationFrame loop in src/main.js (no new timers), only when
  navigator.getGamepads exists; call the same step(d) used by the keyboard so scoring is unchanged.
- Add unit tests in tests/gamepad.test.mjs (deadzone, no auto-repeat, re-arm at centre,
  D-pad and stick together count once) and add the file to the "test" script in package.json.
- Mention controllers in the README controls line. Do not change scoring, timing or the echo format.
Run npm test and npm run build and show me the results.
```

## Verify in WebStorm (this is the evidence)

- Review Junie's diff in the IDE before accepting. Note one thing you accepted and one thing you changed or rejected.
- Run the `test` npm script from WebStorm's npm tool window: all tests, including the new gamepad tests, must pass.
- Set a breakpoint in `readSteer` and run a test in the debugger once (screenshot that).
- If a controller is available, plug it in, run `node tools/serve-booth.mjs` after `npm run build`, and fly one lap with it.
- Commit from WebStorm (`feat: arcade controller support (WebStorm + Junie)`), then push. GitHub Pages redeploys on push.

## After the session

Fill in the session entry in `AI_SHOWCASE.md` with the real date, prompt, accepted/rejected proposals, test output and commit hash. Give the screen recording to Claude to cut into the demo video:
`python tools/make_demo_video.py --ide path/to/clip.mp4 --ide-caption "Arcade controller support built with Junie in WebStorm, reviewed and tested in the IDE."`
