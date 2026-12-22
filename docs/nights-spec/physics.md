# Physics

Units are board units (one screen pixel at 800 x 600) and ticks. Positions, speeds and most intermediate
results are 32-bit floats; see "Rounding".

## Board and timing

| Finding | Value | Address | Confidence |
| --- | --- | --- | --- |
| Tick length | 10 ms, so 100 ticks a second. The framework default (`+0x454`) is 10 and the app does not change it | `0053e670`, `0042a440` | Likely |
| Play area | 650 x 560, drawn at screen (75, 40) | `004044e8`-`00404519` | Confirmed (instructions) |
| Side walls, ceiling | Inner faces at x = -0.5 and x = 649.5; ceiling face at y = 9.375 | `_base.dat` | Confirmed |
| Ball lost | Whole ball more than 10 units outside the play area, so below y = 570 | `0040de20` | Likely |
| Tick order | All objects move, then the cannon, then the ball's speed update, contacts and move, then lost balls are removed, then the tick's hits are scored | `0040de20`, `004547c0`, `00471620` | Likely |
| Fast forward / slow motion | Whole extra ticks (4 or 8 a frame) / a fraction of a tick drawn between two states. The physics step never changes | `0040e460`, `0040de20` | Likely |

## Launch

| Finding | Value | Address | Confidence |
| --- | --- | --- | --- |
| Cannon pivot | (325, 30) | `00403fb0` | Confirmed (instructions) |
| Ball radius | 6 | `00497cc0`, `006c6e0c` | Confirmed |
| Muzzle | Ball starts at pivot + (92, 1) turned to the aim angle, 92.005 from the pivot. Straight down is (324, 122) | `00497cc0` | Confirmed (run) |
| Launch speed | 4 a tick, times `ProjSpeedMod` in a challenge | `00497860`, `00498e70`, `00469890` | Confirmed (run) / modifier Likely |
| Aim range | The cannon can point up to 7 degrees **above** level on each side. Only the 166 degrees around straight up are blocked, and an angle in there moves to the nearer limit. Player and CPU alike | `00428210`, `00468d00`, `0044dda0` | Confirmed (run, every whole degree) |
| Aim help | The angle is corrected for the ball's drop, so the free flight passes through the pointer. See below | `004689d0` | Confirmed (run): 1,500 random pointers within 0.0000003 rad of `engine/powers.js` |

**Aim help.** First guess: the angle from the pivot to the pointer, plus `min(1, d^2 x 0.0000013 x |angle from straight down|)` towards the outside, where `d` is the distance to the pointer. If the pointer is more than 102 units from the unturned muzzle point (417, 31), try 20 angles from -0.10 to +0.09 rad around the guess in steps of 0.01. Keep the one whose flight is closest in height when it reaches the pointer's x.

## Each tick (`00493950`)

1. `vy += 0.05` (times `GravityMod` in a challenge).
2. If the speed is over 15, scale it to 15.
3. Up to 20 contacts: find the earliest contact in the time left, move there, respond, continue with the rest of the tick.
4. Move by the remaining fraction. After 20 contacts the ball does not make a final move.

Confirmed by the ball test in [README.md](README.md).

## Contacts (`00493390`)

Every test keeps a 0.01 skin. A ball already touching something gets a contact at time 0.

- **Circle** (`004928c0`): sweep against radius `6 - 0.01 + peg radius`. The first root is used, or the second if the first is negative.
- **Edge**: in order, already touching (`0049b7c0`), face sweep (`0049b460`), then first corner (`0049b2a0`). A stand-alone line also tests its second corner. A face is ignored if the ball moves away from it faster than 0.2.
- **Poly and brick** (`004a20b0`): each edge in order. If `normaldir` is 1 and the outline is closed, a ball centre inside the shape is pushed out through the nearest edge at time 0. Edges are solid from one side only when `normaldir` is not 0.
- Edge normal: `(y1 - y2, x2 - x1)`, normalised.

## Bounces

**Off a circle** (`00492cd0`). `n` points from ball to peg, `v` is the ball's velocity relative to the peg, `b` is the peg's `bouncy` or **0.9**.

```
k = b * (v . n)
if |k| > (rolly or 1.0): k = 2k
velocity -= k n,  then separate the two along n
```

A normal hit therefore keeps **80%** of the speed into the peg (2 x 0.9 - 1), not 90%. A soft touch loses 90% of it, which makes the ball roll.

**Off an edge** (`00492f90`). `n` is the contact normal, `m` the edge's own speed along `n`, `s` the extra speed from rotation, `b` is `bouncy` or **0.82**. The closing speed is measured against the moving edge, and counts five times on a near-vertical face (`|n.x| > 0.99`).

- Closing speed above `rolly` or **1.4**: mirror the velocity in the edge, then multiply **all of it, including the sliding part**, by `b`. Then add `(1 + b)(m + s)` to the velocity, and to the position if it points away from the edge.
- Otherwise: remove the speed into the edge and keep the full sliding speed.
- `maxbouncevel` caps the final speed (flippers: 7).

Walls, ceiling and bucket have `bouncy` 0.75. The side walls have `rolly` 0.00001, so they always bounce.

A moving object's speed is how far its mover travelled this tick. Of two objects sharing a mover, only the first has a speed.

Confirmed by the ball test. Flippers, a fireball and the Fever bumpers are Confirmed by [recorded shots](replay-format.md); `maxbouncevel` on its own is Likely.

**Balls against balls** (`00492ab0`): equal masses, touching at 11.99 units. 0.95 of the speed between them along the line is swapped, even when they are already moving apart. Each ball then backs off half the overlap. Confirmed (run).

## Pegs during a shot

- A hit peg stays solid. Likely (`004701b0`, `004937f0`).
- `crumble` pegs switch off about 97 ticks after their third touch. Likely (`0049e980`). 600 pegs have this flag.
- **Stuck ball** (`00493950`, `004729f0`): the ball counts ticks and records its position every 10. Moving 2 units or more from a recorded position resets the count, and creeping 0.2 units or more takes 5 off it, once in a row. When every ball reaches 50, the pegs hit so far vanish in order, 1 to 5 ticks apart as at the end of a shot, while the balls stay in play. A popped peg stays solid for 4 more ticks. Touching a flipper restarts the count. If no peg was hit, the balls are removed (`0040adb0`). A second counter does the same after 1,500 ticks of a shot, then every further 1,000. Hitting a new peg pulls that counter back to 1,000, a flipper touch to 500. Likely (`00475060`, `00471ca0`, `004701b0`).

## Portals

Three exist, on Tula 2 and Renfield 4. The ball vanishes for `outdelay` (20) ticks, then appears at the target object's position **with its velocity unchanged**. Likely (`00493950`, `004923c0`, `0049a4c0`). A circular hole tests the ball's centre against the ellipse.

## Rounding

The game rounds to 32-bit floats after most steps and compares absolute coordinates. In `004928c0` the constant term is `|b|^2 + |p|^2 - 2 b.p - R^2` on values near 100,000, which moves a contact by up to a few hundredths of a unit. That changes later bounces, so the reference model copies it with `Math.fround`. Without it no complete flight matched. Confirmed.

## Unknown

- Contact order when two objects are hit at exactly the same time. The game uses the order of its pair list; the test used file order.
- The cause of the remaining 199 single-tick misses. 102 are one ball resting among moving pegs on `tut2` and 42 are one ball doing the same on `master1`.
