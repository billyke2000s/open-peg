"""Strict reader for Peggle Nights level files (format version <= 0x52).

Written from docs/nights-spec/level-format.md. It never searches for byte
patterns: every field is read in the order the game reads it, and anything
unexpected raises LevelError with the byte offset.
"""
from __future__ import annotations

import struct

MAX_VERSION = 0x52
FIRST_REF = 3
KINDS = {1: "object", 2: "line", 3: "poly", 4: "ball", 5: "circle", 6: "brick",
         7: "gun", 8: "hole", 9: "emitter"}


class LevelError(ValueError):
    pass


class Reader:
    def __init__(self, data: bytes):
        self.data, self.pos, self.bits, self.bit = data, 0, 0, 0
        self.version = 0
        self.refs: list = []          # shared by objects and movers; first id is 3

    def raw(self, fmt: str):
        size = struct.calcsize("<" + fmt)
        if self.pos + size > len(self.data):
            raise LevelError(f"truncated at {self.pos:#x}")
        value = struct.unpack_from("<" + fmt, self.data, self.pos)[0]
        self.pos += size
        return value

    def flags(self, *names: str) -> dict:
        """Packed booleans, low bit first; each group starts on a new byte."""
        out = {}
        for i, name in enumerate(names):
            if i % 8 == 0:
                byte = self.raw("B")
            out[name] = bool(byte >> (i % 8) & 1)
        return out

    def text(self) -> str:
        size = self.raw("H")
        if self.pos + size > len(self.data):
            raise LevelError(f"truncated string at {self.pos:#x}")
        value = self.data[self.pos:self.pos + size]
        self.pos += size
        return value.decode("cp1252")

    def value(self):
        """A constant, or the text of a curve over time."""
        return self.raw("f") if self.raw("B") else self.text()

    def ref(self, build):
        number = self.raw("I")
        if number == 0:
            return None
        if number == 1:
            slot = len(self.refs)
            self.refs.append((build, {"ref": slot + FIRST_REF}))
            build(self, self.refs[slot][1])
            return self.refs[slot][1]
        if not 0 <= number - FIRST_REF < len(self.refs):
            raise LevelError(f"bad reference {number} at {self.pos - 4:#x}")
        kind, target = self.refs[number - FIRST_REF]
        if kind is not build:
            raise LevelError(f"reference {number} has the wrong type at {self.pos - 4:#x}")
        return target


def optional(r: Reader, out: dict, present: dict, fields) -> None:
    for name, fmt in fields:
        if present["has_" + name]:
            out[name] = r.text() if fmt == "text" else r.raw(fmt)


def read_mover(r: Reader, m: dict) -> None:
    m.update(type=r.raw("b"), anchor=[r.raw("f"), r.raw("f")], time=r.raw("H"))
    has = r.flags("has_offset", "has_radius", "has_phase", "has_moverotation", "has_radius2",
                  "has_pause1", "has_pause2", "has_phase1", "has_phase2", "has_postdelayphase",
                  "has_maxangle", "has_angle", "has_parent", "has_position", "has_rotation")
    optional(r, m, has, [
        ("offset", "h"), ("radius", "h"), ("phase", "f"), ("moverotation", "f"),
        ("radius2", "h"), ("pause1", "H"), ("pause2", "H"), ("phase1", "b"), ("phase2", "b"),
        ("postdelayphase", "f"), ("maxangle", "f"), ("angle", "f"), ("rotation", "f")])
    if has["has_parent"]:
        m["parent_offset"] = [r.raw("f"), r.raw("f")]
        m["parent"] = r.ref(read_mover)
    if has["has_position"]:
        m["position"] = [r.raw("f"), r.raw("f")]


def read_peg(r: Reader) -> dict:
    p = {"type": r.raw("B")}
    f = r.flags("hit", "variable", "has_unk18", "crumble", "has_unk20", "has_unk24",
                "unk17", "has_unk1c")
    p.update({k: v for k, v in f.items() if not k.startswith("has_")})
    optional(r, p, f, [("unk18", "I"), ("unk20", "I"), ("unk24", "B"), ("unk1c", "B")])
    return p


