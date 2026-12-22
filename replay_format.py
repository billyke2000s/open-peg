"""Strict reader for Peggle Nights replay files, version 0x52: saved replays and the shots in main.pak/trailer.

Written from docs/nights-spec/replay-format.md. A replay holds one record per shot: the whole board just before it,
then the place and speed of every ball on every tick. Board objects use the level layout, so level_format.py reads those. Every field is
read in the order the game reads it, and a snapshot must end on its last byte. Fields without a known meaning are
named after their place in the game's memory.
"""
from __future__ import annotations

from level_format import FIRST_REF, LevelError, Reader, optional, read_base, read_mover, read_object, read_poly

VERSION = 0x52
LIMIT = 100000


class SnapshotReader(Reader):
    def ref(self, build):
        """As in level files, but a link to an object may point at any kind of object. Movers stay apart."""
        number = self.raw("I")
        if number > 1:
            if not 0 <= number - FIRST_REF < len(self.refs):
                raise LevelError(f"bad reference {number} at {self.pos - 4:#x}")
            kind, target = self.refs[number - FIRST_REF]
            if (kind is read_mover) != (build is read_mover):
                raise LevelError(f"reference {number} has the wrong type at {self.pos - 4:#x}")
            return target
        self.pos -= 4
        return super().ref(build)

    def many(self, fmt: str, *names: str) -> dict:
        return {name: self.raw(fmt) for name in names}

    def items(self, build) -> list:
        count = self.raw("I")
        if count > LIMIT:
            raise LevelError(f"count {count} at {self.pos - 4:#x}")
        return [build() for _ in range(count)]

    def ints(self) -> list:
        return self.items(lambda: self.raw("i"))

    def objects(self) -> list:
        return self.items(lambda: self.ref(read_board_object))

    def ball(self):
        return self.ref(read_ball)


def read_ball(r: Reader, o: dict) -> None:
    """A ball: the peg layout, then its movement and the state of the powers on it."""
    o["kind"] = "ball"
    read_base(r, o)
    f = r.flags("unk140", "own_position", "has_unk148", "unk164", "unk16d", "has_unk150", "has_link", "fireball")
    f.update(r.flags("has_unk14c"))
    position = [r.raw("f"), r.raw("f")] if f["own_position"] else None
    o.update(position=position, radius=r.raw("f"), velocity=[r.raw("f"), r.raw("f")],
             previous=[r.raw("f"), r.raw("f")], unk134=[r.raw("f"), r.raw("f")], unke4=r.raw("i"),
             unk10c=[r.raw("f"), r.raw("f")], trail=[[r.raw("f"), r.raw("f")] for _ in range(4)])
    f.update(r.flags("unk16e", "unk16f", "has_unk154", "has_unk15c", "has_unk158", "unk142", "unk144", "unk145"))
    o["unke8"] = r.raw("i")
    f.update(r.flags("unk146", "has_ball", "unk1a0", "has_unk180", "unk16c", "spooky"))
    o.update({k: v for k, v in f.items() if not k.startswith(("has_", "own_"))})
    optional(r, o, f, [("unk148", "i"), ("unk14c", "i"), ("unk150", "i")])
    if f["has_link"]:
        o["link"] = r.ref(read_board_object)
    optional(r, o, f, [("unk154", "i"), ("unk15c", "i"), ("unk158", "i"), ("unk180", "i")])
    if f["has_unk180"]:
        o.update(r.many("i", "unk184", "unk190"))
    if f["has_ball"]:
        o["ball"] = r.ball()
    o.update(r.many("i", "unk1a4", "unk188", "unk18c"))


def read_board_object(r: Reader, o: dict) -> None:
    kind = int.from_bytes(r.data[r.pos:r.pos + 4], "little")
    if kind != 4:
        return read_object(r, o)
    o["at"] = r.pos
    r.raw("I")
    read_ball(r, o)


def read_plain(r: Reader, o: dict) -> None:
    o["kind"] = "object"
    read_base(r, o)


