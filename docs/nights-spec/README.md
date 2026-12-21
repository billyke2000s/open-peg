# Peggle Nights behaviour spec

What the installed game does, written for the original JavaScript engine in `engine/`. It covers one build only: the
image embedded in `PeggleNights.exe` with SHA-256
`63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c`. Addresses are virtual addresses in it.

| File | Covers |
| --- | --- |
| [level-format.md](level-format.md) | Every object, field and movement type in level files |
| [physics.md](physics.md) | Tick, launch, gravity, contacts, bounces, movers, stuck balls |
| [rules.md](rules.md) | Peg colours, bucket, scoring, free balls, style shots, Fever |
| [modes.md](modes.md) | Powers, Duel, CPU opponents, challenges, unlocks |
| [screen.md](screen.md) | Where artwork is drawn, and how the music follows the board |
| [browser-guesses.md](browser-guesses.md) | Every guess in the old browser version, the finding that replaced it, and the estimates that remain |

## Confidence

- **Confirmed**: read in the code *and* checked by running that function, or a complete chain of them, in isolation; or a value stored in the user's data files.
- **Likely**: read in the pseudocode or disassembly only. The reading is direct, but nothing was run to check it.
- **Unknown**: not found, or not understood well enough to build from.

## What was run

`tools/nights/` loads the image into the Unicorn CPU emulator and calls single functions. The game itself
is never started and no Windows API runs.

| Check | Result |
| --- | --- |
| Level reader against the game's loader (`compare_levels.py`) | 73 of 73 files (62 in `main.pak`, 11 in the Spring pack), 8,077 objects, 175,702 field comparisons, 0 mismatches. Every file is read to its last byte |
| Mover position and angle, 61 boards at 6 times each | 14,148 of 14,148 within 0.01 units |
| Brick outlines | 3,011 of 3,011 within 0.001 units |
| Ball, one tick at a time, 488 flights on 61 boards | 334,327 of 334,526 ticks within 0.01 units; 71,425 of 71,619 ticks with a contact. The largest miss was 0.85 units |
| Space Blast, Flower Power: 366 runs each on 61 boards (`compare_powers.mjs`) | 366 of 366 each, same pegs in the same order |
| Electrobolt, 366 runs on 61 boards | 365 of 366, same pegs in the same order |
| Aim help, 1,500 random pointers | All within 0.0000003 rad |
| Aim limit, multiplier, board unlocks, flipper swing, Lucky Spin wheel, Try Bonus (`check_rules.py`) | Match the spec |

The mover, brick and ball rows use the reference model in `physics-model.mjs`. `compare_engine.mjs` repeats the brick and ball
rows with the files the browser loads, `engine/physics.js` and the generated board data, and gets the same ball counts. The power rows use `engine/powers.js`.

**Not compared with native code:** scoring order, style shots, turn flow, CPU and Zen choices, Fever timing, the hat, flippers, ball-to-ball hits and everything on
[screen.md](screen.md). They follow the spec, and `npm run nights` checks that they do.

**Limits.** The test drives the game's object, ball and collision functions in the order the board tick uses, but
supplies its own nearby-object list instead of the game's. It covers one ball, no powers and no
flippers. The power runs use peg colours drawn by the test, and peg positions at the start of the board. It has not been compared with a recording of the running game. Over a whole flight tiny rounding
differences grow, so a model that matches each tick can still end elsewhere: 204 of 488 flights stayed
within 1 unit from launch to exit.

```powershell
pip install unicorn pefile
python level_format.py
python tools/nights/compare_levels.py
python tools/nights/record_shots.py C:\temp\peggle     # must be outside this repository
node tools/nights/compare_physics.mjs C:\temp\peggle
node tools/nights/compare_engine.mjs C:\temp\peggle
python tools/nights/check_rules.py
python tools/nights/record_powers.py C:\temp\peggle
node tools/nights/compare_powers.mjs C:\temp\peggle
```
