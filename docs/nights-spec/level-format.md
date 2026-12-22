# Level files

**Confirmed** throughout unless a line says otherwise: the reader (`level_format.py`) matches the game's loader on
all 73 files. Field names come from the level editor's property functions, which are still in the image.
A name such as `unk50` means the field is stored and loaded but has no property name.

| Function | Address |
| --- | --- |
| Open file, check version | `00408770` |
| Read object list | `00448c30` |
| Object / mover reference | `00448dd0` / `00448e80` |
| Object factory | `00428380` |
| Property names: object, mover, peg, ball, brick, poly, hole, emitter | `0049f9b0` `0049ce70` `0049dfb0` `00493e20` `004973b0` `004a4b90` `0049a1d0` `004a6130` |

## Encoding

Little-endian. `u32 version` (at most `0x52`), `u8 mode` (always 1), `u32 count`, then that many object references.

- **Flags** are packed low bit first. Each group below starts on a new byte. A `has_x` flag says whether field `x` follows.
- **Text** is `u16 length` then bytes (cp1252).
- **Value** (emitters only) is `u8 constant`; if set an `f32`, otherwise text describing a curve.
- **Reference** is `u32`: 0 = none, 1 = a new item follows here, n = item n again. Items are numbered from **3**, and objects and movers share the numbering. Two objects can share one mover.

Version gates in these files: `> 0x0E`, `> 0x22`, `> 0x4F`, `> 0x51`. Versions present: 66, 67, 68, 69, 76, 77, 79 and 82.

## Object (`0049ee90`)

`u32 kind`, then:

1. Flags: `rolly bouncy peg mover unk4c` (has), `collidable visible canmove` (values)
2. Flags: `solidcolor outlinecolor image imagedx imagedy imagerot` (has), `background baseobj` (values)
3. Flags: has `unkc8 id unk50 sound`, value `ballstopreset`, has `logic`, value `foreground`, has `maxbouncevel`
4. Version > 0x0E: value `drawsort foreground2`, has `subid flipperflags`, value `drawfloat unk30`, and version > 0x4F value `drawshadow`

Fields in order, when present: `rolly bouncy` f32, `unk4c solidcolor outlinecolor` u32, `image` text,
`imagedx imagedy imagerot` f32, `unkc8` u32, `id` text, `unk50` u32, `sound` u8, `logic` text,
`maxbouncevel` f32, `subid` u32, `flipperflags` u8, then the peg record, then the mover reference.

`unk4c` is the board clock, used in [replays](replay-format.md) and saves only; no level file has it. `ballstopreset` (the flippers) means that a
touch restarts the stuck-ball count.

| Kind | Object | Reader | Count in the 73 files |
| ---: | --- | --- | ---: |
| 1 | plain object | `0049ee90` | 0 |
| 2 | line | `0049ae60` | 4 |
| 3 | poly | `004a0ed0` | 106 |
| 4 | ball | `00491dc0` | 0 |
| 5 | circle | `00491dc0` | 4,404 |
| 6 | brick | `00495580` | 3,472 |
| 7 | gun | `00497b40` | 0 |
| 8 | hole | `00499fa0` | 9 |
| 9 | emitter | `004a5790` | 82 |

The reader stops with an error on kinds 4 and 7, which never occur in level files.

**Peg** (`0049de90`): `u8 type`, flags `hit variable has_unk18 crumble has_unk20 has_unk24 unk17 has_unk1c`, then
`unk18 unk20` u32, `unk24 unk1c` u8. An object is a peg only if it has this record. Type 1 blue, 2 orange,
3 purple, 4 green. `variable` pegs are recoloured at the start of a level, and **every peg starts solid, visible and unhit whatever the file says** (see [rules.md](rules.md)): 586 pegs are saved hidden.

**Circle**: flags `unk140 own_position has_unk148 unk164 unk16d has_unk150 has_unk160 unk165`; version > 0x51 one more byte (`has_unk14c`); position f32 x2 if `own_position`; `radius` f32. Every circular peg has radius 10.

**Line**: flags `has_leftangle has_rightangle onesided`; `x1 y1 x2 y2` f32; the two angles f32.

**Poly**: flags `unk12c has_normaldir has_rotation has_unk120 own_position has_scale imagetile imagemirror`; version > 0x22 flags `has_unk138 has_growtype has_unk140 unk144`; `rotation unk120 scale` f32; `normaldir` i8 (default 1); position; `u32 count` and points relative to the position; `unk138` u8, `growtype` u32, `unk140` u16. `scale` is already applied to the points.

