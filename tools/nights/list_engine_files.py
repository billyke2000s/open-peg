"""Write Decompiled/Nights/engine-files.tsv: the installed files the Nights browser engine uses.

Runs the real build scripts in a temporary folder and notes every main.pak entry they open. Sounds, music and
menu pictures are copied in bulk, so those count only when the engine or menu code names them.
"""
import contextlib
import csv
import io
from pathlib import Path
import re
import runpy
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import pak  # noqa: E402

opened = set()


class Noted(dict):
    def __getitem__(self, key):
        opened.add(key)
        return super().__getitem__(key)


original = pak.read
pak.read = lambda game: Noted(original(game))
with tempfile.TemporaryDirectory() as folder, contextlib.chdir(folder), contextlib.redirect_stdout(io.StringIO()):
    Path("Nights").mkdir()
    for script in ("nights_data.py", "catalog.py", "interface.py", "story.py"):
        sys.argv = [script, "Nights"]
        with contextlib.suppress(SystemExit):
            runpy.run_path(str(ROOT / script), run_name="__main__")
    built_tunes = {p.stem[5:] for p in Path("Nights").glob("tune-*.js")}

code = "".join(p.read_text(encoding="utf-8") for p in [*sorted((ROOT / "engine").glob("*.js")), ROOT / "modes.js"])
named = set(re.findall(r"'([A-Za-z0-9_]+)'", code))      # quoted names only: many file names are also plain words
menu = {name.lower() for name in named}
tracks = set(re.findall(r"([a-z0-9_]+)\.ogg'", code))
bulk = ("sounds/", "images/mainmenu/", "images/interface/cannon")
used = {"main.pak/" + k for k in opened
        if not k.startswith(bulk) or Path(k).stem.rstrip("_") in (named if k.startswith("sounds/") else menu)}
for p in sorted((pak.root / "Peggle Nights" / "music").iterdir()):
    if p.suffix.lower() == ".mo3" and p.stem.lower() in built_tunes or p.suffix.lower() == ".ogg" and p.stem.lower() in tracks:
        used.add("music/" + p.name.lower())
if len(built_tunes) < 10:
    raise SystemExit("Not written: the board music was not built. Install ffmpeg with libopenmpt first.")
with (ROOT / "Decompiled/Nights/engine-files.tsv").open("w", encoding="utf-8", newline="") as stream:
    writer = csv.writer(stream, delimiter="\t", lineterminator="\n")
    writer.writerow(["path"])
    writer.writerows([p] for p in sorted(used))
print(len(used), "files used by the Nights engine")
