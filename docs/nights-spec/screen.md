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
| Free ball meter, both sides of the tube | x = 5 and 59, y = 165 to 513 | `004652a0` |
| Free ball sign and its glow | centred on (39,125), glow at (0,20) | `00465930` |
| Replay button and its lid | (736,540), lid at (735,538) | `00403fb0`, `00465650` |
| Power banner, turn counter | (343,1), (382,17) with the number centred on x = 400 | `004539d0` |
| Cannon | back at (333,25); three frames, centre 72 from the pivot (400,70): ready, cocked, just fired. The Master's ring is on it (`00450b10`) | `00453170` |
| The Master | centre (400,70) and a little lower for most, inside (352,24) to (443,112) | `004534f0` |
| Score text | right window: label at x = 508, number ends at x = 670. In the left window labels are 380 and numbers 375 further left | `00463f10`, `00463e90` |
| Highlight on the current player's window | (113,2) or (492,2) | `00464130`, `00464b60` |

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

Likely, from `00473790`. The tips are Confirmed (run, `0046b100`).

- Before the first shot, 50 ticks after aiming begins, all pegs of one colour flash. After that they flash 140 ticks into each turn.
- The colour is normally orange, but only when 10 or fewer oranges are left. While the player's furthest level is still one of the first two, the first flash is orange whatever the number.
- On the newest level a player has reached, the first flash instead shows greens on the third level and on the first level of stages 2 to 6, and the purple peg on the fourth level.
- 75 ticks into a turn with 6 or fewer oranges left, each remaining orange blinks.
- A flash is 10 ticks dark, 20 ticks fading to the lit picture and 20 back (`0049e1b0`, `0061efb0`). It comes twice, or five times on a player's first two boards and when it points out greens or the purple peg.
- The mark on the last oranges is the same ring as an orange hit gives off.
- Help tips appear once for each player (`0041b5c0`), at most one a turn, and never in a Duel or for a CPU player. They are checked in this order: a ball caught in the bucket, 25,000 points on the last shot, a coin flip, 4 balls left, 10 or fewer oranges on Adventure stage 1 level 1, Super Guide with two turns or more, and, before stage 3, aiming with the mouse: after a second coin flip, or when the first peg hit was more than 60 from the click.
- A tip waits 70 ticks, comes up in 10, stays 800 (1,500 for the mouse) and goes in 30. It takes the place of the words that name the turn. Its place is (325, 140), or its top left corner is (20, 110) when it has an arrow to the balls.
- A click while a ball is in play says `You can only fire one ball at a time!` on the first level (read: `00472240`).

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

## Fonts and texts

The bitmap fonts are read from the player's `main.pak` by `nights_fonts.py`. Which font, place, colour and timing each text has was read in the code (Likely).

| Text | Font | Look |
| --- | --- | --- |
| Score | `overload18` | right end at x = 670, or 675 when wider than 100; baseline 28 (`00463e90`) |
| Labels in both windows | `overload11` | x = 508, or 502 when wider than 75; baselines 20 and 35 (`00463f10`, `00463f80`) |
| Balls left | `overload32` | centred on x = 39, baseline 140 (`00465930`) |
| Points of a peg | `overload12`, outlined | yellow, 50 ticks, under round pegs. In Fever `overload16`, growing from 0.2 to 1.6 times in 10 ticks, then 1.3 (`004701b0`) |
| Style shot | `overload16`, points `overload12` | 80FF80, 10 above the ball, from half size to double at tick 10 and back at 30; points 15 ticks later. 200 ticks, or 250 with petals, which also swing round for 10 ticks (`0046f5f0`) |
| Powers, Point Boost | `overload12` | 88FF88 or FF88FF, 35 ticks later, rising 0.5 a tick (`0046e9c0`) |
| `3 Balls Left`, `Last Ball!`, a name's turn in Duel | `overload24` with an orange fade | y = 120, 360 ticks. Falling from 5 times its size: in 50 ticks alone, in 35 in a Duel, where it then goes up to y = 10 (`0046ae20`) |
| Sum and total of the shot | `overload16`, `overload24` | at (330,150) and (330,170). They count up as the pegs vanish, then fly to the score in 10 ticks (`00474a60`, `00471ca0`, `00475b90`) |
| Fever's score | `bonk60` | at (325,205); the style points under it (`00475720`, `004758b0`) |
| `Free Ball!`, `Total Miss` | `overload16`, `overload12` | goes up from the bucket and moves along with it (`00470ea0`) |

