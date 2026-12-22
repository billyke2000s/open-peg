# Replay files

A saved replay (`userdata/replays`) and the eight shots in `main.pak/trailer/` share one format. `replay_format.py`
reads version 0x52 and stops on anything unexpected. It reads all eight trailer files to the last byte. No saved replay from
`userdata` has been tried. Text, references, flags and board objects are stored as in [level-format.md](level-format.md).

## File (`00406d10`, `004c7d70`)

`u32 version`, `u32 score`, `u16 shots`, then for each shot `u32 size` and that many bytes. Versions below 0x46 have no score, and
below 0x32 only one shot without a count. The reader accepts 0x52 alone.

A shot is a whole board just before the ball leaves (`Board::Sync`, `00404fe0`), then what happened (`00467bb0`). It is not a list of
mouse moves. Undo steps use the same record.

## Board

In order: version and mode, five numbers, level name, Duel names, every object, the gun, the Masters, effects, floating texts,
every rule counter, waiting sounds, the side panels, and last the end window or a running Lucky Spin. `replay_format.py` lists
every field. Fields called `unk…` are read but their meaning is not known.

Two things differ from level files:

- Kind 4 (ball) appears. It is the circle layout plus speed, last place, still-counter, trail and the state of its powers (`00491dc0`).
- **`unk4c` is the board clock.** Moving objects store how many ticks they have run. With it, every mover lands on its saved place.

## Flight

1. `u32 count` of button events, each `i32 tick` and two flags: released (else pressed), and right button.
2. Two `i32`, -1 in all eight files.
3. Runs until a count of 0: `u32 count`, `i32 ball`, `i32 first tick`, then `count` times `x y` and the speed `x y` as f32.

The game reads one flight and ignores the rest. `trailerFever3.dat` has a second flight that repeats the last tick.

## What the recordings show

`python replay_format.py OUT.json`, then `node tools/nights/compare_replays.mjs OUT.json -v`. The engine gets the saved board, and each tick
starts from the recorded place and speed.

| | |
| --- | --- |
| Ticks within 0.001 units | 4,945 of 5,030 |
| Ticks with a contact | 1,559 of 1,595 |
| Largest miss | 0.063 units |
| Whole flight from the first tick only | 1 of 8 stays within 1 unit to the end; the others leave it after 138 to 1,227 ticks |

These are recordings of the running game, so they check things the single-function runs could not: flippers with the player's
own button presses, a fireball, moving pegs and bricks, the bucket narrowing, and the Fever bumpers. Two of the eight files hold the same shot.

- **A fireball has radius 11**, not 6 (`004926c0`). The engine had this wrong.
- A button press moves the flippers on the next tick.
- A popped peg stays solid for 4 more ticks (`+c8`, `004a06b0`).
- **Open question.** In `trailer2.dat` the ball rests for 100 ticks before the pegs vanish. The code says 50, and `00493950` run on the
  same flight reaches 50 at tick 615, where the recording starts at 665. The recording may come from an earlier build; that is a guess. The
  engine follows the code. With `STUCK=100` set for the comparison, 5,002 of 5,030 ticks match.
