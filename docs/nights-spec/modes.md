# Powers, Duel, CPU, challenges and unlocks

**Likely** unless marked: read in the code, not run.

## Powers (`0046e9c0`)

Masters and their powers come from `characters.cfg` (Confirmed). "Turns" is what one green peg adds. Counters drop by one when the player's next turn starts.

| Power (Master) | Turns | What it does | Status |
| --- | ---: | --- | --- |
| Super Guide (Bjorn) | 3 | Longer aiming line. Adds 4 if none is active, since the current shot uses one | Likely |
| Multiball (Jimmy) | now | New ball at the green peg with velocity (±0.75, -3.5), going to the side away from the first ball. If the first ball wears the Magic Hat, so does the new one | Likely, `0046c400` |
| Pyramid (Kat Tut) | 5 | Ramps from `_base.dat` beside the bucket; bucket travel narrows to 200 | Likely |
| Space Blast (Splork) | now | Hits every peg whose centre is within **100** of the green peg | Confirmed (run), `0046c610` |
| Flippers (Claude) | 3 | The two flipper polys, turning 30 degrees; bucket travel narrows to 130. Pressing plays 15 ticks from 0 to 60 degrees and holds; releasing plays 15 ticks back. Pressing on the way down turns it round from where it is | Shapes and swing Confirmed (run and recorded shot); the turn-round Likely, `00472060` |
| Spooky Ball (Renfield) | 1 | On falling out, the ball returns at the same x and y = 10 with its speed capped at 3. If a simulated drop would hit nothing it adds a random sideways push, trying three times. The bucket is covered, as it is with Fireball | Likely, `00472cb0` |
| Flower Power (Tula) | now | Hits 20% of the remaining orange pegs, rounded up, at least 2 when 2 or more remain, **nearest to the green peg first** | Confirmed with 25 oranges (run); smaller counts Likely, `0046c9c0` |
| Lucky Spin (Warren) | now | Spins a wheel. See below | Odds Confirmed (run) |
| Fireball (Lord Cinderbottom) | next shot | The ball's radius grows to **11**. It passes through pegs, which **vanish as they are hit**, and still bounces off walls | Radius and walls Confirmed (recorded shot); the rest Likely, `00492cd0`, `00470340` |
| Zen Ball (Master Hu) | next shot | Plays 241 test shots and uses the best. See below | Likely |
| Electrobolt (Marina) | next shot | The first peg hit sends a bolt towards the bucket. See below | Confirmed (run) |

### Lucky Spin (`0046e2e0`, `004cba80`, `0046e5b0`)

The wheel has four quarters: Magic Hat, Score Tripler, Magic Hat and Random Powerup. It starts at a random whole degree, turns 0.15 rad a tick, and after a random 0 to 99 ticks starts to slow. Run from every start angle with 15 of the delays (5,400 spins), each quarter won exactly 1,350 times. So the chances are **Magic Hat 50%, Score Tripler 25%, Random Powerup 25%** (Confirmed). A spin takes 232 to 688 ticks.

A Random Powerup is an even pick from the Masters met so far, up to the 11th and leaving out Lucky Spin itself (`0046e890`, Likely).

### Magic Hat (`004926d0`, `00493950`)

Flight Confirmed (run), the rest Likely. The hat is a second ball-like object of **radius 20** that takes no part in bounces and hits every peg it touches. A follow point moves a quarter of the way to the ball each tick, and never sits lower than 2 units below it. The hat is 21 units above that point. It starts 200 units to the side nearer the middle and 200 above.

### Zen Ball (`004766a0`, `00476ba0`, `0044dda0`)

Likely. It simulates the player's own angle and 120 steps of 0.001 rad each way, so within 0.12 rad (6.9 degrees), scores each with the CPU rules below at skill 10, and uses the best one. If nothing beats the player's angle it says "No Improvement!". Otherwise "N% More Zen!", with N rounded up to a multiple of 10 and "MAXIMUM ZEN ACHIEVED!!" from 500. The search runs at tick 130 and the shot fires at tick 180. It does not allow for that wait, so on a board with moving parts the best shot can miss.

### Electrobolt (`0046d290`)

Confirmed: 365 of 366 runs on 61 boards hit the same pegs in the same order as `engine/powers.js`.

1. The line runs from the first peg hit to a target below the board: the bucket's x plus up to 32 units of lead towards where it is going, at y = 586 or about 512 once the bucket is charged (`00438910`, `00439330`; target Likely).
2. A peg counts if it is unhit, in front of the first peg, and within 50 units plus its size of the beam. The beam is two lines 7 units to each side of the target. Size is 10 for a blue round peg and 12 for others. For a brick it is 0.55 of the distance from its middle to its first corner, plus 3 unless blue.
3. Every peg on the beam is taken. The beam then widens by `w`, from 0 to 50, in steps of 0.25, then 0.5 from 12.5, then 1 from 25. At each width no more pegs join once the total reaches `ceil(15 (1 - w/50)^2.5 + 2)`.
4. Pegs are then hit from nearest to farthest.