These rows are Confirmed (run): the game's own words were compared with `engine/texts.js` and `engine/game.js`, with stand-in letters 7 wide. The real length of a line comes from the font file and is not compared.

- A power says how long it lasts: `Super Guide`, `ZenBall`, `Fireball` and `Electrobolt` add `Next Turn` or `Next 3 Turns`, `Flippers` and `Pyramid` add `3 Turns`. `SpookyBall!` stands alone. Multiball, Space Blast, Flower Power and Lucky Spin say nothing, unless the wheel gave them. In Fever only the wheel's powers are named.
- The wheel's prizes say `Magic Hat!` or `Score Tripler` and the turns, this one included.
- Both greens in one shot have a name for each Master: Double Guide, Flip Out, Triple Play, Pyramid Pileup, Big Bang, Spooktacular, Zen Maniac, Petal to the Metal, Great Balls of Fire, Spin Again and Power Surge.
- Points of 10,000 or more have commas in a style shot's words; smaller ones do not. The points over a peg never do.
- A free ball for points and a ball in a Fever hole show no words.
- When a challenge gives a number of balls for several boards, the balls left after Fever are not cashed in: they go on to the next board (`00475350`).

## Panels

Confirmed (run): the game's own functions were compared with `engine/panels.js`, every counter and every drawing call.

- Free ball meter (`004652a0`, `00465f10`): it fills to 25,000, then to 75,000 in the next colour over the first, then to 125,000. It runs after the shot's points by 10 to 5,000 a tick and jumps to a step the shot has passed. After the shot it runs back down.
- A free ball for points (`00465930`): the sign blinks for 400 ticks in place of the number of balls, with the glow in the colour of the step. In a Duel it says points instead of free ball.
- Fever meter (`00464e50`): a light runs up the parts added by this shot, one part each 10 ticks, then rests for 40. When the ball is gone the new parts blink for 180 ticks. A new multiplier mark blinks for 120. In Fever lights run up the whole meter, the marks blink in turn and the round light goes through six pictures, 10 ticks each.
- Left and right windows: Quick shows your score, the top score and the ace score. Adventure shows the stage, your score and, once there is one, the total. A challenge shows what it counts (`Chal. 3/5`, `Chal. 40K/200K`), or `Challenge`, and its name and short text on the right.
- Duel (`00464b60`, `00463ff0`): the player's window lights up, blinking for the first 80 ticks of a turn. `Last Ball` shows only for the player whose turn it is. Until a player's first shot the window shows the name of that player's Master instead of the balls, unless it is that player's turn.
- With one life left the challenge window writes `Last Life` on the left, over what the challenge counts, not on the right as with more lives. No challenge in the install gives more than one life.
- When the Master changes in a Duel, the old frame fades out over the new one in 25 ticks (`004667f0`).
- The lid over the replay button opens in 10 ticks when there is something to replay, and the button blinks once, or 8 times in Fever.
- Three counters were never seen to start: the blink of the ball number, the blink of a score window, and a wait of 300 ticks that nothing reads.

## The Master

Confirmed (run): the game's own functions were compared with `engine/master.js`, given the mouse, balls, pegs and powers. The numbers of each Master come from `characters.cfg` and the masks beside the pictures (`00450ea0`, Confirmed from the files).

