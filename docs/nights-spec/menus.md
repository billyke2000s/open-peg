# Menus

Read from `004c01c0`, `004c0bb0`, `0043bd50`, `004399f0`, `004b8820`, `004b9c20`, `004b9150`, `004cd800`, `004cdd50`, `004ceb90` and
`004ce620`. Places are screen units (800 x 600). Built in `engine/screens.js`. No picture of the running game has been compared yet.

## Main menu

| Button | Place | Picture | Hover sound, semitones up |
|---|---|---|---|
| Adventure | 588, 27 | `adventure` | 0 |
| Quick Play | 577, 172 | `solo` | 2 |
| Duel | 577, 314 | `duel` | 4 |
| Challenge | 588, 456 | `challenge` | 5 |
| Quit | 7, 542 | `purplebutton` | 12 |
| Stats, Options, Replays | 108, 264 and 417 at 554 | `brownbutton1` | 11, 9, 7 |

A button fades in by 0.08 a tick when the mouse arrives and out by 0.2 a tick when it leaves. The hover sound plays at most every 30 ticks.
The fire is ten flames whose size and light come from the tick count. A bicycle passes the window for 500 of every 2,500 ticks. Four trophies
stand on the mantelpiece at (427, 126), (385, 105), (496, 135) and (345, 138). The code can also place sleeping Masters in the room, but the
installed `stages.cfg` has no lines for that, so Nights never shows them.

## Level picker and challenge room

Five pictures of 250 x 215 at (14, 62), (276, 62), (540, 62), (13, 312) and (539, 312), each with a 200 x 177 thumbnail in the middle. Hover is
0.04 a tick. A stage opens when the Adventure has passed it. A challenge with three boards shows three small framed pictures; one with random
boards shows a row of `randomlevels`.

## Not done, or estimated

- The place and text lines of the speech bubble are estimates; its parts and texts are the original ones.
- Choosing a Master, an opponent or a player still uses this project's own window.
- Not built: Stats, Replays, the Options window, "UNLOCKED" and "NEW LEVELS" labels, the "Locked" window, trophies dropping into place, the
  names that fill an empty top five list, screens sliding in and out.