def read_gun(r: SnapshotReader) -> dict:
    o = {"kind": "gun"}
    read_base(r, o)
    read_poly(r, o, with_points=False)
    f = r.flags("has_unk14c", "unk194", "has_turn", "unk195", "unk1a1", "unk1a2")
    o.update({k: v for k, v in f.items() if not k.startswith("has_")})
    optional(r, o, f, [("unk14c", "i")])
    if f["has_turn"]:
        o["turn"] = [r.raw("f") for _ in range(4)]
    o.update(angle=r.raw("f"), loaded=r.ball())
    return o


def read_effect(r: SnapshotReader) -> dict:
    o = {"type": r.raw("i"), "unkc": r.raw("i"), "unk10": r.raw("i"), "place": [r.raw("f"), r.raw("f")]}
    f = r.flags("has_unk1c", "has_unk20", "has_unk30", "has_unk24", "has_unk34", "has_unk28", "has_unk2c", "has_unk38")
    f.update(r.flags("has_object4c", "unk40", "has_object50", "has_unk3c", "has_object54"))
    o["unk40"] = f["unk40"]
    optional(r, o, f, [("unk1c", "f"), ("unk20", "f"), ("unk30", "i"), ("unk24", "f"), ("unk34", "i"), ("unk28", "f"),
                       ("unk2c", "f"), ("unk38", "B")])
    for name in ("object4c", "object50", "object54"):
        if f["has_" + name]:
            o[name] = r.ref(read_plain)
    optional(r, o, f, [("unk3c", "B")])
    o["unk4"] = r.raw("b")
    return o


def read_floating_text(r: SnapshotReader) -> dict:
    o = {"texts": r.items(r.text), "unk18": r.ints(), **r.many("i", "unk48", "unk4c"), **r.many("b", "unk50", "unk54")}
    o.update(r.many("i", "unk58", "font", "unk60", "unk64", "unk68", "unk6c", "unk70"))
    o.update(r.many("f", "unk80", "unk84", "unk88", "unk8c"))
    o["unused"] = r.raw("i")
    o["grades"] = r.items(lambda: [r.raw("f"), r.raw("i")])
    o["places"] = r.items(lambda: [r.raw("f"), r.raw("f"), r.raw("i")])
    o["unk90"] = r.raw("f")
    f = r.flags("has_unk74", "has_unk78", "has_unk98", "unk9c", "unk9d", "has_unka4", "has_object", "has_unka8")
    optional(r, o, f, [("unk74", "i"), ("unk78", "i"), ("unka4", "B")])
    if f["has_object"]:
        o.update(object=r.ref(read_plain), offset=[r.raw("f"), r.raw("f")])
    if f["has_unka8"]:
        o["unka8"] = [r.raw("i") for _ in range(3)]
    o["unk7c"] = r.raw("i")
    if f["has_unk98"]:
        o.update(unk94=r.raw("f"), unk98=r.raw("f"), unka0=r.raw("i"))
    return o


def read_duel_stats(r: SnapshotReader) -> dict:
    return {"revision": r.raw("B"), "counts": [r.raw("i") for _ in range(4)],
            "more": [r.raw("i") for _ in range(3)], "styles": r.ints()}


def read_power_state(r: SnapshotReader) -> dict:
    """The block that LogicMgr +74 points at."""
    o = {"state": r.raw("i"), "unk4": r.raw("i"), "unk8": r.raw("f"), "unkc": r.raw("i")}
    o["floats"] = [r.raw("f") for _ in range(4)]
    o.update(r.many("i", "unk40", "unk44", "unk48"))
    o["list"] = r.ints()
    return o


def read_player(r: SnapshotReader) -> dict:
    return {**r.many("i", "unk200", "unk208"), "name": r.text(), "power": r.raw("i"), "unk258": r.raw("i"),
            "charges": [r.raw("i") for _ in range(15)]}