- The Master looks at the mouse while you aim, at the ball while it is in play, and at the last peg that vanished after that (`00452bc0`).
- The head turns one picture at a time (left, front, right; Lord Cinderbottom has four), 20 ticks after the last turn, or 6 (Tula 8) out of a middle one. It turns back only when the thing is 50 past the middle (`00452d10`).
- Each pupil goes from the middle of the eye towards the thing until it meets the lid. It moves half of the way each tick, at least 0.5 and at most 3. Something close in front of the face gets a straight look (`00452720`, `00452950`, `00452a40`).
- With a ZenBall loaded, turning yin-yang signs fade in over the pupils in 10 ticks (`004534f0`).
- The power banner lights while the power is active, and blinks twice when it is won, 4 times for Multiball and SpookyBall. The Fireball and ZenBall banners never light: they wait for a text that nothing in the game fills in (`00453040`, `004539d0`).
- The lamp shows the turns left, 0 included, and blinks for 239 ticks when the number changes. Powers without turns show no lamp.
- The new ball comes down the barrel in the last 4 of the 28 ticks (`00453170`).

## Balls and pegs

Confirmed (run), compared with `engine/pieces.js`, except the first two lines of the Electrobolt, which are read from the code.

- Electrobolt: while it is aimed, the first peg on the ball's way within 120 ticks glows and sparks (`004986d0`). The pegs on the line from there to the bucket glow too, the more the nearer they are to it (`0046cd10`, `00477520`). A peg's glow changes by 0.04 a tick (`0049e980`).
- The ball itself carries sparks, up to 3 at a time and 40 ticks each, and six small arcs run round it. It hums from 40 ticks after it is loaded (`00433bd0`, `00494200`, `004925e0`).
- A SpookyBall is drawn as a plain ball. Its face is an effect that starts with the green peg (`0045f600`).
- The fireball turns 0.05 a tick and has no shadow. The hat leans with the sideways speed, up to 45 degrees at 3 a tick (`00494110`).
- Shadows of round pegs lie 3 left and 3 down at strength 144 of 255. Hit pegs glow orange at 127, pink (FF55FF) and green at 159; blue ones do not (`0049e5d0`).
- A brick's texture (32 by 20) is bent onto its outline as a strip of triangles, once for each colour, and kept. If one side is straight and the other round, the shorter side's corners are used more than once (`00494a00`, compared with `engine/bricks.js`). Its shadow is the brick's own picture in black at 144 of 255, 3 left and 3 down (`00497740`).
- A hit orange, purple or green brick glows with `brickglow`, bent onto the same outline at twice the size, in FF8800, FF00FF or 00FF00 at full strength (`0049e5d0`).
- Blinking pegs show the lit peg as added light: 10 ticks dark, 20 up to 200 of 255, 20 down (`0049e1b0`, `0061efb0`).
- `Click to Flip` stands at (80,510) and (630,510) during a shot with Flippers, until a player has flipped twice (`0046aa40`, `00477520`).

## The start and the end of a board

Confirmed (run), compared with `engine/game.js` by `tools/nights/compare_start.mjs`, except the lines marked read.

- The board stands still for the first 14 ticks, while the level's name starts to come up in the middle. It is fully there after 70 ticks and goes in 90 when the first turn begins (`00407f70`, `0040fac0`). The movement is written as short texts, which `engine/curves.js` reads as the original does (`00434630`).
- Pegs then appear one a tick in the order of the level file, all but the blue ones with an orange ring. A board with a picture of its own larger than 400 x 400 behind the pegs waits until tick 30 (`00473490`, read: `004089a0`).
- Before a player's first Duel ends, each one opens with the window `Duel Rules`; play goes on 50 ticks after it is closed.
- The first turn begins when the balls lie still in the tube (read: `00473740`). A click during the start shows everything at once (`004751a0`).
- An Ace Score brings the red ribbon, a full clear the blue one, both together one after the other, and a new trophy the badge. They come up after 130 ticks with `Click to Continue`, and the end window waits for that click. After it they are gone within 20 ticks (`0046be60`, `0046bfa0`, `00472240`).
- With Flippers, pegs in the two corners behind them are taken away once on each board. The oranges among them are given to other pegs, whatever their colour (`0046a190`).
- A challenge ends as soon as its goal is met, unless it has `NoEndOnWin`. Clearing the oranges always ends the board (`0046bae0`, `004063b0`).

## Windows and the end of a level

Confirmed (run), compared with `engine/dialog.js`, except the lines marked read.

