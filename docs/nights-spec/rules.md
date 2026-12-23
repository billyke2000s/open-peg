# Rules and scoring

**Likely** unless marked: read directly in the code, not run. Values from data files or run functions are **Confirmed**.
Shot score, style shots, the streak and ball awards were run on 500 made-up games ([README](README.md)) and are Confirmed.

## Peg colours

| Finding | Address |
| --- | --- |
| At level start every peg becomes unhit, solid and visible, whatever the file says | `00468e50`, `0049f6c0` |
| Only `variable` pegs can become orange (7,329 of 7,768). The rest keep an orange set in the file; a purple or green set there turns blue unless it is the newest Adventure level. **Confirmed** | `00468e50` |
| Variable pegs are mixed with 1,000 swaps of two random places, then taken from the end until the board has 25 orange, or `NumOrange`. **Confirmed** | `00468e50`, `00466b10`, `00408460` |
| Green, picked after the purple: 2 (1 in Duel, replaced once per board, at the turn after it is hit). Any blue peg above y = 350, or a blue variable one if there are none. The list is mixed, then read twice: first for pegs at least 150 from the last green, then for any. From the second Adventure board on. **Confirmed** | `004692c0`, `0046b6f0` |
| Purple: 1, one set in the level file first, else a random blue peg; moved after every shot that hit a peg. From the third Adventure board on. **Confirmed** | `00469600`, `0046b6f0` |

## Shot score (`004701b0`, `00468200`, `0046a060`)

| Peg | Points |
| --- | ---: |
| Blue, green | 10 |
| Orange | 100 |
| Purple | 500, or 100 when the multiplier is 100 |

| Orange pegs left before the hit | 16+ | 11-15 | 7-10 | 4-6 | 1-3 | 0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Multiplier | x1 | x2 | x3 | x5 | x10 | x100 |

The multiplier table is Confirmed (`0046a060` run for 0 to 25 oranges). With `ClearLevel` set, x100 does not apply and the multiplier stays at x10.

**Shot score = (sum of points x multiplier) x number of pegs hit**, plus style points. The game adds
`hits * value + running sum` on each hit (`004708b4`-`004708d4`), which equals that product, and shows it
as `"%s x %d Pegs"` (`00471ca0`).

## Balls

| Finding | Address |
| --- | --- |
| 10 balls, or 6 each in Duel, or `Balls` in a challenge | `00469890`, `00408460` |
| Bucket catch: +1 | `00470ea0` |
| A shot passing 25,000, 75,000 and 125,000: +1 each. Not once the board is won | `00468200` |
| Total miss: ball returned if `random % 100 <= 60`, or `<= 80` with none left, so 61% or 81%. Always returned until the profile has seen its first miss. Single-player only | `00476250`, `004762c0`, `00475b90` |
| `NoFreeballs` stops all three | `00470ea0`, `00468200`, `00475b90` |

## Bucket

Confirmed from `_base.dat`; motion covered by the mover test. Catch area 130 x 20 centred at y = 556. `x = 326 + 260 cos(2 pi (t/600 + 0.25))`, a 6-second cycle starting at the centre and moving left. The rims are two solid polys at y = 546.5, `bouncy` 0.75.

The travel narrows to 130 with flippers or 200 with the pyramid, and eases back to 260 (`0046aa40`, `00472b10`). Likely.

## Style shots

Points are Confirmed (`00428150` single, `004281b0` Duel). Conditions are Confirmed (run), except Shock It to Me. Double Power's name was run for each Master.

