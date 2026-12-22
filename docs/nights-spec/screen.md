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

From `0040d660` and `0040bfd0`.

- The picture is drawn at (1 + zoom) times its size around a centre point. Zoom runs from 0 to 1, so 2x at most.
- The centre is the first ball in play, on the screen. Below y = 400 the point moves down twice as fast: `y + (y - 400)`, 610 at most.
- When slow motion starts and only one ball is in play, zoom grows by 0.02 a tick to 1, then holds for 10 ticks.
- After that it falls by 0.01 a tick, or by 0.003 once Fever has started. If slow motion ends early it falls by 0.01 at once.
- With two or more balls it does not zoom in.

## Screen shake

`0040c530`: while a shake runs, the board is drawn up to 2 units off in each direction, picked again every frame, or up to 1 unit for a weak shake. The explosion at the last peg shakes for 20 ticks (`0045db10`), an Electrobolt for 40 (`0046d290`), a landing Fever word for 10 (`0045c2c0`).

## Peg flashes and help tips

Likely, from `00473790` and `0046b100`.

- Before the first shot, 50 ticks after aiming begins, all pegs of one colour flash. After that they flash 140 ticks into each turn.
- The colour is normally orange, but only when 10 or fewer oranges are left. While the player's furthest level is still one of the first two, the first flash is orange whatever the number.
- On the newest level a player has reached, the first flash instead shows greens on the third level and on the first level of stages 2 to 6, and the purple peg on the fourth level.
- 75 ticks into a turn with 6 or fewer oranges left, each remaining orange blinks.
- A flash is 10 ticks dark, 20 ticks fading to the lit picture and 20 back (`0049e1b0`, `0061efb0`). It comes twice, or five times on a player's first two boards and when it points out greens or the purple peg.
- The mark on the last oranges is the same ring as an orange hit gives off.
- Help tips appear once for each player, at most one a turn, and never in a Duel or for a CPU player. They are checked in this order: first bucket catch, first free ball for points, first coin flip, 4 balls left, 10 or fewer oranges in Adventure stage 1 level 1, Super Guide, and aiming with the mouse.

## Pegs

Likely, from `00493f10`, `00497740` and `0049e0b0` to `0049e7f0`.

- A peg marked `drawshadow` has a black shadow at 56% (0x90), 3 left and 3 down.
- Hit pegs other than blue glow: `pegglow` at 50% for orange and 62% for purple and green, added as light. Bricks use a wider outline in FF8800, FF00FF or 00FF00.
- A hit starts a ring once: `pulse_normal`, `pulse_goal`, `pulse_score` or `pulse_powerup` for blue, orange, purple and green, at the frame rate in `resources.xml`.
- Flower Power puts a flower on each peg it hits. It grows for 10 ticks, shrinks for 10 and is gone by 100.
- Space Blast's burst is 200 units wide after 10 ticks (`00457960`).

## Aiming line

Likely, from `004981c0`, `00499140`, `00499d00` and `004996a0`.

- The game flies a test ball for up to 200 ticks through a board that stands still, up to the first touch. With Super Guide it goes on for 140 more ticks or to the second touch, or only 5 more if the first thing touched moves.
- Dots (`guiderect`) stand every 4 ticks from tick 6, for 40 ticks, or 80 with Super Guide. The last is an arrow head. If the ball touches something earlier, a round mark (`guidehit`) ends the line there.
- The colour is 109090, 903010 with Fireball, 8C389A with Electrobolt and AAAA60 with Zen Ball.
- With Super Guide a band of light, 14 units wide in AA4020, follows the rest of the flight.

## Estimates in the engine

These were not found, so the values are ours:

- y = 0 for the TLC, TL2, TR2 and TRC pieces, and y = 190 for the top of the ball stack;
- the soft edge of the Super Guide band and of the glow around bricks;
- all fonts, floating texts, confetti, the Fever background and the end-of-board message;
- where the Lucky Spin wheel sits on the screen;
- sound volume between music and effects, and the end of each music loop: notes that ring past it are cut.

Not built: particle emitters stored in levels, the help tips above, the last shot's line fading away, the Extreme Fever word and rays, the original lightning, spooky and pyramid effects, the original fonts, and dialogue pages between stages.
