"""Refuse a change that breaks the progress rules in AGENTS.md.

    python tools/guard/progress_guard.py TRUSTED PROPOSED

TRUSTED is a copy of the protected branch, PROPOSED a copy with the change. Only scripts from TRUSTED are run; the
proposed files are read as data. It checks that the locked files are the same, that no function gained a better state
without its own evidence row, and that the tables, chart and report are what the locked scripts make from the data.
It cannot tell whether an evidence row is true, only that it names a real file and function.
"""
import collections
import csv
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

LOCKED = ("AGENTS.md", "Decompiled/AGENTS.md", "Decompiled/progress.py", "tools/nights/rebuilt.py",
          "tools/nights/function_map.py")
LOCKED_FOLDERS = (".github", "tools/guard")
NIGHTS = "Decompiled/Nights"
OUTPUTS = ("docs/assets/reverse-engineering-status.svg", "docs/assets/html-rebuild-status.svg", "docs/reverse-engineering-status.md",
           f"{NIGHTS}/installed-files.tsv")
STATES = {"yes", "part", "no", "browser", "shop"}

# Draws the chart from the file list saved in the repository, because the game is not installed here.
RENDER = r"""
import sys, tempfile
from pathlib import Path
root = Path(sys.argv[1]); sys.path.insert(0, str(root / "Decompiled"))
import progress as p
files = [(r["path"], int(r["size_bytes"])) for r in p.read_tsv(p.INVENTORY)]
game = Path(tempfile.mkdtemp()) / "Peggle Nights"; sizes = {}
for name, size in files:
    at = name.lower().find(".pak/")
    name = name if at < 0 else name[:at + 4]
    sizes[name] = sizes.get(name, 0) + size
for name, size in sizes.items():
    path = (game / name).resolve()
    if not path.is_relative_to(game.resolve()):
        raise SystemExit("bad path in installed-files.tsv")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as stream:
        stream.truncate(size)
p.GAME_ROOT = game; p.inventory_files = lambda: files
known = p.analyzed_image_hash(); p.installed_image_hash = lambda: known
editions, categories = p.collect()
p.CHART.write_text(p.render_svg(editions, categories), encoding="utf-8")
p.HTML_CHART.write_text(p.render_html_svg(), encoding="utf-8")
p.REPORT.write_text(p.render_report(editions, categories), encoding="utf-8")
p.INVENTORY.write_text(p.render_manifest(files), encoding="utf-8")
"""


def data(path):
    return path.read_bytes().replace(b"\r\n", b"\n") if path.is_file() and not path.is_symlink() else None


def table(root, name):
    with (root / NIGHTS / name).open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter="\t"))
    found = {row["address"]: row for row in rows}
    if len(found) != len(rows):
        raise ValueError(f"{name} lists an address twice")
    return found


def some(items):
    items = sorted(items)
    return f"{len(items):,}: " + ", ".join(items[:5]) + (" ..." if len(items) > 5 else "")