def read_base(r: Reader, o: dict) -> None:
    f = r.flags(
        "has_rolly", "has_bouncy", "has_peg", "has_mover", "has_unk4c", "collidable", "visible",
        "canmove", "has_solidcolor", "has_outlinecolor", "has_image", "has_imagedx", "has_imagedy",
        "has_imagerot", "background", "baseobj", "has_unkc8", "has_id", "has_unk50", "has_sound",
        "ballstopreset", "has_logic", "foreground", "has_maxbouncevel")
    if r.version > 0x0E:
        f.update(r.flags("drawsort", "foreground2", "has_subid", "has_flipperflags", "drawfloat",
                         "unk30", *(["drawshadow"] if r.version > 0x4F else [])))
    o.update({k: v for k, v in f.items() if not k.startswith("has_")})
    fields = [
        ("rolly", "f"), ("bouncy", "f"), ("unk4c", "I"), ("solidcolor", "I"), ("outlinecolor", "I"),
        ("image", "text"), ("imagedx", "f"), ("imagedy", "f"), ("imagerot", "f"), ("unkc8", "I"),
        ("id", "text"), ("unk50", "I"), ("sound", "B"), ("logic", "text"), ("maxbouncevel", "f")]
    if r.version > 0x0E:
        fields += [("subid", "I"), ("flipperflags", "B")]
    optional(r, o, f, fields)
    if f["has_peg"]:
        o["peg"] = read_peg(r)
    o["mover"] = r.ref(read_mover) if f["has_mover"] else None


def read_position(r: Reader, o: dict, own: bool) -> None:
    if own:
        o["position"] = [r.raw("f"), r.raw("f")]
    elif o["mover"]:
        m = o["mover"]
        o["position"] = list(m.get("position", m["anchor"]))
    else:
        raise LevelError(f"object without position or mover at {r.pos:#x}")


def read_line(r: Reader, o: dict) -> None:
    f = r.flags("has_leftangle", "has_rightangle", "onesided")
    o["onesided"] = f["onesided"]
    o["points"] = [[r.raw("f"), r.raw("f")], [r.raw("f"), r.raw("f")]]
    optional(r, o, f, [("leftangle", "f"), ("rightangle", "f")])


def read_poly(r: Reader, o: dict, with_points: bool = True) -> None:
    f = r.flags("unk12c", "has_normaldir", "has_rotation", "has_unk120", "own_position",
                "has_scale", "imagetile", "imagemirror")
    if r.version > 0x22:
        f.update(r.flags("has_unk138", "has_growtype", "has_unk140", "unk144"))
    o.update({k: v for k, v in f.items() if not k.startswith(("has_", "own_"))})
    optional(r, o, f, [("rotation", "f"), ("unk120", "f"), ("scale", "f"), ("normaldir", "b")])
    read_position(r, o, f["own_position"])
    if with_points:
        count = r.raw("I")
        if count > 100000:
            raise LevelError(f"point count {count} at {r.pos - 4:#x}")
        o["points"] = [[r.raw("f"), r.raw("f")] for _ in range(count)]
    if r.version > 0x22:
        optional(r, o, f, [("unk138", "B"), ("growtype", "I"), ("unk140", "H")])


def read_brick(r: Reader, o: dict) -> None:
    read_poly(r, o, with_points=False)
    f = r.flags("anchor181", "anchor182", "has_type", "has_subdiv", "has_angle", "has_leftangle",
                "has_rightangle", "has_thickness")
    f.update(r.flags("has_unk160", "has_unk164", "texflip"))
    o.update({k: v for k, v in f.items() if not k.startswith("has_")})
    o.update(type=0, subdiv=2, thickness=20.0, leftangle=0.0, rightangle=0.0)
    optional(r, o, f, [("unk160", "f"), ("unk164", "f"), ("type", "B"), ("subdiv", "B"),
                       ("leftangle", "f"), ("rightangle", "f")])
    if f["has_rightangle"]:
        o["rightangle"] = r.raw("f")      # the game writes and reads this one twice
    optional(r, o, f, [("angle", "f"), ("thickness", "f")])
    o["radius"], o["brickrotation"] = r.raw("f"), r.raw("f")
    o["colors"] = [r.raw("B") for _ in range(4)]


def read_circle(r: Reader, o: dict) -> None:
    f = r.flags("unk140", "own_position", "has_unk148", "unk164", "unk16d", "has_unk150",
                "has_unk160", "unk165")
    if r.version > 0x51:
        f.update(r.flags("has_unk14c"))
    o.update({k: v for k, v in f.items() if not k.startswith(("has_", "own_"))})
    read_position(r, o, f["own_position"])
    o["radius"] = r.raw("f")