| Shot | Single | Duel | Condition |
| --- | ---: | ---: | --- |
| Long Shot | 25,000 | 5,000 | First two pegs hit are both non-blue and more than 200 apart. Also given if one blue peg is touched within 10 ticks before the second |
| Super Long Shot | 50,000 | 10,000 | As above, more than 450 apart |
| Double Long Shot | 25,000 | 10,000 | Third peg also non-blue, both gaps over 200 |
| Off the Wall | 25,000 | 5,000 | First peg is non-blue and hit more than 40 ticks after the wall |
| Extreme Slide | 50,000 | 5,000 | 12 brick hits in one slide. The slide timer depends on speed |
| Flipper Maniac | 25,000 | 5,000 | 4 pegs, each the first after a flipper touch |
| Orange Attack | 50,000 | 5,000 | Orange hit in one shot, by number left at the start: 31+ needs 15; 21-30, 10; 16-20, 9; 11-15, 8; 7-10, two fewer than all; 5-6, one fewer |
| Cool Clear | 50,000 | 5,000 | Every peg cleared, when the first ball has hit at least two pegs itself this shot, one of them orange. Never in a Duel |
| Kick the Bucket | 25,000 | 5,000 | Last orange by a ball that has touched the bucket rim, unless exactly two balls are in play |
| Lucky Bounce | 25,000 | 2,500 | Caught more than 150 ticks after its first rim touch, with a peg hit. 50 if it touched the rim again, and 60 or 20 if it has since been above y = 395 |
| Hot Stuff | 25,000 | 5,000 | Caught after touching the bucket cover with a fireball |
| Free Ball Frenzy | 100,000 | 10,000 | Second bucket catch in a shot |
| Free Ball Skills | 5,000 | 2,500 | Caught after hitting exactly one peg, or two hit within 20 ticks of each other and caught within 50 |
| Mad Skillz / Crazy Mad Skillz | 25,000 / 100,000 | 5,000 / 10,000 | 5th / every 10th turn in a row in which the **first** ball hit a peg and was caught. Another ball's catch does not count and does not keep the row going |
| Hat Trick | 10,000 | 2,500 | Caught while wearing the magic hat, with a peg hit |
| Pyramid Pickup | 10,000 | 5,000 | Caught after touching a pyramid ramp |
| Eye of the Pyramid | 10,000 | 5,000 | Caught directly with the pyramid active, with a peg hit |
| Double power | 25,000 | 2,500 | Both greens in one shot. The name depends on the Master, see [screen.md](screen.md) |
| Multiball Madness | 25,000 | 5,000 | Exactly two balls in play when the last orange is hit, or a green hit with Multiball after Fever has started that makes two |
| Shock It to Me | 25,000 | 5,000 | An Electrobolt that hits 12 pegs or more (`0046e1ed`) |
| Bucket Bonus | 0 | 2,500 | Bucket catch in Duel. The nth bucket catch of the board, both players counted together, pays 2,500 x n (`0046f789`) |
| Mega Shot Bonus | 0 | 2,500 | Passing 25,000, 75,000 or 125,000 in Duel |

## Fever (`0046f1d0`, `004713c0`, `00475350`)

- Starts when the last orange is hit, or every peg with `ClearLevel`. The bucket goes and five holes move half a mover cycle: up 60 units, from y = 622 to 562, in 10 ticks (Likely).
- Holes are centred at x = 65, 197, 325, 452, 578, each 80 x 18, worth 10,000 / 50,000 / 100,000 / 50,000 / 10,000. Between them are round bumpers of radius 37. Confirmed from `_base.dat`.
- Clearing every peg makes all five worth 100,000. Duel halves the values in the file.
- Each unused ball pays 10,000, or 5,000 in Duel. The shot score first counts up from 0, in steps of 10, 100, 200, 1,000 or 5,000 a tick that grow with what is left, then the balls follow, one every 10 ticks (`004758b0`).
- Near the end the game flies a copy of each ball 4 ticks ahead, bounces included. If a ball 10 units bigger would touch the last peg on the next tick, time slows to a tenth (`0040dac0`, `00493700`, `00471b80`). It looks when one peg is left, or up to 5 for Space Blast and 2 for Flower Power (3 when every peg must go), and then a green that would finish the board counts too (`0040de20`, `0040d890`, `0040da80`).
- The slow clock adds its speed, 100 at first, every 10 ms frame and moves the board each time it passes 1,000 (`0040e2c0`). It holds for 100 frames, then gains 20 a frame. The panel, the tube and the words keep full speed.
- In Fever it climbs by 1 a frame to 500 and stays there until every ball is below y = 400 and no faster than 3, then climbs by 1 a frame to full speed (`0046f1d0`, `00471620`).
- A click in slow motion ends the hold and turns slow motion off until the next turn, Fever's too (`00472240`).
- A peg adds `value x pegs hit so far + the new sum` to the shot. Points already there, as from a Fever hole, stay (`004701b0`).