**Brick**: the poly record without points, then flags `anchor181 anchor182 has_type has_subdiv has_angle has_leftangle has_rightangle has_thickness`, flags `has_unk160 has_unk164 texflip`, then `unk160 unk164` f32, `type subdiv` u8, `leftangle rightangle` f32 (**`rightangle` is stored twice**), `angle thickness` f32, `radius` f32, `brickrotation` f32, four corner colours u8. Defaults: type 0, subdiv 2, thickness 20.

**Hole**: flags `circular has_unkec own_position has_score has_target has_outdelay has_exitvel`; `width height` i32; `unkec` u16; `score outdelay` u32; target reference; position; exit velocity f32 x2.

**Emitter**: visual only. The order is in `read_emitter`.

An object without its own position takes it from its mover.

## Brick outline (`00495810`)

Angles in degrees, y down. `mid = brickrotation`, `a = mid - angle/2`, `z = mid + angle/2`, inner radius `r = radius`, outer `R = radius + thickness`, and `at(q,t) = (q cos t, -q sin t)`.

| Type | Inner side (z to a) | Outer side (a to z) | Uses |
| ---: | --- | --- | ---: |
| 0 | arc of r with `subdiv` extra points | arc of R with `subdiv` extra points | 3,036 |
| 1 | straight, between the arc's ends | arc of R | 0 |
| 2 | straight, outer ends moved in by `thickness` along `mid` | arc of R | 21 |
| 3 | arc of r | straight, between the arc's ends | 0 |
| 4 | arc of r | straight, inner ends moved out by `thickness` along `mid` | 0 |
| 5 | straight, length `radius`, centred at distance r | inner ends moved out by `thickness` along `a + leftangle` and `z + rightangle` | 415 |

Points are then shifted so the midpoint between the middles of the two sides is the brick's position. Types 1, 3 and 4 never occur in these files, so they are **Likely**.

## Movers (`0049cb60` read, `0049d430` evaluate, `0049d310` timing)

`i8 type`, `anchor` f32 x2, `time` u16, flags `offset radius phase moverotation radius2 pause1 pause2 phase1 | phase2 postdelayphase maxangle angle parent position rotation` (all has), then `offset radius` i16, `phase moverotation` f32, `radius2` i16, `pause1 pause2` u16, `phase1 phase2` i8, `postdelayphase maxangle angle rotation` f32, parent (`offset` f32 x2 and a mover reference), `position` f32 x2.

`u` is the cycle position from 0 to 1. Without a pause, `u = (trunc(phase*time + tick + offset) mod time) / time`. `d` is -1 for negative types, otherwise 1. `w = 2*pi*u*d`, `r2 = radius2 or radius`, `swing = maxangle or pi`, and y points down.

| Type | Motion | Uses |
| ---: | --- | ---: |
| 0 | still | 9 |
| 1 | `y - r2 sin w` | 267 |
| 2 | `x + r cos w` | 370 |
| 3 | ellipse: `x + r cos w`, `y - r2 sin w` | 108 |
| 4 | `x + r cos w`, `y - r2 sin(2w)/2` | 37 |
| 5 | `x + r sin 2w`, `y - r2 sin w` | 41 |
| 6 | swing on the ellipse, angle `(sin(2 pi u - pi/2) + 1) swing/2` | 34 |
| 7 | as 6 with sin and cos swapped | 0 |
| 8 | turn on the spot: `w`, or fixed at `d*maxangle` | 90 |
| 9 | rock on the spot: `(sin(2 pi u) swing + moverotation) d` | 2 |
| 11 | `y - u r2 d`, jumping back each cycle | 15 |
| 12 | `x + u r d`, jumping back each cycle | 53 |
| 13 | ellipse, turning to follow the path | 351 |
| 14 | rocking along the ellipse, turning to follow it | 11 |
| 15 | `x + r(.8 cos 4w + .2 cos 3w)`, `y - r2(.8 sin 3w + .17725 sin 4w)` | 3 |

`moverotation` turns the path about the anchor. `rotation` is the starting angle. A paused mover holds at `phase1` percent for `pause1` ticks and at `phase2` percent for `pause2`. A mover with a parent moves its anchor by the parent's change since its own last update, so it lags one tick if its parent's owner comes later in the list. Type 7 and types 10 and above 15 do not occur; type 7 is **Likely**.

## Shared base level

`levels/_base.dat` (Confirmed) is added to every board. It holds the side walls, ceiling, bucket, bucket cover, pyramid ramps, flippers and the five Fever holes with their bumpers. They are ordinary objects with ids `wall`, `freeball`, `freeballcover`, `bumperhole`, `flipper` and `fever`.

## Unknown

The purpose of the `unk` fields. None of them was needed to match the ball test.