def check(trusted, proposed):
    bad = []
    names = set(LOCKED)
    for folder in LOCKED_FOLDERS:
        for root in (trusted, proposed):
            names |= {p.relative_to(root).as_posix() for p in (root / folder).rglob("*") if p.is_symlink() or not p.is_dir()}
    for name in sorted(names):
        if "__pycache__" not in name and data(trusted / name) != data(proposed / name):
            bad.append(f"{name} is locked and differs from the protected branch. If you did not touch it, update your "
                       "branch. If the change is wanted, only Billy can let it in.")

    old_map, new_map = table(trusted, "function-map.tsv"), table(proposed, "function-map.tsv")
    fixed = ("bytes_to_next", "block", "class", "class_evidence")
    moved = [a for a in old_map.keys() | new_map.keys()
             if a not in old_map or a not in new_map or any(old_map[a][k] != new_map[a][k] for k in fixed)]
    if moved:
        bad.append("function-map.tsv: functions added, removed, resized or moved to another block or class. " + some(moved))
    old_notes, new_notes = table(trusted, "notes.tsv"), table(proposed, "notes.tsv")
    unread = lambda m, n: {a for a, r in m.items() if r["block"] == "game" and r["read"] == "read" and a not in n}  # noqa: E731
    extra = unread(new_map, new_notes) - unread(old_map, old_notes)
    if extra:
        bad.append("marked as read with no row in notes.tsv. " + some(extra))
    empty = {a for a, r in new_notes.items() if r != old_notes.get(a) and not ((r["name"] or "").strip() and (r["what_it_does"] or "").strip())}
    if empty:
        bad.append("notes.tsv: new or changed rows with no name or description. " + some(empty))

    evidence = table(proposed, "evidence.tsv")
    game = {a for a, r in new_map.items() if r["block"] == "game"}
    for address, row in evidence.items():
        file, function = (row["html_file"] or "").strip(), (row["html_function"] or "").strip()
        source = proposed / file
        if address not in game:
            why = "is not a game function"
        elif address not in new_notes:
            why = "has no row in notes.tsv, so it does not count as read"
        elif row["state"] not in ("yes", "part"):
            why = "needs the state yes or part"
        elif not re.fullmatch(r"(engine/)?[\w-]+\.js", file) or data(source) is None:
            why = f"names a file that is not part of the HTML version: {file!r}"
        elif not re.fullmatch(r"[\w$.]+", function) or not re.search(rf"(?<![\w$]){re.escape(function.split('.')[-1])}(?![\w$])", source.read_text(encoding="utf-8")):
            why = f"names a function that is not in {file}: {function!r}"
        elif (row["test"] or "").strip() and data(proposed / row["test"].strip()) is None:
            why = f"names a test file that does not exist: {row['test']!r}"
        else:
            continue
        bad.append(f"evidence.tsv: {address} {why}")

    old, new = table(trusted, "rebuilt.tsv"), table(proposed, "rebuilt.tsv")
    if old.keys() != new.keys() or any(old[a]["bytes_to_next"] != new[a]["bytes_to_next"] for a in old.keys() & new.keys()):
        bad.append("rebuilt.tsv: the list or size of counted functions changed")
    if {r["rebuilt"] for r in new.values()} - STATES:
        bad.append("rebuilt.tsv: unknown state")
    level = {"no": 0, "part": 1, "yes": 2}
    for address in sorted(old.keys() & new.keys()):
        was, now = old[address]["rebuilt"], new[address]["rebuilt"]
        if was == now:
            continue
        if now in ("browser", "shop"):
            bad.append(f"rebuilt.tsv: {address} was taken out of the total ({was} to {now}). Ask Billy.")
        elif level.get(now, 0) > level.get(was, -1) and evidence.get(address, {}).get("state") != now:
            bad.append(f"rebuilt.tsv: {address} went from {was} to {now} without its own evidence.tsv row")

    # make everything again with the locked scripts and the proposed data
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder) / "work"
        shutil.copytree(trusted, work, ignore=shutil.ignore_patterns(".git", "game.c", "viewer.js"))
        for old_file in [*(work / NIGHTS).glob("*.tsv"), *(work / "docs/nights-spec").glob("*.md")]:
            old_file.unlink()
        for pattern in (f"{NIGHTS}/*.tsv", "docs/nights-spec/*.md"):
            for source in proposed.glob(pattern):
                if data(source) is not None:
                    shutil.copyfile(source, work / source.relative_to(proposed))
        for command, outputs in ((["tools/nights/rebuilt.py"], (f"{NIGHTS}/rebuilt.tsv",)), (["-c", RENDER, str(work)], OUTPUTS)):
            run = subprocess.run([sys.executable, "-B", *command], cwd=work, capture_output=True, text=True)
            if run.returncode:
                bad.append("could not make the chart from the data: " + run.stderr.strip()[-400:])
                break
            for name in outputs:
                if data(work / name) != data(proposed / name):
                    bad.append(f"{name} is not what the locked scripts make from the data. Run tools/nights/rebuilt.py, "
                               "then Decompiled/progress.py. Do not edit it by hand.")

    size = collections.Counter()
    for row in new.values():
        size[row["rebuilt"]] += int(row["bytes_to_next"])
    print(f"rebuilt {100 * size['yes'] / max(1, size['yes'] + size['part'] + size['no']):.1f}% of the needed game code")
    return bad


def main():
    trusted, proposed = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    try:
        bad = check(trusted, proposed)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        bad = [f"a progress file is missing or broken: {type(error).__name__}: {error}"]
    for line in bad[:40]:
        print("::error::" + line.replace("\n", " "))
    if bad:
        raise SystemExit(f"REFUSED: {len(bad)} problem(s). The rules are in AGENTS.md under STOP.")
    print("OK: progress rules kept")


if __name__ == "__main__":
    main()
