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
| [replay-format.md](replay-format.md) | Saved replays and the eight recorded shots, and what they show |
| [menus.md](menus.md) | Main menu, level picker and challenge room |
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
| Which pegs become orange, purple and green, at the start and on later turns (`record_colours.py`, `compare_colours.mjs`), given the same random numbers | 3,252 of 3,252 picks on 61 boards, 500 made-up games, 160 of them Duels: every peg the same colour |
| The end of a turn, from the ball leaving until the next one can be fired or the board is over (`record_turns.py`, `compare_turns.mjs`) | 600 of 600 made-up turns, 247,069 of 247,069 ticks: same stage, pegs lit, points, scores, panel, balls, tube, coin and loaded cannon. 300 are Duels, 138 end in Fever, 57 flip the coin |
| Turns with points from a Fever hole between pegs (`record_turns.py OUT_DIR 200`) | 200 of 200 turns, 85,137 of 85,137 ticks. 58 of them have hole points before a later peg |
| The words on screen through whole turns, with a fifth of them in a challenge whose boards share their balls (`record_turns.py`, `compare_turns.mjs`) | 550 of 550 turns, 234,729 of 234,729 ticks. Each word's text, font, colour, place, size, turn, age and fading: 33,422 of 33,422 times they were written down |
| The words each contact makes: points, style shots, powers, catches (`record_rules.py`, `compare_rules.mjs`) | 18,424 of 18,424 words in 400 games |
| Single words with random settings: how they move, fade, blink, swing and what they draw (`record_words.py`, `compare_words.mjs`) | 1,200 of 1,200 words, 50,835 of 50,835 ticks, 264,597 of 264,597 drawing calls. 45 whole numbers are one apart, from rounding |
| The words of every power, wheel prize and style shot, one function at a time | 196 of 196 |
| The panels: frame, tube, score windows, Fever meter, free ball meter and ball counter, with made-up values (`record_panels.py`, `compare_panels.mjs`) | 2,160 of 2,160 drawings with 29,501 of 29,501 drawing calls; 72,000 of 72,000 ticks of their 15 counters, the fading frames and the running lights |
| The Master and the cannon: head, pupils, power banner and lamp for all 11 Masters (`record_master.py`, `compare_master.mjs`) | 30,800 of 30,800 ticks, 20 values each; 7,374 of 7,374 drawings with 64,118 of 64,118 drawing calls |
| Seeing the last peg coming (`record_slow.py`, `compare_slow.mjs`) | 20,000 of 20,000 made-up balls on 200 boards, 2,513 of them seen coming. Moving pegs stand still in it, as in the game |
| The slow motion clock | 236,138 of 236,138 frames in 300 runs, half of them Fever |
| The tube of balls (`record_tube.py`, `compare_tube.mjs`) | 200,400 of 200,400 steps in 400 random runs, every ball's height and speed to the last bit |
| Effects: how 48 kinds of spark, ring, bolt, word and picture move and what they draw (`record_effects.py`, `compare_effects.mjs`). The game's own functions draw on a device that only writes the calls down | 229,938 of 229,938 ticks and 1,303,699 of 1,303,699 drawing calls in 2,304 random effects. Of the whole numbers in them, 537 are one apart, from rounding |
| What starts those effects, with every value and every random number drawn, and the trails behind a ball | 1,632 of 1,632 |
| Whole sets of effects: added, moved, slowed down, looked up and removed by the game's own manager | 1,200 of 1,200 steps in 30 sets; 1,740 of 1,740 starts |
| Electrobolt, 366 runs on 61 boards | 365 of 366, same pegs in the same order |
| Aim help, 1,500 random pointers | All within 0.0000003 rad |
| Balls and round pegs with made-up values: shadow, light, blinking, hat, fireball, sparks (`record_pieces.py`, `compare_pieces.mjs`) | 2,400 of 2,400 drawings with 8,516 of 8,516 drawing calls; 72,000 of 72,000 ticks of their counters and sparks |
| The end-of-level window with made-up results, in all four modes: texts, size, buttons, sliding, counting, drawing (`record_endlevel.py`, `compare_endlevel.mjs`) | 1,599 of 1,599 drawings of the window and 3,145 of 3,145 of its buttons, with 188,273 of 188,273 drawing calls; 267,103 of 267,103 ticks of the count, 11 values each; 13,864 of 13,864 places while it slides in and out; 400 of 400 texts. Not compared: which window a mode picks, the choice of tip, what the buttons lead to, and the Duel counting sound |
| Peg bricks from every level, and the same with other shapes: outline, texture strip, shadow, glow, light (`record_bricks.py`, `compare_bricks.mjs`) | 1,344 of 1,344 outlines; 12,096 of 12,096 texture strips and picture sizes, corners within 0.0003; 2,688 of 2,688 drawings with 2,715 of 2,715 drawing calls. The dots inside a picture are not compared |
| Every movement curve in the program, read by the original's own reader (`record_curves.py`, `compare_curves.mjs`) | 68 of 68 texts; 88,468 of 88,468 values and 7,866 of 7,866 steps, exactly equal |
| The start and end of a board on real levels: pegs coming up, the level's name, a click, help tips, prizes, the pegs behind the flippers, a plain window (`record_start.py`, `compare_start.mjs`) | 8,051 of 8,051 ticks of 40 starts; 8,011 of 8,011 drawings of the name; 480 of 480 tips; 160 of 160 endings; 34 of 34 clicks; 61 of 61 boards with Flippers; 6 of 6 windows. The font's own letter pictures are not compared |
| When a board is over, whether a challenge is passed, and which window follows, with made-up settings (`compare_start.mjs`) | 1,600 of 1,600 |
| Which pegs glow while an Electrobolt is aimed, and how brightly, 366 runs on 61 boards | 366 of 366, within 0.0001 |
| Balls at the two bouncier settings, 224 flights on 14 boards (`NIGHTS_BOUNCY`, `record_shots.py`, `compare_engine.mjs`) | 157,881 of 157,885 ticks within 0.01 units. The largest miss was 0.135 units |
| Scoring, balls, streak and 21 style shots: 500 made-up games, alone and in Duel (`compare_rules.mjs`) | 22,408 of 22,408 contacts give the same shot score, sum, hits, style points, balls, streak and pegs left |
| CPU: points for a test shot (`compare_cpu.mjs`) | 5,059 of 5,059 contacts |
| CPU: which finished shot it picks, and its aiming error | 4,000 of 4,000 choices |
| CPU and Zen Ball: the angles tried, on 240 boards | 10,329 of 10,329 within 0.000002 rad. For 42 Electrobolt boards only the number of tries and their delays were compared |
| CPU flipper timing (`compare_misc.mjs`) | 119,700 of 119,700 ticks |
| Two balls meeting | 2,000 of 2,000 |
| Magic Hat flight | 7,200 of 7,200 ticks |
| **Shots recorded by the running game** (`compare_replays.mjs`): 8 files, 7 different shots, with flippers, a fireball, moving pegs and Fever bumpers | 4,945 of 5,030 ticks within 0.001 units, largest miss 0.063. 57 of the 85 misses come from one open question, in [replay-format.md](replay-format.md) |
| Who starts each Duel board (`check_rules.py`) | The other player from last time, 5,800 of 5,800 |
| Aim limit, multiplier, board unlocks, flipper swing, Lucky Spin wheel, Try Bonus (`check_rules.py`) | Match the spec |

