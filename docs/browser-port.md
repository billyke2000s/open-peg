# Browser port notes

The browser implementation is an independent JavaScript game built from locally generated data. It is separate from the native pseudocode exports in `Decompiled/`.

**Nights has its own engine** in `engine/`, written from [nights-spec](nights-spec/README.md). `bootstrap.js` loads it for Nights and the earlier `play.js` for Deluxe and Extreme. Unless a paragraph says Nights, the approximations below describe Deluxe and Extreme.

## Current play flow

Choose an edition, a profile, and a mode. Adventure resumes at the saved board. Quick Play lets you change boards above the canvas. Duel offers local play and four CPU difficulty levels. Each player gets six balls. A bucket catch awards Duel points rather than returning a ball. Enable **Use Adventure unlocks** for profile-based restrictions; the default keeps modes accessible. Adventure notes below the board contain the chapter introduction and level tip. Challenges use the selected entry from the extracted trophy configuration.

Aim with the pointer or arrow keys. Click or press Space to fire. Click during a flipper shot to flip; in Nights, hold the mouse button or Space. On a touch screen, drag to aim and let go to fire (Nights). Escape opens the menu. Replay shows the last completed shot at 30 samples per second until the next launch or board reset. Click **Stop**, the canvas, or press Space to exit replay. Replays stay in memory.

Restart resets the entire challenge run. Multi-board challenges with an explicit ball count carry remaining balls forward. Tri Duel entries with `ScoreReset=false` compare cumulative scores after the last board. The CPU samples 9, 19, 33, or 47 launch angles by difficulty. These are browser implementation choices based on the challenge catalog; they have not been verified against native gameplay.

Progress belongs to the current browser profile and local browser storage. Moving the folder or clearing browser storage can make saves unavailable. Windows saves are separate.

## Edition data

The extracted stage catalog contains 55 Deluxe, 60 Nights, and 10 Extreme campaign boards. Nights also uses Tilt with Hu4 artwork for Pinball Wizard. `stages.cfg`, `characters.cfg`, and `trophy.cfg` supply the campaign order, character information, and challenge fields.

The browser's binary level parser uses heuristics. Moving objects, brick geometry, collision surfaces, and timing need comparison with native gameplay. Some obstacle types remain absent. Fourteen portal entrances on seven boards use decoded positions. Exit speeds, direction, timing, portal effects, and artwork offsets are approximations. Physics, powers, CPU strategy, stage restrictions, challenge conditions, style triggers, bonus sequences, menus, and animations are partial. The campaign uses extracted text in a simplified notes view. Master availability is inferred from stage order. Native unlock logic, saved replay files, and original save compatibility remain incomplete. Music uses rendered tracker audio with approximate sequencing and missing effects.

## Evidence and implementation notes

- A scoring audit found and corrected a duplicate hit-count multiplication in per-shot totals. Per-peg values are already accumulated in points, so totals now apply the Master multiplier once.
- Deluxe physics constants were observed in the embedded executable: peg radius at `0x00649d78` (6), gravity at `0x00649d80` (0.05), and constructor speed at `0x005e01f8` (4). Converting the 10 ms framework update assumption to seconds while integrating at 240 Hz is a browser approximation.
- Deluxe peg and wall response use Thunderball's 0.82 default bounce. This is not a native trajectory comparison. Nights and Extreme retain earlier physics estimates.
- Score table offsets in the embedded images are `0x4bc4` and `0x4c08` for Deluxe, `0x4c94` and `0x4cd8` for Extreme, and `0x28150` and `0x281b0` for Nights. Label switch tables are at `0x6b84c`, `0x6b40c`, and `0x6fd00`. The browser uses edition-specific `bonuses.js` generated locally.
- English manuals describe six balls per player in Duel, reduced Fever payouts, and missed-orange deductions of 30% for Deluxe and 25% for Nights and Extreme. Penalty rounding and timing, CPU strategy, and bucket award growth are browser approximations. The Nights challenge page opens after 15 Adventure boards when restrictions are enabled.

## Local data tools

`setup.py` runs the extraction scripts in the required order. Individual scripts remain available:

- `pak.py` reads the installed `main.pak` archives.
- `nights_data.py` builds the Nights boards, artwork and music through the strict reader in `level_format.py`.
- `nights_fonts.py` reads the Nights bitmap fonts for `nights_data.py`.
- `build.py` extracts Deluxe and Extreme boards, artwork, sounds, and geometry inputs.
- `catalog.py` extracts campaign order, characters, challenge configuration, and sounds.
- `interface.py` extracts menu and interface images.
- `geometry.py` rebuilds wall geometry, portal data, and sprites.
- `story.py` extracts the campaign text.
- `bonuses.py` reads score tables and labels from the embedded executables.
- `motion.py` reads moving-object records; `inspect_game.py` and `build.py` contain version-specific parsing offsets.

Do not assume the fixed offsets in `bonuses.py` or `inspect_game.py` apply to other executable versions.

## Existing browser checks

Browser checks use Playwright Core and a local Chrome installation; `CHROME_PATH` picks another one. All but `npm run nights` need generated local data, and editions without it are skipped. From `npm run verify` down to `npm run smoke`, the checks cover Deluxe and Extreme only.

| Command | Coverage |
| --- | --- |
| `npm run nights` | Nights rules against the spec on made-up boards, and whole games with every Master |
| `npm run nights-browser` | Nights page: mouse, touch, music, replay, all 61 boards, every Master, CPU level and challenge, saved progress |
| `npm run verify` | Loads board data, exercises powers and challenges, checks Tilt selection, and simulates Duel and Adventure state changes |
| `npm run regression` | Challenge routes, ball carryover, retries, cumulative scores, Duel ball separation, bucket rules, powers, clear-all finales, and corrupt profile recovery |
| `npm run scoring` | Per-shot peg totals, Duel threshold bonuses, and ball deductions in all editions |
| `node physics.cjs` | Edition launch speed and peg restitution |
| `node fever.cjs` | Fever scoring boundaries |
| `node campaign.cjs` | Campaign and mode checks |
| `node portals.cjs` | Extracted portal entrances, destination previews, and wall reflection |
| `node trajectory.cjs` | Predicted versus simulated browser positions before a second hit or bucket region; both paths are browser code |
| `npm run smoke` | Music playback, real-time shots, replay isolation, and profile reloads in each edition |
| `npm run source-viewer` | Search and navigation in the static pseudocode explorer |

Passing these checks does not prove native gameplay parity. The aiming guide shares browser flight, wall, portal, and peg-contact routines with live shots; power effects, bucket contact, and flipper actions are outside the prediction.

