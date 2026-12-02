# Slipstream 60 — build brief

This is the original baseline brief. The current local implementation is [Whitepass Relay](WHITEPASS.md): paired catches/deliveries, a same-course pilot echo, a new aircraft and live spectator timing.

## Rules checked
Sources: [Official Rules](https://cloud9.devpost.com/rules), [Submission Specifics](https://cloud9.devpost.com/details/submission-specifics), [Overview](https://cloud9.devpost.com/). Rules deadline: Jan 12, 2027 11:00 PST / Jan 13, 2027 02:00 WIB. Registration, license redemption and final submission are outside this local build. Devpost describes two trial codes while supplies last, with email within five business days. No redemption or trial code is needed for local play.

- **Required platform:** a real use of at least one JetBrains tool; Rider is recommended, not mandatory. Event Mini Game must show an intuitive start → play → score/reset loop for repeated booth use. GRID, Riot themes and the leaderboard are optional in the rules, but the leaderboard is in this project scope.
- **Artifacts:** public open-source repo (source, assets, instructions, detectable license), working browser URL, methodology and JetBrains-tooling explanation, English submission materials and public YouTube demo under three minutes.
- **Optional $1,000 bonus:** direct link to a short case study or video with genuine JetBrains IDE, Junie or Air evidence. It is a competitive award, not guaranteed compensation. No such usage is claimed for the initial build.
- **New project/IP:** the official rules accept new projects or significant updates during the event; fixes or documentation alone do not count for an existing project. This is an independent game, with no reused Magrade code or assets (its live showroom is Unity WebGL) and no sponsor or Riot logos. No account, publication, or submission is implicit in local code verification.

## Game
**Player job:** steer an aerial relay courier through three lanes. **Loop:** line up with lime energy gates, skim through the center on rhythm, dodge amber blockers. **Distinctive mechanic:** consecutive captures charge a visible score multiplier; the route gets faster and more densely patterned in three 20-second acts. **Booth hand-off:** 60 seconds flat, nickname optional, one button for a clean restart, separate same-PC monitor view with locally stored daily scores.

## Art direction
1. Cabinet view: `[type / launch] [large live 3D circuit]` — spectators read the game world from a distance.
2. Pilot HUD: `[ full-bleed cockpit + instrumentation ]` — immersive but slower to learn and weaker on the booth screen.
3. Track controller: `[timetable diagram over a panoramic track]` — strategic, less kinetic for a 60-second run.

Choose 1, then give the full stage to the player during the run. Observatory blue #122640, chalk #e7edf7, electric lime #dafa67, hazard amber #ff9864, distant sky #6c86ad. Barlow Condensed for the title and time; Space Grotesk for controls. One focal point: the three-lane runway vanishing into a lit airborne ring. No stock art or Cloud9 branding. Original Blender ship, encoded sounds, geometry, and bundled fonts. Mobile maintains one-screen play with large directional buttons.

## Acceptance
Fresh booth session → start by button → arrow/tap moves courier → score/combo change from real collisions → 60s score screen → save/skip → second run starts clean. Separate monitor updates and storage persists with WAN cut. Browser QA on desktop and emulated touch/rotation; automated scoring, timer, and leaderboard cases. No claims of production deployment, physical-device QA, or JetBrains use without evidence.
