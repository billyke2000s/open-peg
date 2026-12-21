"""Write Decompiled/Nights/function-map.tsv and print what is left to understand in the Nights executable.

The class names come from the RTTI the compiler left in the image. The linker kept each source file's code together, so
a function between two methods of one class is put with that class as a guess ("near"); that is not proof of ownership.
The "read" column: "read" is a function described in docs/nights-spec or Decompiled/Nights/notes.tsv after reading its
pseudocode once; "partly read" is one described from its first part, its texts and its calls; "pattern" was sorted by an
automatic rule (getters, containers, clean-up code) that was checked on samples. None of them means every line is
understood, or that the description was tested against the running code.
"""
import bisect
import collections
import csv
from pathlib import Path
import re
import struct
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import inspect_game  # noqa: E402

BASE = 0x400000
# block borders, set where the class names change from one kind of code to the next
BLOCKS = [(0x401000, "game"), (0x4E0000, "PopCap framework"), (0x580000, "framework and image or data libraries"),
          (0x630000, "C and C++ runtime"), (0x650000, "compiler clean-up and start-up code")]
LAST_CODE = 0x66F000


def missed_starts(image, known):
    """Aligned game addresses after padding or a return that are called, loaded as a constant or held in data."""
    game, end = BLOCKS[0][0], BLOCKS[1][0]
    found = set()
    for at in range(game - BASE, LAST_CODE - BASE):
        op = image[at]
        if op == 0xE8:                                                  # call
            found.add((at + BASE + 5 + struct.unpack_from("<i", image, at + 1)[0]) & 0xFFFFFFFF)
        elif op in (0x68, 0xB8, 0xB9, 0xBA, 0xBE, 0xBF, 0xC7):          # push or mov of a constant
            found.add(struct.unpack_from("<I", image, at + (2 if op == 0xC7 else 1))[0])
    found.update(struct.unpack_from("<I", image, at)[0] for at in range(LAST_CODE - BASE + 0x1000, len(image) - 3, 4))
    # exception returns also look like this; they begin by restoring a frame and are not functions
    return sorted(a for a in found if game <= a < end and a % 16 == 0 and a not in known
                  and image[a - BASE - 1] in (0xCC, 0x90, 0xC3) and image[a - BASE - 2] in (0xCC, 0x90, 0xC3, 0x5D, 0x5F, 0x5E, 0x5B, 0xC9))


def main():
    inspect_game.load("Nights")
    pe = inspect_game.pe
    image = pe.get_memory_mapped_image()
    word = lambda a: struct.unpack_from("<I", image, a - BASE)[0]  # noqa: E731
    with (ROOT / "Decompiled/Nights/functions.tsv").open(encoding="utf-8", newline="") as stream:
        entries = sorted(int(r["address"], 16) for r in csv.DictReader(stream, delimiter="\t"))
    known, owners = set(entries), collections.defaultdict(set)
    for m in re.finditer(rb"\.\?AV([\w@]+)@@\x00", image):
        name = "::".join(reversed(m.group(1).decode().split("@")))
        for r in re.finditer(re.escape(struct.pack("<I", m.start() - 8 + BASE)), image):
            col = r.start() - 12
            if col < 0 or struct.unpack_from("<I", image, col)[0]:
                continue
            for q in re.finditer(re.escape(struct.pack("<I", col + BASE)), image):
                slot = q.start() + 4 + BASE
                while 0x401000 <= word(slot) < LAST_CODE:
                    if word(slot) in known:
                        owners[word(slot)].add(name)
                    slot += 4
    text = "".join(p.read_text(encoding="utf-8") for p in (ROOT / "docs/nights-spec").glob("*.md"))
    read = {int(a, 16): "read" for a in re.findall(r"`(00[0-9a-f]{6})`", text)}
    with (ROOT / "Decompiled/Nights/notes.tsv").open(encoding="utf-8", newline="") as stream:
        for r in csv.DictReader(stream, delimiter="\t"):
            read.setdefault(int(r["address"], 16), r["how"])
    sure = [(a, next(iter(owners[a]))) for a in entries if len(owners.get(a, ())) == 1]
    spots = [a for a, _ in sure]
    total = collections.defaultdict(lambda: [0, 0, 0, 0])
    classes = collections.defaultdict(lambda: [0, 0, 0, 0])
    rows = []
    for a, end in zip(entries, entries[1:] + [LAST_CODE]):
        block = [name for start, name in BLOCKS if a >= start][-1]
        size, how, name = end - a, "", ""
        if a in owners:
            name, how = "|".join(sorted(owners[a])[:3]), "vtable" if len(owners[a]) == 1 else "shared vtable entry"
        else:
            i = bisect.bisect(spots, a)
            if 0 < i < len(sure) and sure[i - 1][1] == sure[i][1]:
                name, how = sure[i][1], "near"
        rows.append((f"{a:08x}", size, block, name, how, read.get(a, "")))
        for t in (total[block], classes[name if how in ("vtable", "near") else "(no class found)"] if block == "game" else [0] * 4):
            t[0] += 1
            t[1] += size
            if a in read:
                t[2] += 1
                t[3] += size
    with (ROOT / "Decompiled/Nights/function-map.tsv").open("w", encoding="utf-8", newline="") as stream:
        out = csv.writer(stream, delimiter="\t", lineterminator="\n")
        out.writerow(("address", "bytes_to_next", "block", "class", "class_evidence", "read"))
        out.writerows(rows)
    print(f"{'block':42}{'functions':>10}{'bytes':>10}{'read':>7}{'bytes read':>12}")
    for name, (n, size, r, rs) in total.items():
        print(f"{name:42}{n:>10,}{size:>10,}{r:>7}{rs:>12,}")
    missed = missed_starts(image, known)
    print(f"\nStarts in the game block that Ghidra did not list: {len(missed)} " + " ".join(f"{a:08x}" for a in missed))
    print("\nGame block, largest unread first")
    for name, (n, size, r, rs) in sorted(classes.items(), key=lambda c: c[1][3] - c[1][1])[:45]:
        print(f"{name:42}{n:>10,}{size:>10,}{r:>7}{rs:>12,}")


if __name__ == "__main__":
    main()
