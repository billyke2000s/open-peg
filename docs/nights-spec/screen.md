# Screen and music

The 800 x 600 screen the Nights engine draws, and the board music. **Likely** unless marked: positions read in
the code, not compared with a picture of the running game.

## Artwork positions

| Part | Top-left corner | Address |
| --- | --- | --- |
| Frame, top: TLC, TL1, TL2, TR2, TR1, TRC | (0,0) (130,42) (292,0) (477,0) (511,42) (673,0) | `004634a0` |
| Frame, sides: L1, L2, R1, R2 | (0,147) (66,147) (722,147) (795,147) | `004634a0` |
| Frame, bottom: BLC, B, BRC | (0,499) (99,591) (707,499) | `004634a0` |
| Ball-O-Tron, Fevermeter, left and right score windows, shooter orb | (0,62) (714,62) (110,0) (488,0) (312,0) | `004634a0` |
| Ball tube: back, balls, glass, plunger | (24,180), x = 30, (3,92), x = 28 | `00465650`, `00465560` |
| Fever meter: one piece for each orange hit | x = 737, y = 509 - 14i | `00464e50` |
| Fever meter bars x2, x3, x5, x10 | x = 734, y = 371, 301, 244, 203; lit after 10, 15, 19 and 22 oranges | `00464e50` |
| Power banner, turn counter | (343,1), (382,17) with the number centred on x = 400 | `004539d0` |
| Shooter | back at (333,25); three frames, centre 72 from the pivot (400,70) | `00453170` |
| Score text | right window: label at x = 508, number ends at x = 670. The left window is 380 further left | `00463f10`, `00463e90` |
| Highlight on the current player's window | (113,2) or (492,2) | `00463e90` |

Frame pieces have one picture for each of the 11 Masters. The cell mask is stored once and reused
(`alphagrid` in `resources.xml`, Confirmed from the file).

## Music

Ten tunes, `01.mo3` to `10.mo3`. Each has exactly six patterns of 64 rows, and each pattern is one loop of about
9.3 to 10 seconds (Confirmed from the files).

| Finding | Address |
| --- | --- |
| The tune does not depend on the stage. A shuffled list of the ten is used, one step for every board | `004082b0` |
| The loop depends on the orange pegs left: 21+ first, 16-20 second, 11-15 third, 7-10 fourth, 4-6 fifth, 1-3 sixth. Confirmed (run for 0 to 25) | `0046a0b0` |
| It only climbs, when a hit crosses a step (`004701b0`), and the new loop starts at the next 16-row bar | `0042c6c0`, `0042c5d0` |
| Fever stops the tune and plays `odetojoy.ogg` | `0046f1d0` |

## Camera zoom

Read in full in `0040d660` and `0040bfd0`; the browser engine does not use it yet.

- The picture is drawn at (1 + zoom) times its size around a centre point. Zoom runs from 0 to 1, so 2x at most.
- The centre is the first ball in play, on the screen. Below y = 400 the point moves down twice as fast: `y + (y - 400)`, 610 at most.
- When slow motion starts and only one ball is in play, zoom grows by 0.02 a tick to 1, then holds for 10 ticks.
- After that it falls by 0.01 a tick, or by 0.003 once Fever has started. If slow motion ends early it falls by 0.01 at once.
- With two or more balls it does not zoom in.

## Screen shake

`0040c530`: while a shake runs, the board is drawn up to 2 units off in each direction, picked again every frame, or up to 1 unit for a weak shake. A Fireball blast shakes for 20 ticks (`0045db10`), a landing Fever word for 10 (`0045c2c0`).

## Peg flashes and help tips

Likely, from `00473790` and `0046b100`.

- Before the first shot, 50 ticks after aiming begins, all pegs of one colour flash. After that they flash 140 ticks into each turn.
- The colour is normally orange, but only when 10 or fewer oranges are left. While the player's furthest level is still one of the first two, the first flash is orange whatever the number.
- On the newest level a player has reached, the first flash instead shows greens on the third level and on the first level of stages 2 to 6, and the purple peg on the fourth level.
- 75 ticks into a turn with 6 or fewer oranges left, each remaining orange blinks.
- Help tips appear once for each player, at most one a turn, and never in a Duel or for a CPU player. They are checked in this order: first bucket catch, first free ball for points, first coin flip, 4 balls left, 10 or fewer oranges in Adventure stage 1 level 1, Super Guide, and aiming with the mouse.

## Estimates in the engine

These were not found, so the values are ours:

- y = 0 for the TLC, TL2, TR2 and TRC pieces, and y = 190 for the top of the ball stack;
- the length of the normal and Super Guide aiming lines;
- all fonts, floating texts, glows, confetti, the Fever background and the end-of-board message;
- where the Lucky Spin wheel sits on the screen;
- sound volume between music and effects, and the end of each music loop: notes that ring past it are cut.

Not built: particle emitters stored in levels, the camera zoom and shake above, the original fonts, and dialogue pages between stages.