Two slips in the original change the result and are copied in the model: the far end compares a y with an x coordinate, and both beam sides are scaled by the length of the first.

## Duel

| Finding | Address | Confidence |
| --- | --- | --- |
| 6 balls each, one green peg. The first board after the game opens has a random first player, then the other player starts every time | `00469890` | Confirmed: 5,800 of 5,800 boards |
| Turns alternate. A player out of balls is skipped | `0046b6f0` | Likely |
| No orange hit: lose `floor(score x 0.25 / 5) x 5`, and the shot scores nothing | `00475b90` | Likely; `floor` Confirmed (run) |
| Bucket catches and big shots give style points instead of balls | `00470ea0`, `00468200` | Likely |

`ScorePenaltyForNoOrange` replaces the 0.25 in a challenge, applies outside Duels too, and can be positive. The game's own notes say it does not work, and no challenge uses it.

## CPU opponents

The CPU copies the board, moves its moving parts 149 ticks ahead to the moment the shot will leave, and plays each candidate angle in the real physics (`0044dda0`, `0044f320`). Candidates, points, choice, error and flippers are Confirmed (run); the rest is Likely.

| Difficulty in the file | Skill used (`00407320`) |
| --- | ---: |
| -1 | -1 |
| 0 | 0 |
| 1 | 1 |
| 2 | 10 |

**Candidates.** 30 random angles, one in each equal slice of the aim range, from the right edge round to the left. With fewer than 10 oranges left it also aims straight at every orange, and those replace random ones when 4 or more remain. With 2 or 1 left it adds extra tries 0.01 rad apart, 1 or 4 on each side; with 3 or fewer the straight one is tried twice. At skill -1 it aims at every orange whatever the number, and never at random. It always adds one aimed at each green. With Electrobolt loaded it instead aims at up to 15 round pegs, each at 11 moments of the bucket's cycle, and may wait before firing. Each test shot runs for 500 ticks.

**Score of one test shot (`0044c9d0`).** Values are blue 10, orange 100, purple 500, times the multiplier, with purple capped at 10,000. For the CPU a green is worth 300 with Super Guide, Flippers, Pyramid, Spooky Ball, Fireball, Electrobolt or Zen Ball, 5,000 with no multiplier for Lucky Spin, and 100 otherwise. Each hit adds the running total again, as the real shot score does.

The CPU then discounts later hits. For the nth peg hit the value becomes `10 x value / (n + 2)`, or `10 x value / (n + 2 + oranges left)` when fewer than 3 remain. These discounts build on each other, because the reduced value is what later hits add again. Pegs after the 2nd, 3rd, 5th or 6th (skill -1, 0, 1, 10) are worth nothing. In a Duel an orange as the first hit counts four times. The last orange as the first hit counts one and a half times. At skill 10 a bucket catch adds 2,500, but only outside a Duel. Zen Ball uses full values, with 50 for a green.

Other contacts: a flipper ends the test. The bucket rim ends it below skill 10, unless the ball is a Fireball, which gets 5,000 each time; at skill 10 it costs 15,000 when one orange is left. A Fireball's first touch of the bucket cover gives 5,000, and a second touch ends the test. A pyramid ramp ends it at skill -1, and at skill 10 in a Duel cuts the points to a tenth when fewer than 3 oranges are left.

**Choosing (`0044f940`).** A shot that clears the last orange gets 25,000, or 100,000 in a Duel when the other player is less than 10,000 ahead. Below skill 10 that is cut to a twentieth unless one of the next three tests holds. Below skill 10 the score is also multiplied by 20 if the first peg hit is orange, by 10 if an orange follows within 25 ticks, or by 3 within 150, and doubled if nothing else was touched first. At skill -1 a shot that fails one of these is divided by 5, and one with orange first gets another 10 times. With Super Guide an orange within 50 ticks counts as first. In a Duel a shot that hits no orange scores 0. The highest score wins, except at skill -1, which takes a random one of the shots that go clean to an orange. If no shot scores, it aims at the orange with the most others within 100 units (`0044da10`).

**Error.** The angle is turned to a random side by 0.0001 rad, or 0.001 at skill -1:

- always at skill -1 and 0;
- at skill 1, when none of the three tests held, and otherwise 25% of the time;
- never at skill 10. With Super Guide it is cancelled 70% of the time.