def read_logic(r: SnapshotReader) -> dict:
    o = {"state": r.raw("i"), "time": r.raw("i"), "unkc": r.raw("i")}
    o.update(r.flags("unk19", "unk1a", "unk1d", "duel", "unkf8", "unk102", "unk2d8", "unk2d9"))
    o.update(r.flags("unk100", "unk1e", "unk1f", "unk104", "unk105", "unk107", "unk21", "unk17f"))
    f = r.flags("unk17c", "has_unk1ec", "has_unk1f0", "has_unk1f4", "unk1b", "unk1c", "unk70", "unk71")
    o.update({k: v for k, v in f.items() if not k.startswith("has_")})
    optional(r, o, f, [("unk1ec", "i"), ("unk1f0", "i"), ("unk1f4", "i")])
    o.update(gravity=r.raw("d"), unk24=r.raw("i"), unkec=r.raw("f"))
    o.update(r.many("i", "unk188", "unk18c", "unk198", "unk1a0", "unk1ac", "unk1b0", "unk1b4", "unk1b8", "unk2c",
                    "unk30", "unk34", "unk38", "unk1bc", "unk210", "unk214", "unk3c", "unk80", "unk84", "unk1c0",
                    "unk1c4", "unk1c8", "unk1cc", "unk1d0", "unk1d4", "unk10", "unk14", "unk1d8", "unk1dc", "unk1e0"))
    o["text88"] = r.text()
    o.update(r.many("i", "unk44", "unk48"))
    o["points"] = r.items(lambda: [r.raw("i"), r.raw("i"), r.raw("f"), r.raw("f")])
    o["power_state"] = read_power_state(r)
    o.update(r.many("i", "unk4c", "unk1e4"))
    o["pairs60"] = [[r.raw("B"), r.raw("B")] for _ in range(2)]
    o["unk1e8"] = r.raw("i")
    o["stats"] = [read_duel_stats(r) for _ in range(2 if o["duel"] else 1)]
    o.update(unk1a4=r.raw("H"), unk50=r.raw("B"))
    f = r.flags("has_unkf0", "unk106", "unk55", "unkb4", "unkb6", "unkb5", "unk17d", "unk17e")
    o.update({k: v for k, v in f.items() if not k.startswith("has_")})
    optional(r, o, f, [("unkf0", "f")])
    o.update(r.many("i", "unkac", "unkb0", "unused1", "unk3d4", "unused2", "unk3dc", "unk3e0", "unk40", "unk190", "unk78"))
    o.update(r.flags("unk181", "unk18", "unk72", "unk73"))
    o.update(unk3d8=r.raw("i"), unk58=[r.raw("B"), r.raw("B")], counters=r.ints(), unk16c=r.ints(), unk194=r.raw("i"))
    o["object"] = r.ref(read_plain)
    o["players"] = [read_player(r) for _ in range(2)]
    o["unk3e4"] = [r.raw("f") for _ in range(4)]
    o["lists"] = [r.objects() for _ in range(2)]
    o["sets"] = [r.objects() for _ in range(2)]
    return o


def read_sounds(r: SnapshotReader) -> dict:
    return {"waiting": r.items(lambda: [r.raw("i"), r.raw("i"), r.raw("i"), r.raw("i"), r.raw("f"), r.raw("f")]),
            "time": r.raw("i")}


def read_panels(r: SnapshotReader) -> dict:
    o = r.flags("unk178", "unk179")
    o.update(r.many("i", "unk48", "unk4c", "unk7c", "unk60", "unk64", "unk6c", "unk70", "unk74", "unk78"))
    o["tube"] = r.items(lambda: [r.raw("f"), r.raw("f")])
    o.update(r.many("i", "unk50", "unk54", "unk58"))
    o["text88"] = r.text()
    o.update(r.many("i", "unka4", "unka8", "unkac", "unkb0", "unkb4"))
    o["messages"] = [[r.raw("i"), r.text()] for _ in range(2)]
    o.update(r.many("i", "unk100", "unk104", "unk5c"))
    o.update(r.many("H", "unkf8", "unkfc"))
    o.update(r.many("i", "unk80", "unk68"))
    return o


def read_spin(r: SnapshotReader) -> dict:
    o = r.many("i", "unk180", "unk184")
    o.update(ball=r.ball(), object=r.ref(read_board_object), unk190=[r.raw("f"), r.raw("f")], unk198=r.raw("i"))
    o["cards"] = [r.raw("i") for _ in range(40)]
    o["rest"] = [r.raw("i") for _ in range(10)]
    return o