## The ball tube (`00466090`)

Each ball has a height and a speed. The spring holds the lowest one at `410 + 3 x balls landed`; the others stack 20 apart above it.
Each tick a ball in the air gains 0.15 speed. The lowest one bounces with 0.35 of its speed if that was 1 or more. Two that meet
share 0.375 of their speeds, unless that is under 1. A new ball drops in at y = 100. Loading squeezes the spring for 20 ticks, then
throws the top ball up at 15 and the rest at 1.5; the ball is in the cannon when it passes y = 130, or after 60 ticks.
Confirmed (run): every height and speed to the last bit, in the 53-bit arithmetic of the test rig.

## End of a shot and of a board

| Finding | Address | Confidence |
| --- | --- | --- |
| Hit pegs vanish in the order they were hit, 50 ticks after the shot ends (25 after a Duel shot with no orange). Gap between pegs: `8 - left/10` ticks, kept between 1 and 5. Once the board is won, the pegs nobody hit vanish as well | `00474a60`, `00471ca0` | Confirmed (run) |
| Pegs taken away during the shot to free a stuck ball are still counted, one pop each, before the ones left. Not on a shot that is short of an orange | `00474a60`, `00471ca0` | Confirmed (run) |
| Triple score: 124 ticks more after the last peg. The two extra shares are added on the 74th, and can pass a free ball step | `00475b90` | Confirmed (run) |
| The points go to the score at once. The panel starts to count 110 ticks later, 140 with style points or after a lost share with a peg hit, in the same steps as Fever's count, or 5,000 a tick once the board is over | `00475b90`, `004665d0` | Confirmed (run) |
| Total miss: the coin turns 9 degrees a tick from a random angle, and from tick 101 stops at the first right side up. Tails goes to the next turn, heads adds a ball first | `0045b4b0`, `004762c0` | Confirmed (run) |
| Next turn: as soon as the ball tube is still, but not before 150 ticks in Duel | `004763d0` | Confirmed (run) |
| The cannon is empty until the spring has sent up the top ball. The button works 28 ticks after that; before then a click does nothing | `00466090`, `00473790`, `00472240` | Confirmed (run), the ignored click Likely |
| Fever's count starts 120 ticks after the last peg, or 100 without 3D drawing, and rests 20 ticks before the first ball | `004758b0`, `00475350` | Confirmed (run) |
| The end screen waits until the panel shows the full score, and 100 ticks more | `00476420` | Likely |
| Firing: the ball leaves 8 ticks after the button, with the `guncock` sound at once. Zen Ball and the CPU do not wait | `00476d60` | Likely |
| Try Bonus: 100,000 on the first try, 50,000 on the second, 25,000 on the third, then nothing. Adventure only | `00476b70` | Confirmed (run) |
| Efficiency Bonus for finishing Adventure: `(50 - retries) x 200,000`, never below 100,000 | `0041b190` | Likely |
| Ace score: third column of `stages.cfg`. Reaching it exactly is enough | `0046be60` | Confirmed from the file / comparison Likely |

## Unknown

- A tenth power slot (`0046aa40` case 9, `00475060`) pushes every ball up by 0.1 a tick while a button is held. No Master uses it.
