# Five-minute booth check

Use a fresh **test browser profile** so test nicknames never appear in the real event board. Use normal hardware acceleration on the event PC, a browser with WebGL 2, and the same browser profile + origin for the pilot and spectator windows. Closing the server stops local play; disconnecting WAN does not. If the target PC has an older renderer, load `/?quality=lite` on the pilot window only.

1. Put a newcomer in the seat without explaining the route. Ask only: “Can you deliver a signal?” Note time to first delivery and which shape or instruction they misunderstood. Don’t turn a missed ring into a verbal tutorial during this observation.
2. Let the pilot finish. Have them save or skip. Ask a second person to press **Next pilot**, point to their own racer and the echo, then try to beat it. Note if either pilot voluntarily asks for a rematch. Do not infer replayability from the automated tests.
3. Ask someone standing at the second display to name the live pilot’s score and whether they are ahead. Switch the pilot screen between portrait and landscape on a **physical phone** if that is an intended venue device. The supplied touch test is emulation only.

## Genuine JetBrains work still needed

No JetBrains session is claimed for the Hermes/Blender work. A meaningful follow-up: open this root in WebStorm; debug the first missed delivery in `Run.advance`; use the playtest to decide whether a sector needs a longer entry/exit gap. Run the current tests and build in the IDE and record the actual decision and evidence in `AI_SHOWCASE.md`. Do not write the case study as if that session happened. A real JetBrains tool is required for the main challenge; a bonus case study is separate.
