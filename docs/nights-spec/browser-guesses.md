# Guesses in the current browser game

Everything in the Nights version of the browser game that was estimated, and what the game does. Nothing
here has been changed yet. "Wrong" means the finding contradicts it.

## Levels

Measured on the 61 boards in `main.pak`.

| Browser today | Nights | Verdict |
| --- | --- | --- |
| `build.py` splits files with byte patterns and searches for plausible numbers | One exact format ([level-format.md](level-format.md)) | Wrong: all pegs found on only 43 of 61 boards, 201 pegs missing, 147 invented |
| `motion.py` guesses where a movement record starts | Exact record, with pauses, second radius, swing angle and parents | Wrong for 334 of 792 moving pegs |
| Types 14 and 15 and all negative types are not recognised, so those pegs stay still. Type 6 swings a fixed ±1 radian. Types 1, 3, 4, 5, 11 and 13 run in a different direction or start point | [Mover table](level-format.md) | Wrong |
| Every brick is a straight capsule | Mostly curved: across all 73 files 3,036 of 3,472 are arcs and 21 have a flat inner side | Wrong |
| Fixed bricks take their angle only when a byte test passes | `brickrotation`, `angle` and `radius` | Wrong |
| Positions limited to 646 x 543 | 650 x 560 | Wrong |
| Walls: polys and lines that match a size test, plus side limits | Every solid poly and line, the base walls, and one-sided edges | Wrong |
| Portals: exit speed x0.45 or x0.65, at least 100, and always downward | Same velocity after a 20-tick wait | Wrong |
| Any peg can be orange | Only `variable` pegs | Wrong: 439 of 7,768 are fixed |
| Emitters, solid non-peg circles, crumbling pegs ignored | All exist in the files | Missing |

## Physics

Browser speeds are per second. At 100 ticks a second Nights' values are 400 launch, 500 gravity and 1,500 cap.

| Browser today | Nights | Verdict |
| --- | --- | --- |
| Launch speed 530 | 400 | Wrong |
| Gravity 430 | 500 | Wrong |
| Ball radius 7 | 6 | Wrong |
| No speed limit | 1,500 | Wrong |
| Ball starts at the cannon pivot (323, 18) | 92 from the pivot (325, 30) | Wrong |
| 240 steps a second, tests overlaps after moving | 100 steps a second, sweeps to the exact contact | Wrong |
| Pegs return 0.89 | 0.80 of the closing speed; soft touches roll | Wrong |
| Bricks and walls return 0.89, sliding speed kept | Whole velocity x0.82, or slide below 1.4 a tick | Wrong |
| Side walls 0.93 | 0.75 of the whole velocity | Wrong |
| Moving pegs hit like still ones | Their speed is added | Wrong |
| A hit peg vanishes when touched again 1.6 s after its first hit | Pegs clear when the ball stays within 2 units for 50 ticks, or after 1,500 ticks | Wrong |
| A shot ends after 25 s, and that can count as a bucket catch or Fever hole | No such limit found | Wrong |
| Aim limits 0.04 to 3.10 rad | -0.122 to 3.264 rad (7 degrees above level) | Wrong |

## Bucket and Fever

| Browser today | Nights | Verdict |
| --- | --- | --- |
| `323 + 263 sin(1.35 t)`, a 4.65 s cycle | `326 + 260 cos`, a 6 s cycle | Wrong |
| Rim is a box that multiplies speed by 0.84 and adds 55 sideways | Two solid shapes, `bouncy` 0.75 | Wrong |
| Catch: within 52 of the centre when the ball passes y = 542 | 130 x 20 area centred at y = 556 | Wrong |
| Bucket cover is a flat line | A curved brick from `_base.dat` | Wrong |
| Fever: score by dividing the screen into five equal parts | Five 80-wide holes with round bumpers between | Wrong |

## Scoring and balls

| Browser today | Nights | Verdict |
| --- | --- | --- |
| Shot score is the sum of peg points. The notes call the hit-count multiplier a corrected bug | Sum **times pegs hit** | Wrong |
| Free balls at 25,000 / 75,000 / 125,000, but tested on the unmultiplied score with style points | Same thresholds on the multiplied score | Wrong input |
| Total miss returns the ball 50% of the time | 61%, or 81% on the last ball | Wrong |
| 25% Duel penalty on this board's score, rounded down | 25% of the Duel score, rounded down to a multiple of 5 | Close |
| Peg values and multiplier steps | Match | Right |
| Style shot points | Match | Right |
| Unused balls: 10,000 each. In Duel, 5,000 for every second ball | 10,000, or 5,000 for every ball in Duel | Wrong in Duel |
| Long Shot 215 and 431 units | 200 and 450 | Wrong |
| Orange Attack: 65% of the oranges left | A fixed table | Wrong |
| Off the Wall: 129 units from the wall | More than 40 ticks after it | Wrong |
| Free Ball Skills, Extreme Slide, Kick the Bucket, Lucky Bounce and Mad Skillz conditions | See [rules.md](rules.md) | Partly wrong |
| Two greens per Duel board | One, replaced each turn | Wrong |

## Powers

| Browser today | Nights | Verdict |
| --- | --- | --- |
| Multiball copies the first ball with its speed reversed | New ball from the green peg at (±0.75, -3.5) | Wrong |
| Space Blast radius 85 | 100 | Wrong |
| Flower Power: first pegs in the list | At least 2, nearest to the green peg first | Wrong |
| Spooky Ball returns with a fixed downward speed | Keeps its direction, capped at 3 | Wrong |
| Fireball removes pegs at once | Passes through them and they vanish at once | Right |
| Pyramid widens the catch range to 95 | Real ramps, and the bucket travels less | Wrong |
| Flippers are drawn lines that set a fixed speed | Two solid shapes turning 30 degrees | Wrong |
| Magic Hat adds 6 to the peg radius | A radius 20 object that trails above the ball | Wrong |
| Electrobolt jumps to the nearest peg within 105, 12 times | A widening beam towards the bucket | Wrong |
| Zen tests 33 angles within ±0.096 rad | 241 within ±0.12 rad | Wrong |
| Lucky Spin: equal chance of four results | Hat 50%, Tripler 25%, random power 25% | Wrong |

## Modes

| Browser today | Nights | Verdict |
| --- | --- | --- |
| CPU tries 9, 19, 33 or 47 evenly spaced angles and ignores its own bounce errors | Aims at pegs, simulates, weights and adds error | Wrong |
| First player always starts | Random | Wrong |
| Unlocks at 1, 5 and 15 boards | Duel after stage 1, demo after stage 2, Challenge after stage 3 | Wrong |
| `ScoreCeil` allows an equal score | Must be below | Wrong |
| Challenges read from `trophy.cfg` | Same fields | Right |

## Setup and pages

`setup.py` needs all three games. Beyond that, `catalog.py`, `geometry.py`, `interface.py`, `story.py` and
`bonuses.py` loop over all three, `play.js` takes sounds from `Deluxe/`, `modes.js` takes portraits from
`Deluxe/`, and `game.html` shows the Deluxe logo.