def read_flight(r: SnapshotReader) -> dict:
    """What happened in the shot: timed events, and the place and speed of every ball on every tick."""
    o = {"events": r.items(lambda: {"tick": r.raw("i"), **r.flags("first", "second")}), "marks": [r.raw("i"), r.raw("i")]}
    o["balls"] = []
    while count := r.raw("I"):
        if count > LIMIT:
            raise LevelError(f"count {count} at {r.pos - 4:#x}")
        run = {"ball": r.raw("i"), "tick": r.raw("i")}
        run["path"] = [[r.raw("f") for _ in range(4)] for _ in range(count)]      # x, y, x speed, y speed
        o["balls"].append(run)
    return o


def read_snapshot(data: bytes) -> dict:
    r = SnapshotReader(data)
    r.version = r.raw("I")
    if r.version != VERSION:
        raise LevelError(f"unsupported snapshot version {r.version:#x}")
    s = {"version": r.version, "mode": r.raw("B")}
    s.update(r.many("i", "unk10c", "unk2dc", "power", "power2", "trophy"))
    s["level"] = r.text()
    if r.flags("duel")["duel"]:
        s["duel"] = [r.raw("i"), r.text(), r.text()]
    s["objects"] = r.objects()
    s["gun"] = read_gun(r)
    s.update(unkda=r.raw("B"), unke8=r.raw("i"), unkec=r.raw("i"), unkdb=r.raw("B"), unkdc=r.raw("B"))
    s.update(r.many("i", "unke4", "unkf0", "unkf4"))
    s["characters"] = {**r.many("i", "chosen", "unk34", "unk30"), **r.flags("unk45")}
    s["effects"] = [r.items(lambda: read_effect(r)) for _ in range(5)]
    s["texts"] = {"unk4": r.raw("i"), "items": r.items(lambda: read_floating_text(r))}
    s["logic"] = read_logic(r)
    s["sounds"] = read_sounds(r)
    s["panels"] = read_panels(r)
    s.update(r.many("i", "unk794", "unkf8", "unkfc", "unk108", "unk10c", "game", "trophy2"))
    s.update(r.flags("unused1", "unused2", "unke0", "unke1"))
    zoom = r.flags("unk6e5", "has_zoom")
    if zoom["has_zoom"]:
        s["zoom"] = [r.raw("f"), r.raw("f"), r.raw("f"), r.raw("i")]
    if s["logic"]["state"] == 5:
        s["end"] = r.raw("i")
        if s["game"] != 6:
            s.update(r.flags("end_window"))
    if r.flags("spin")["spin"]:
        s["spin"] = read_spin(r)
    if r.pos < len(data):         # undo steps and saves can stop here
        s["flight"] = read_flight(r)
    while r.pos < len(data):      # the game stops after one flight; trailerFever3.dat has a second one
        s.setdefault("leftover", []).append(read_flight(r))
    return s


def read_replay(data: bytes) -> dict:
    r = Reader(data)
    version, score = r.raw("I"), r.raw("I")
    if version != VERSION:
        raise LevelError(f"unsupported replay version {version:#x}")
    shots = []
    for _ in range(r.raw("H")):
        size = r.raw("I")
        if r.pos + size > len(data):
            raise LevelError(f"truncated snapshot at {r.pos:#x}")
        shots.append(read_snapshot(data[r.pos:r.pos + size]))
        r.pos += size
    if r.pos != len(data):
        raise LevelError(f"{len(data) - r.pos} unread bytes after the last snapshot")
    return {"version": version, "score": score, "shots": shots}


if __name__ == "__main__":
    import json
    import sys
    from pak import read

    # python replay_format.py [OUT.json]   the JSON holds game data: keep it out of the repository
    files = {k: v for k, v in read("Nights").items() if k.startswith("trailer/") and k.endswith(".dat")}
    done = {}
    for name, data in files.items():
        try:
            done[name] = read_replay(data)
            for shot in done[name]["shots"]:
                print(name, "level", shot["level"], "objects", len(shot["objects"]),
                      "ticks", [len(b["path"]) for b in shot["flight"]["balls"]])
        except LevelError as error:
            print(f"{name}: {error}")
    print(f"{len(done)} of {len(files)} replay files read completely")
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf-8") as stream:
            json.dump(done, stream)
    sys.exit(len(done) != len(files))