**Flippers (`00473a00`).** With the Flippers active, each tick the CPU looks at every ball that is between y = 360 and 510 and either left of x = 95 or right of x = 565, in board units. It then flips by chance:

| Ball speed squared, whole number | First flip of the shot | Later flips |
| --- | ---: | ---: |
| Up to 5 | 11% | 3% |
| 6 to 10 | 21% | 6% |
| 11 or more | 41% | 11% |

It holds for 5 ticks. If the ball is within 40 of the inner limit and moving inward faster than 0.2, that is all. Otherwise it holds 100 ticks longer 10% of the time and 50 ticks longer 30% of the time. The next flip can come 50 ticks after the release.

**When it starts.** The search begins 100 ticks into the turn for the first shot of a board, and 150 ticks into later turns (`00473790`). It takes 50 ticks. The gun starts to turn 20 ticks later, by a tenth of the way each tick but at least 0.02 and at most 0.4 rad, and fires 100 ticks after the search. Likely.

## Hidden aim help

Likely, from `00476ca0`, `00476ba0` and `0044f940`. In a player's first Adventure the game quietly improves some shots. Nothing on screen says so.

- It needs few balls left, counting the one about to be fired:

| Board | Balls left or fewer |
| --- | --- |
| The very first board | 6 |
| After 2, 3 or 4 failed tries on stage 1 | 1, 2 or 3 |
| After 3, 4 or 5 failed tries on later stages | 1, 2 or 3 |

- It also acts on every shot while a Score Tripler is active, in any mode. It never acts when Super Guide is showing.
- When the button is pressed it plays the player's angle and 2 steps of 0.001 rad each way, or 3 on the first four boards, with the moving parts 8 ticks ahead. It scores them as skill 10 does and fires the best.
- A shot is thrown out if the difference would show: its first touch must come within 5 ticks of the one on the 40-tick aiming line.

## Challenges

`trophy.cfg` has 60 challenges. The game reads (`0047c0f0`):

`Levels Characters Opponents OpponentDifficulty Balls NumOrange Lives ScoreReset ClearLevel NoGreens FreeballCovered ScorePenaltyForNoOrange ThumbnailOverride BackgroundOverride ScoreReq ScoreCeil NoFreeballs NoForceWin NoEndOnWin GravityMod ProjSpeedMod StyleScoreReq UniqueStyleShotsReq StyleShots Powerups Desc InGameDesc SmallDesc`

`Lives`, `ScoreReset`, `ClearLevel`, `ScorePenaltyForNoOrange`, `GravityMod` and `ProjSpeedMod` are supported but **no Nights challenge uses them** (Confirmed from the file).

Completion (`004063b0`, `00409ed0`, `0046bae0`, Confirmed by running them with made-up settings, `compare_start.mjs`): the oranges must be cleared unless `NoForceWin`. The limits are checked on the last board: the score must be **more** than `ScoreReq` and **less** than `ScoreCeil`. All the wanted style shots, kinds of style shot and style points must be there.

With `NoForceWin` the board ends after the shot that meets the goal, even with oranges left. `NoEndOnWin` turns only that off: clearing the last orange still starts Extreme Fever and ends the board.

Points go on from board to board as soon as there is a `ScoreReq` or `ScoreCeil`; otherwise each board starts at 0 (`0047bae0`, `0047c0f0`). A challenge of several boards with its own number of balls keeps them, but never starts a board with fewer than 1 (`00408460`, read).

`Powerups: X=1000` means the power lasts the whole challenge, as the file's own notes say (Confirmed from the file).

## Unknown

- Whether whole CPU turns match the running game. The parts were compared one by one.
- Bounce weakening: a ball can carry a setting (`+0x1a4`) that makes pegs less springy. Nothing in Nights was seen to set it.

## Unlocks

- A profile stores the furthest stage and level. Progress is `stage x 5 + level` (`0041b180`). Likely.
- Greens need progress of at least 1 and the purple peg at least 2 (`004692c0`, `00469600`). Likely.

| What | Unlocks when | Address | Confidence |
| --- | --- | --- | --- |
| A board in Quick Play or Duel | It has been beaten in Adventure | `0041afb0` | Confirmed (run, all 3,900 combinations) |
| Duel | Stage 1 is finished | `004c1ea0` | Likely |
| The Masters' demo mode | Stage 2 is finished | `004c1b00` | Likely |
| Challenge | Stage 3 is finished | `004c2080` | Likely |
| Challenge pages after the first five | Adventure is finished once | `004cf2c0` | Likely |
| Each Master | Adventure reaches their stage: finished stages + 1, up to 11 | `004aa800`, `00407320` | Likely |

The messages in the game say the same thing as the code for Duel, demo and Challenge. A board can also carry its own unlock stage (`004ba430`).