The mover, brick and ball rows use the reference model in `physics-model.mjs`. `compare_engine.mjs` repeats the brick and ball
rows with the files the browser loads, `engine/physics.js` and the generated board data, and gets the same ball counts. The other rows use the browser's own `engine/` files.

**Not compared with native code:** the few lines that decide when to look for the last peg (read only), the wait for Fever's sparks before its count, which pegs the hat reaches, CPU test shots that set off
Space Blast, Flower Power, Multiball or an Electrobolt, the hidden aim help, which board events start an effect, the rays and stars of Fever when 3D is off, and everything on [screen.md](screen.md) except the effects, words, panels, Master, balls, pegs, bricks, windows and the start and end of a board above. They follow the spec. `npm run nights` checks some of them against it.

**Limits.** The test drives the game's object, ball and collision functions in the order the board tick uses, but
supplies its own nearby-object list instead of the game's. It covers one ball, no powers and no
flippers. The rule and CPU runs use made-up contacts and made-up finished shots, handed to the game's own functions with sound, text and effects cut off; the running game may never produce some of them. Shock It to Me was not run, and Crazy Mad Skillz came up once. The power runs use peg colours drawn by the test, and peg positions at the start of the board. Only the eight recorded shots come from the running game. Over a whole flight tiny rounding
differences grow, so a model that matches each tick can still end elsewhere: 204 of 488 flights stayed
within 1 unit from launch to exit.

```powershell
pip install unicorn pefile
python level_format.py
python replay_format.py
python tools/nights/compare_levels.py
python tools/nights/record_shots.py C:\temp\peggle     # must be outside this repository
node tools/nights/compare_physics.mjs C:\temp\peggle
node tools/nights/compare_engine.mjs C:\temp\peggle
python tools/nights/check_rules.py
python tools/nights/record_powers.py C:\temp\peggle
node tools/nights/compare_powers.mjs C:\temp\peggle
python tools/nights/record_rules.py C:\temp\peggle 500   # about 4 minutes
node tools/nights/compare_rules.mjs C:\temp\peggle
python tools/nights/record_cpu.py C:\temp\peggle
node tools/nights/compare_cpu.mjs C:\temp\peggle
python tools/nights/record_misc.py C:\temp\peggle
node tools/nights/compare_misc.mjs C:\temp\peggle
```