- A window hangs from a chain and falls in from above: a fifth of the way each tick, at least 10 and at most 40. It leaves upwards by 40 a tick (`004cd3f0`, `004cd490`, `004cd5d0`). It can fall too far and come back, which the end window does not use.
- Buttons are three rows of one picture: at rest, under the mouse, pressed. The light comes on by 0.2 a tick and goes by 0.08 (`004cc340`, `004cc560`). The main button of the end window glows up and down over 150 ticks in Adventure (`004cc5a0`). The letters of a button have their own three colours for each state (`00428e60`).
- The end window is 440 wide, or 500 with the table of a Duel, and as high as its contents. It stands in the middle, between y = 55 and 590 (`004066e0`, `004b24d0`).
- After a win in Adventure it shows the Master of the stage, five parts of a bar with the newest one blinking, and counts from nothing: shot points, Fever points, style points, then the bonus for the first three tries, at most 1,500 a tick, starting 50 ticks after it has landed. The total in the score window follows (`004b2000`, `004b2ca0`).
- After the last level the picture gives way to retries, Efficiency Bonus and final score (`004b3c70`).
- `Your Score` turns into `ACED!!` as soon as the count passes the Ace Score. The bonus for the try is not part of the level's score, so it does not help with the Ace.
- A new high score in Quick Play is listed among the best ten in changing colours. A click on it changes the name (read: `004b49c0`).
- In a Duel both scores count up together for 200 ticks, and the winner is named once the lower one is passed (`004b4100`).
- Otherwise there is a tip: the shared ones in turn, every fifth time one about the Master (read: `004b2220`, `0041b150`).
- Which window a mode shows is read from `004064c0`: Adventure won or lost; Quick Play and Duel always offer another level, the menu or the same level; a challenge offers another try, the next level or the trophy menu.

## Extreme Fever

Likely, from `0045d6c0`, `0045c1e0`, `00458d40`, `004586e0` and `004758b0`.

- The words are ten letter pictures, 78 apart. EXTREME slides in from the left in 20 ticks, FEVER from the right in 10, 15 ticks after it. A full clear puts ULTRA on top, each letter landing from four times its size in 15 ticks, 20 ticks apart. They last 300 ticks.
- When the last ball is gone and the pegs have vanished, a half ring of rainbow light grows round (325, 500), a step and a half a tick (`00458d40`), and the FEVER SCORE title spins in over 20 ticks.

## Estimates in the engine

These were not found, so the values are ours:

- y = 0 for the TLC, TL2, TR2 and TRC pieces, and y = 190 for the top of the ball stack;
- the soft edge of the Super Guide band;
- the canvas version of a drawing call: edges are smoothed, and dimmed light is drawn in one of 31 steps of each colour. Which calls are made, with what place, size, turn and colour, is compared with the game;
- which board events start an effect is read from the code (`004701b0`, `004713c0`, `0046e9c0`, `0046d290`, `0046f5f0`, `004742c0`, `00476d60`), not compared;
- the edges of a brick are smoothed by the browser, not by the original's own way (`00403160`), and the colour-blind marks on bricks are not built;
- in the end window: a trophy just won is not announced in the window, the question before a challenge starts again is not asked, and the name of a high score is typed into the browser's own box. In the original the button after a lost level keeps the look of `Next Level` if a level was won before on the same screen; here it does not;
- the Master growing towards the middle of the board at the start and end of a level, and the CPU's target the Master looks at while the CPU thinks (`0044dba0`), are not shown;
- when the panels' counters start is read from the code (`0046c230`, `00474a60`, `00475b90`, `004701b0`, `00468200`), not compared;
- in a challenge the light on a score window that fades in while the mouse is over it (`0040f190`) is not started, and the number of shots a player has fired starts again on each board;
- the height of the first line of the Extreme Fever letters (y = 94);
- where the Lucky Spin wheel sits on the screen;
- sound volume between music and effects, and the end of each music loop: notes that ring past it are cut.

Not built: particle emitters stored in levels, the last shot's line fading away, the marks on the frame for a level that was Aced or cleared (`+0xe0`, `+0xe1`), the picture of the Master and the dialogue pages before a level, and a finer step of the mouse wheel where the path reacts strongly (`004728f0`).