def read_hole(r: Reader, o: dict) -> None:
    f = r.flags("circular", "has_unkec", "own_position", "has_score", "has_target", "has_outdelay",
                "has_exitvel")
    o.update(circular=f["circular"], width=r.raw("i"), height=r.raw("i"))
    optional(r, o, f, [("unkec", "H"), ("score", "I"), ("outdelay", "I")])
    if f["has_target"]:
        o["target"] = r.ref(read_object)
    read_position(r, o, f["own_position"])
    if f["has_exitvel"]:
        o["exitvel"] = [r.raw("f"), r.raw("f")]


def read_emitter(r: Reader, o: dict) -> None:
    revision = o["revision"] = r.raw("I")
    f = r.flags("circular", "attached", "additive", "orientrottovel", "randomstart", "own_position",
                "has_unkec", "has_scale", "has_color", "has_alpha", "has_velocity", "has_polar",
                "has_rotation", "has_emitterpos", "triggersleep")
    o.update({k: v for k, v in f.items() if not k.startswith(("has_", "own_"))})
    o.update(emitterimage=r.text(), width=r.raw("i"), height=r.raw("i"))
    if revision > 1:
        o.update(fastforward=r.raw("i"), hardwarerate=r.raw("f"), triggerobj=r.text(),
                 rateislooping=bool(r.raw("B")))
        if f["has_emitterpos"]:
            o.update(posx=r.value(), posy=r.value())
    read_position(r, o, f["own_position"])
    o["emitterimage"] = r.text()      # stored twice; the game keeps this copy
    o.update(randrate=r.raw("f"), softwarerate=r.raw("f"), spiralcount=r.raw("f"), max=r.raw("i"),
             alphafadeat=r.raw("f"), alphainto=r.raw("f"), duration=r.raw("f"),
             rate=r.value(), distrib=r.value())
    if f["has_rotation"]:
        o.update(rotation=r.value(), rotationvel=r.value(), rotationrand=r.raw("f"))
    if f["has_scale"]:
        o.update(scale=r.value(), scalevel=r.value(), scalerand=r.raw("f"))
    if f["has_color"]:
        o.update(colorr=r.value(), colorg=r.value(), colorb=r.value())
    if f["has_alpha"]:
        o["alpha"] = r.value()
    if f["has_velocity"]:
        o.update(velx=r.value(), vely=r.value(), velxrand=r.raw("f"), velyrand=r.raw("f"),
                 accx=r.raw("f"), gravity=r.raw("f"))
    if f["has_polar"]:
        o.update(polarvel=r.raw("f"), polarvelrand=r.raw("f"), polaracc=r.raw("f"),
                 velrot=r.raw("f"), velrotrand=r.raw("f"))
    if f["has_unkec"]:
        o["unkec"] = [r.raw("f"), r.raw("f")]


BODY = {2: read_line, 3: read_poly, 5: read_circle, 6: read_brick, 8: read_hole, 9: read_emitter}


def read_object(r: Reader, o: dict) -> None:
    start, kind = r.pos, r.raw("I")
    if kind not in KINDS:
        raise LevelError(f"unknown object kind {kind} at {start:#x}")
    o.update(kind=KINDS[kind], at=start)
    read_base(r, o)
    if kind in (4, 7):
        raise LevelError(f"{KINDS[kind]} records are not expected in level files ({start:#x})")
    if kind in BODY:
        BODY[kind](r, o)


def read_level(data: bytes) -> dict:
    r = Reader(data)
    r.version = r.raw("I")
    if not 0 < r.version <= MAX_VERSION:
        raise LevelError(f"unsupported level version {r.version:#x}")
    mode = r.raw("B")
    if mode != 1:
        raise LevelError(f"unsupported level mode {mode}")
    objects = [r.ref(read_object) for _ in range(r.raw("I"))]
    if r.pos != len(data):
        raise LevelError(f"{len(data) - r.pos} unread bytes after the last object")
    return {"version": r.version, "objects": objects}


if __name__ == "__main__":
    import sys
    from pak import read

    failures = 0
    files = {k: v for k, v in read("Nights").items() if k.startswith("levels/") and k.endswith(".dat")}
    for name, data in files.items():
        try:
            read_level(data)
        except LevelError as error:
            failures += 1
            print(f"{name}: {error}")
    print(f"{len(files) - failures} of {len(files)} levels read completely")
    sys.exit(bool(failures))
