# Powers, Duel, CPU, challenges and unlocks

**Likely** unless marked: read in the code, not run.

## Powers (`0046e9c0`)

Masters and their powers come from `characters.cfg` (Confirmed). "Turns" is what one green peg adds.

| Power (Master) | Turns | What it does | Status |
| --- | ---: | --- | --- |
| Super Guide (Bjorn) | 3 | Longer aiming line. Adds 4 if none is active, since the current shot uses one | Likely |
| Multiball (Jimmy) | now | New ball at the green peg with velocity (±0.75, -3.5), going to the side away from the first ball | Likely, `0046c400` |
| Pyramid (Kat Tut) | 5 | Ramps from `_base.dat` beside the bucket; bucket travel narrows to 200 | Likely |
| Space Blast (Splork) | now | Hits every peg whose centre is within **100** of the green peg | Likely, `0046c610` |
| Flippers (Claude) | 3 | The two flipper polys, turning 30 degrees; bucket travel narrows to 130 | Shapes Confirmed; swing timing Unknown |
| Spooky Ball (Renfield) | 1 | On falling out, the ball returns at the same x and y = 10 with its speed capped at 3. If a simulated drop would hit nothing it adds a random sideways push, trying three times. The bucket is covered | Likely, `00472cb0` |
| Flower Power (Tula) | now | Hits 20% of the remaining orange pegs, rounded up, at least 2 when 2 or more remain | Count Likely; which pegs Unknown, `0046c9c0` |
| Lucky Spin (Warren) | now | Magic Hat, Score Tripler or another Master's power | Odds and the later turns Unknown, `0046e5b0` |
| Fireball (Lord Cinderbottom) | next shot | Passes through pegs, still bounces off walls | Likely, `00492cd0`, `00492f90` |
| Zen Ball (Master Hu) | next shot | Tests angles around the aim and picks the best | Search range partly read, scoring Unknown |
| Electrobolt (Marina) | next shot | The first peg hit sends a bolt across the board | Shape and peg choice partly read, `0046d290`; needs more work |

The shape and width of the Magic Hat's own collision is Unknown. It does have a second round object of radius 20 that trails the ball.

## Duel

| Finding | Address | Confidence |
| --- | --- | --- |
| 6 balls each, one green peg, random first player but never the same one three times running | `00469890` | Likely |
| Turns alternate. A player out of balls is skipped | `0046b6f0` | Likely |
| No orange hit: lose `floor(score x 0.25 / 5) x 5`, and the shot scores nothing | `00475b90` | Likely; `floor` Confirmed (run) |
| Bucket catches and big shots give style points instead of balls | `00470ea0`, `00468200` | Likely |

`ScorePenaltyForNoOrange` replaces the 0.25 in a challenge and can be positive. The game's own notes say it does not work, and no challenge uses it.

## CPU opponents

The CPU copies the board and plays each candidate angle in the real physics (`0044dda0`, `0044f320`).

- Candidates: when fewer than 10 orange pegs remain, angles aimed at each orange peg with offsets of 0.01 rad; always an angle at each green peg; the rest random within an even division of the aim range.
- Each result is weighted (`0044f940`): times 20 if the first peg hit is orange, times 10 if an orange follows within 25 ticks, times 3 within 150. A bucket catch adds up to 25,000, or up to 100,000 in a close Duel.
- Below skill 10 the chosen angle can then get a random error of 0.0001 rad, or 0.001 at negative skill.

This much is Likely. How difficulty 0 to 3 maps to that skill number, and the exact scoring of a simulated shot, are **Unknown**.

## Challenges

`trophy.cfg` has 60 challenges. The game reads (`0047c0f0`):

`Levels Characters Opponents OpponentDifficulty Balls NumOrange Lives ScoreReset ClearLevel NoGreens FreeballCovered ScorePenaltyForNoOrange ThumbnailOverride BackgroundOverride ScoreReq ScoreCeil NoFreeballs NoForceWin NoEndOnWin GravityMod ProjSpeedMod StyleScoreReq UniqueStyleShotsReq StyleShots Powerups Desc InGameDesc SmallDesc`

`Lives`, `ScoreReset`, `ClearLevel`, `ScorePenaltyForNoOrange`, `GravityMod` and `ProjSpeedMod` are supported but **no Nights challenge uses them** (Confirmed from the file).

Completion (`004063b0`, Likely): the board must be won unless `NoForceWin`. The score limits are checked on the last board: the score must reach `ScoreReq`, and must stay **below** `ScoreCeil`. The style requirements must also hold.

`Powerups: X=1000` means the power lasts the whole challenge, as the file's own notes say (Confirmed from the file).

## Unlocks

- A profile stores the furthest stage and level. Progress is `stage x 5 + level` (`0041b180`). Likely.
- Greens need progress of at least 1 and the purple peg at least 2 (`004692c0`, `00469600`). Likely.
- When Quick Play, Duel, Challenge and each Master unlock: **Unknown**. The browser's rules are not backed by any finding.
