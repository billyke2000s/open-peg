"""Generate the Nights install treemap and function-output status report."""
from __future__ import annotations

import argparse
import csv
import hashlib
from html import escape
from io import StringIO
import os
from pathlib import Path
import re
import struct


ROOT = Path(__file__).resolve().parent
DOCS = ROOT.parent / "docs"
CHART = DOCS / "assets" / "reverse-engineering-status.svg"
REPORT = DOCS / "reverse-engineering-status.md"
INVENTORY = ROOT / "Nights" / "installed-files.tsv"
INSTALL_ROOT = Path(os.environ.get("PEGGLE_INSTALL_ROOT", r"C:\Program Files (x86)\Steam\steamapps\common"))
GAME_ROOT = INSTALL_ROOT / "Peggle Nights"
# Manual reverse-engineering work is currently scoped to Peggle Nights.
# The other editions have generated exports, but are not active targets here.
EDITIONS = ("Nights",)


ENGINE_FILES = ROOT / "Nights" / "engine-files.tsv"
SPEC = DOCS / "nights-spec"


def read_tsv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def alternate_entries(edition: str) -> set[str]:
    path = ROOT / edition / "alternate.c"
    if not path.exists():
        return set()
    text = path.read_text(encoding="utf-8", errors="replace")
    return {
        address.lower()
        for address in re.findall(
            r"/\*\s*(?:angr fallback|ENTRY)\s*,?\s*(?:entry\s+)?([0-9a-fA-F]{8})",
            text,
        )
    }


def collect() -> tuple[list[dict[str, int | str]], dict[str, int]]:
    editions: list[dict[str, int | str]] = []
    all_categories: dict[str, int] = {}
    for edition in EDITIONS:
        functions = read_tsv(ROOT / edition / "functions.tsv")
        review = read_tsv(ROOT / edition / "review.tsv")
        triage = read_tsv(ROOT / edition / "triage.tsv")
        total = len(functions)
        ghidra_addresses = {
            row["address"].lower() for row in functions if row["status"] == "ok"
        }
        failed_addresses = {
            row["address"].lower() for row in functions if row["status"] != "ok"
        }
        warning_addresses = {
            row["Address"].lower() for row in review if row["File"] == "game.c"
        }
        fallback_addresses = failed_addresses & alternate_entries(edition)
        unrepresented = failed_addresses - fallback_addresses
        if len(ghidra_addresses | failed_addresses) != total:
            raise ValueError(f"{edition}: duplicate function address in functions.tsv")
        unknown = warning_addresses - ghidra_addresses
        if unknown:
            raise ValueError(f"{edition}: review flag without Ghidra output at {min(unknown)}")
        category_by_address = {}
        for row in triage:
            address = row["Address"].lower()
            if address not in warning_addresses:
                continue
            category = row["Review category"].strip()
            if not category or address in category_by_address:
                raise ValueError(f"{edition}: empty or duplicate triage category at {address}")
            category_by_address[address] = category
        missing = warning_addresses - category_by_address.keys()
        if missing:
            raise ValueError(f"{edition}: missing triage for {len(missing)} flags, first at {min(missing)}")
        for category in category_by_address.values():
            all_categories[category] = all_categories.get(category, 0) + 1

        editions.append(
            {
                "edition": edition,
                "total": total,
                "ghidra": len(ghidra_addresses),
                "warning_flagged": len(ghidra_addresses & warning_addresses),
                "no_warning_flag": len(ghidra_addresses - warning_addresses),
                "fallback": len(fallback_addresses),
                "unrepresented": len(unrepresented),
            }
        )
    return editions, all_categories


def inventory_files() -> list[tuple[str, int]]:
    if not GAME_ROOT.is_dir():
        raise FileNotFoundError(
            f"Peggle Nights install not found at {GAME_ROOT}; set PEGGLE_INSTALL_ROOT to the Steam common folder"
        )
    files = []
    for path in GAME_ROOT.rglob("*"):
        if not path.is_file():
            continue
        relative = path.relative_to(GAME_ROOT).as_posix()
        if path.suffix.lower() == ".pak":
            entries, overhead = read_pak_directory(path)
            archive_root = relative
            files.extend((f"{archive_root}/{name}", size) for name, size in entries)
            if overhead:
                files.append((f"{archive_root}/[archive index]", overhead))
        else:
            files.append((relative, path.stat().st_size))
    return sorted(files, key=lambda item: item[1], reverse=True)


def read_pak_directory(path: Path) -> tuple[list[tuple[str, int]], int]:
    data = path.read_bytes().translate(bytes(value ^ 247 for value in range(256)))
    offset = 8
    entries = []
    while data[offset] == 0:
        name_size = data[offset + 1]
        offset += 2
        name = data[offset:offset + name_size].decode("latin1").replace("\\", "/")
        offset += name_size
        size = struct.unpack_from("<I", data, offset)[0]
        offset += 12
        entries.append((name, size))
    payload_offset = offset + 1
    payload_size = sum(size for _, size in entries)
    if payload_offset + payload_size != len(data):
        raise ValueError(f"Unexpected Peggle PAK layout in {path.name}")
    return entries, len(data) - payload_size


def installed_image_hash() -> str | None:
    data = (GAME_ROOT / "PeggleNights.exe").read_bytes()
    for match in re.finditer(b"MZ", data):
        start = match.start()
        if not start or start + 64 >= len(data):
            continue
        pe_offset = int.from_bytes(data[start + 60:start + 64], "little")
        signature = start + pe_offset
        if signature + 4 <= len(data) and data[signature:signature + 4] == b"PE\0\0":
            return hashlib.sha256(data[start:]).hexdigest()
    return None


def analyzed_image_hash() -> str | None:
    text = (ROOT / "Nights" / "checksums.txt").read_text(encoding="utf-8")
    match = re.search(r"Embedded image SHA256\s+([0-9a-fA-F]{64})", text)
    return match.group(1).lower() if match else None


def engine_files() -> set[str]:
    """Files the browser engine uses, listed by tools/nights/list_engine_files.py."""
    return {row["path"].lower() for row in read_tsv(ENGINE_FILES)} if ENGINE_FILES.is_file() else set()


def is_level(name: str) -> bool:
    return bool(re.search(r"\.pak/(?:.*/)?levels/[^/]+\.dat$", name.lower()))


def spec_functions() -> int:
    """Native functions cited by address in docs/nights-spec."""
    entries = {row["address"].lower() for row in read_tsv(ROOT / "Nights" / "functions.tsv")}
    text = "".join(path.read_text(encoding="utf-8") for path in SPEC.glob("*.md"))
    return len(entries & set(re.findall(r"`(00[0-9a-f]{6})`", text)))


def reading() -> dict[str, int]:
    """Function and byte counts from function-map.tsv, written by tools/nights/function_map.py."""
    count = dict.fromkeys(("part", "part_bytes", "pattern", "pattern_bytes", "read", "read_bytes", "game", "game_bytes", "other", "other_bytes"), 0)
    for row in read_tsv(ROOT / "Nights" / "function-map.tsv"):
        size = int(row["bytes_to_next"])
        for key in (("game",) if row["block"] == "game" else ("other",)) + (({"read": "read", "partly read": "part", "pattern": "pattern"}[row["read"]],) if row["read"] and row["block"] == "game" else ()):
            count[key] += 1
            count[key + "_bytes"] += size
    return count


def rebuilt() -> dict[str, list[int]]:
    """Functions and bytes for each state in rebuilt.tsv, written by tools/nights/rebuilt.py."""
    count = {state: [0, 0] for state in ("yes", "part", "no", "browser", "shop")}
    for row in read_tsv(ROOT / "Nights" / "rebuilt.tsv"):
        count[row["rebuilt"]][0] += 1
        count[row["rebuilt"]][1] += int(row["bytes_to_next"])
    return count


def is_recording(name: str) -> bool:
    return bool(re.search(r"\.pak/trailer/[^/]+\.dat$", name.lower()))


def file_kind(name: str) -> tuple[str, str]:
    path, low = Path(name), name.lower()
    if path.name.lower() == "pegglenights.exe":
        return "game program, see the function counts", "#ffc45c"
    if is_level(name):
        return "level file, every byte read by level_format.py", "#36c5c9"
    if path.name == "[archive index]":
        return "file list of the PAK archive, read by the loader", "#36c5c9"
    if is_recording(name):
        return "recorded shots, every byte read by replay_format.py", "#36c5c9"
    if low.startswith("drm/"):
        return "copy protection, not part of the game", "#4a4666"
    if path.suffix.lower() in {".exe", ".dll", ".ocx", ".sys"}:
        return "library by another company, not Peggle code", "#8a6fb0"
    if low in USED:
        return "media or text, nothing to decompile; used by the HTML version", "#5b8df0"
    return "media or text, nothing to decompile; not in the HTML version yet", "#40598f"


USED = engine_files()


def layout_treemap(files, x: float, y: float, width: float, height: float):
    if len(files) == 1:
        name, size = files[0]
        return [(name, size, x, y, width, height)]
    total = sum(size for _, size in files)
    running, split = 0, 1
    for index, (_, size) in enumerate(files[:-1], start=1):
        running += size
        split = index
        if running >= total / 2:
            break
    first, second = files[:split], files[split:]
    first_size = sum(size for _, size in first)
    if width >= height:
        first_width = width * first_size / total
        return layout_treemap(first, x, y, first_width, height) + layout_treemap(
            second, x + first_width, y, width - first_width, height)
    first_height = height * first_size / total
    return layout_treemap(first, x, y, width, first_height) + layout_treemap(
        second, x, y + first_height, width, height - first_height)


def layout_install_tree(files, x: float, y: float, width: float, height: float):
    file_sizes = dict(files)
    rectangles = []

    def walk(prefix: str, rx: float, ry: float, rw: float, rh: float) -> None:
        child_sizes: dict[str, int] = {}
        child_paths: dict[str, list[str]] = {}
        for relative, size in files:
            if prefix:
                if not relative.startswith(prefix + "/"):
                    continue
                remainder = relative[len(prefix) + 1:]
            else:
                remainder = relative
            child = remainder.split("/", 1)[0]
            child_sizes[child] = child_sizes.get(child, 0) + size
            child_paths.setdefault(child, []).append(relative)
        cells = layout_treemap(sorted(child_sizes.items(), key=lambda item: item[1], reverse=True), rx, ry, rw, rh)
        for child, size, cx, cy, cw, ch in cells:
            full = f"{prefix}/{child}" if prefix else child
            if full in file_sizes:
                rectangles.append((full, size, cx, cy, cw, ch))
            else:
                walk(full, cx, cy, cw, ch)

    walk("", x, y, width, height)
    return rectangles


def render_svg(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    width, height = 1240, 1120
    row = editions[0]
    total_functions = int(row["total"])
    exported = int(row["ghidra"])
    flagged = int(row["warning_flagged"])
    clean = int(row["no_warning_flag"])
    failed = int(row["unrepresented"])
    installed_hash = installed_image_hash()
    analysis_hash = analyzed_image_hash()
    image_matches = installed_hash is not None and installed_hash == analysis_hash
    files = inventory_files()
    total_bytes = sum(size for _, size in files)
    installed_count = sum(1 for path in GAME_ROOT.rglob("*") if path.is_file())
    archive_count = sum(
        1 for name, _ in files
        if ".pak/" in name.lower() and Path(name).name != "[archive index]"
    )
    levels = [size for name, size in files if is_level(name)]
    engine = [size for name, size in files if not is_level(name) and name.lower() in USED]
    seen = reading()
    code_bytes = seen["game_bytes"] + seen["other_bytes"]
    recordings = sum(is_recording(name) for name, _ in files)
    kinds = [file_kind(name)[0] for name, _ in files]
    used_media = sum("used by the HTML" in kind for kind in kinds)
    other_media = sum("not in the HTML" in kind for kind in kinds)
    made = rebuilt()
    needed_bytes = sum(made[state][1] for state in ("yes", "part", "no"))
    needed = sum(made[state][0] for state in ("yes", "part", "no"))
    skipped = made["browser"][0] + made["shop"][0]
    done_pct, part_pct = 100 * made["yes"][1] / needed_bytes, 100 * made["part"][1] / needed_bytes
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Peggle Nights reverse-engineering treemap</title>',
        f'<desc id="desc">WizTree-style treemap of installed Peggle Nights files and {archive_count:,} entries inside its PAK archives. Rectangle area follows bytes. The large number is the share of the needed game code that is both read and rebuilt in the HTML version. The executable tile is split by code size into rebuilt, partly rebuilt, not rebuilt, not needed and library code. Level files are teal, recorded shots are teal too, art, sound, music and text are blue because they hold no code, and copy protection is dark.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="26" fill="url(#bg)"/>',
        '<text x="44" y="48" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="24" font-weight="700">PEGGLE NIGHTS · WHAT IS IN THE GAME</text>',
        f'<text x="44" y="76" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="13">{installed_count} installed files · {archive_count:,} packed entries · {total_bytes:,} bytes · tile area follows file size</text>',
        f'<text x="1206" y="80" fill="#fff3d1" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="64" font-weight="700">{done_pct:.0f}%</text>',
        f'<text x="1005" y="34" fill="#fff3d1" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="15" font-weight="700">decompiled AND rebuilt in the HTML version</text>',
        f'<text x="1005" y="56" fill="#c5bad8" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="13">another {part_pct:.0f}% is partly rebuilt · {100 * seen["read"] / max(1, seen["game"]):.0f}% has been read</text>',
        '<text x="1005" y="76" fill="#a99db9" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11">by code size; only finished parts count; library code is not counted</text>',
    ]
    rectangles = layout_install_tree(files, 32, 100, 1176, 610)
    for name, size, x, y, w, h in rectangles:
        kind, color = file_kind(name)
        if Path(name).name.lower() == "pegglenights.exe":
            inset = 2
            inner_x, inner_y = x + inset, y + inset
            inner_w, inner_h = max(1, w - 2 * inset), max(1, h - 2 * inset)
            shares = [(made["yes"], "#43bd84", "rebuilt in the HTML"), (made["part"], "#a6d98f", "partly rebuilt"), (made["no"], "#ffc45c", "read, not rebuilt"),
                      ([skipped, made["browser"][1] + made["shop"][1]], "#6f7f8f", "not needed in a browser"), ([seen["other"], seen["other_bytes"]], "#8a6fb0", "library code, not read")]
            if image_matches:
                exe_fill = "#211832"
                status_tiles, at = [], inner_x
                for (number, size_), colour, meaning in shares:
                    part_w = inner_w * size_ / code_bytes
                    status_tiles.append(f'<rect x="{at:.2f}" y="{inner_y:.2f}" width="{part_w:.2f}" height="{inner_h:.2f}" fill="{colour}"><title>{number:,} functions: {meaning}</title></rect>')
                    at += part_w
                match_note = "analysis image hash matches installed executable"
            else:
                exe_fill = "#ed6675"
                status_tiles = []
                match_note = "analysis image hash does not match installed executable"
            lines.extend([
                f'<rect x="{x:.2f}" y="{y:.2f}" width="{max(0,w-1):.2f}" height="{max(0,h-1):.2f}" fill="{exe_fill}" stroke="#171124" stroke-width="2"><title>PeggleNights.exe · {size:,} bytes · {exported:,}/{total_functions:,} detected functions exported · {failed} detected export failures · {match_note}</title></rect>',
                *status_tiles,
            ])
            if w >= 150 and h >= 65:
                label_color = "#211832"
                lines.extend([
                    f'<text x="{x + 9:.2f}" y="{y + 20:.2f}" fill="{label_color}" font-family="Consolas,monospace" font-size="11" font-weight="700">PeggleNights.exe</text>',
                    f'<text x="{x + 9:.2f}" y="{y + 36:.2f}" fill="{label_color}" font-family="Segoe UI,Arial,sans-serif" font-size="10">{made["yes"][0]:,} of {needed:,} needed functions rebuilt</text>',
                ])
            continue
        lines.append(
            f'<rect x="{x:.2f}" y="{y:.2f}" width="{max(0,w-1):.2f}" height="{max(0,h-1):.2f}" fill="{color}" stroke="#171124" stroke-width="1"><title>{escape(name)} · {size:,} bytes · {escape(kind)}</title></rect>'
        )
        if w >= 62 and h >= 30 and not (w >= 128 and h >= 54):
            label = Path(name).name
            room = int((w - 10) / 5.6)
            label = label if len(label) <= room else label[:max(1, room - 1)] + "\u2026"
            lines.append(f'<text x="{x + 5:.2f}" y="{y + 14:.2f}" fill="#f5f1fa" fill-opacity=".85" font-family="Consolas,monospace" font-size="9">{escape(label)}</text>')
        if w >= 128 and h >= 54:
            lines.extend([
                f'<text x="{x + 9:.2f}" y="{y + 22:.2f}" fill="#f5f1fa" font-family="Consolas,monospace" font-size="11" font-weight="700">{escape(Path(name).name)}</text>',
                f'<text x="{x + 9:.2f}" y="{y + 39:.2f}" fill="#e1dcec" font-family="Segoe UI,Arial,sans-serif" font-size="10">{size:,} B · {escape(kind)}</text>',
            ])
    lines.extend([
        '<text x="44" y="739" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-weight="700">GAME CODE</text>',
        '<text x="350" y="739" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-weight="700">GAME FILES</text>',
        '<rect x="44" y="755" width="14" height="14" rx="2" fill="#43bd84"/>',
        f'<text x="66" y="767" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Green · {made["yes"][0]:,} functions read and rebuilt</text>',
        '<rect x="44" y="779" width="14" height="14" rx="2" fill="#a6d98f"/>',
        f'<text x="66" y="791" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Pale green · {made["part"][0]:,} read, partly rebuilt</text>',
        '<rect x="44" y="803" width="14" height="14" rx="2" fill="#ffc45c"/>',
        f'<text x="66" y="815" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Yellow · {made["no"][0]:,} read, not rebuilt yet</text>',
        '<rect x="44" y="827" width="14" height="14" rx="2" fill="#8a6fb0"/>',
        f'<text x="66" y="839" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Purple · {seen["other"]:,} library functions, not read</text>',
        '<rect x="44" y="851" width="14" height="14" rx="2" fill="#6f7f8f"/>',
        f'<text x="66" y="863" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Slate · {skipped:,} not needed: memory, Windows and shop code</text>',
        '<rect x="350" y="755" width="14" height="14" rx="2" fill="#36c5c9"/>',
        f'<text x="372" y="767" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Teal · {len(levels)} levels, {recordings} recorded shots, 2 file lists: all read</text>',
        '<rect x="350" y="779" width="14" height="14" rx="2" fill="#5b8df0"/>',
        f'<text x="372" y="791" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Blue · {used_media} art, sound, music, text: in the HTML</text>',
        '<rect x="350" y="803" width="14" height="14" rx="2" fill="#40598f"/>',
        f'<text x="372" y="815" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Dark blue · {other_media} the same, not in the HTML yet</text>',
        '<rect x="350" y="827" width="14" height="14" rx="2" fill="#4a4666"/>',
        '<text x="372" y="839" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Grey · copy protection, left out on purpose</text>',
        '<path d="M660 738V1024" stroke="#514469"/>',
        '<text x="690" y="739" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="16" font-weight="700">RAW GHIDRA EXPORT, NOT UNDERSTANDING</text>',
        f'<text x="690" y="771" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">{exported:,} Ghidra outputs / {total_functions:,} functions detected · {failed} detected failures</text>',
        '<rect x="690" y="790" width="470" height="20" rx="8" fill="#ed6675"/>',
        f'<rect x="690" y="790" width="{470 * clean / max(1,total_functions):.2f}" height="20" rx="8" fill="#43bd84"/>',
        f'<rect x="{690 + 470 * clean / max(1,total_functions):.2f}" y="790" width="{470 * flagged / max(1,total_functions):.2f}" height="20" fill="#ffc45c"/>',
        f'<text x="690" y="833" fill="#70dfbd" font-family="Segoe UI,Arial,sans-serif" font-size="11">{clean:,} no-warning outputs</text>',
        f'<text x="1160" y="833" fill="#ffc45c" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11">{flagged:,} warning-flagged outputs</text>',
        '<text x="690" y="869" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">BEHAVIOUR WORK</text>',
        '<text x="690" y="892" fill="#70dfbd" font-family="Segoe UI,Arial,sans-serif" font-size="12">Shots recorded by the real game · 4,945 / 5,030 ball ticks match the HTML engine</text>',
        '<text x="690" y="912" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">Ball, one tick at a time · 334,327 / 334,526 match the native code</text>',
        '<text x="690" y="932" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">Space Blast, Flower Power, Electrobolt · 1,097 / 1,098 runs match</text>',
        '<text x="690" y="952" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">Scoring and style shots · 22,408 / 22,408 match</text>',
        '<text x="690" y="972" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">CPU shot choice · 4,000 / 4,000 match · whole ball flights · 204 / 488</text>',
        '<text x="690" y="1004" fill="#ffcf72" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700">Whole-game 1:1 completion is not measured.</text>',
        f'<text x="690" y="1024" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="10">Chart made from the installed game file: {"yes" if image_matches else "no"}</text>',
        '<text x="44" y="899" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">GHIDRA WARNINGS BY CATEGORY</text>',
        '<text x="44" y="1056" fill="#a99db9" font-family="Segoe UI,Arial,sans-serif" font-size="10">Read = described once. Rebuilt = the HTML does that job; judged for each class, not line by line. Unsorted functions count as missing.</text>',
        '</svg>',
    ])
    max_category = max(categories.values(), default=1)
    chart_x, chart_width = 286, 310
    for index, (category, count) in enumerate(sorted(categories.items(), key=lambda item: (-item[1], item[0]))):
        y = 912 + index * 19
        width_value = max(2, chart_width * count / max_category)
        opacity = max(0.5, 1 - index * 0.07)
        lines.insert(-1, f'<text x="44" y="{y + 9}" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="10">{escape(category)}</text>')
        lines.insert(-1, f'<rect x="{chart_x}" y="{y}" width="{width_value:.2f}" height="11" rx="5" fill="#d79f5c" opacity="{opacity:.2f}"/>')
        lines.insert(-1, f'<text x="{chart_x + chart_width + 9}" y="{y + 9}" fill="#f4e9d2" font-family="Segoe UI,Arial,sans-serif" font-size="10">{count:,}</text>')
    return "\n".join(lines)



def render_report(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    row = editions[0]
    files = inventory_files()
    installed_hash = installed_image_hash()
    analysis_hash = analyzed_image_hash()
    image_matches = installed_hash is not None and installed_hash == analysis_hash
    physical_paths = [path for path in GAME_ROOT.rglob("*") if path.is_file()]
    total_bytes = sum(path.stat().st_size for path in physical_paths)
    packed_count = sum(
        1 for name, _ in files
        if ".pak/" in name.lower() and Path(name).name != "[archive index]"
    )
    dlls = [
        (path.relative_to(GAME_ROOT).as_posix(), path.stat().st_size)
        for path in sorted(physical_paths, key=lambda path: path.name.lower()) if path.suffix.lower() == ".dll"
    ]
    exe_size = next((size for name, size in files if name == "PeggleNights.exe"), 0)
    lines = [
        "# Peggle Nights reverse-engineering status",
        "",
        "**Active native target: Peggle Nights.** The chart maps the installed game tree and expands the two PAK archives into their member files. It uses only relative file names and sizes from the local install.",
        "",
        "## Installed file inventory",
        "",
        f"- {len(physical_paths):,} physical files totaling {total_bytes:,} bytes.",
        f"- {packed_count:,} entries inside main.pak and levelpacks/z_spring.pak, shown as virtual child files in the treemap.",
        f"- {len(files):,} treemap tiles, including archive directory overhead.",
        f"- Ghidra input hash matches this installed executable: {'yes' if image_matches else 'no'}. Installed image SHA-256: {installed_hash or 'not found'}.",
        "- Each tile's area is proportional to file bytes. Hover a tile in the SVG for its path, size, and type.",
        "- The [full relative-path manifest](../Decompiled/Nights/installed-files.tsv) records size, kind, and decompile status for each tile.",
        "",
        "| Native module | Size | Decompiled status |",
        "| --- | ---: | --- |",
        f"| PeggleNights.exe | {exe_size:,} bytes | {'Game code read in part' if image_matches else 'Not mapped'}: Ghidra output exists for {row['ghidra']:,} of {row['total']:,} detected functions; {row['warning_flagged']:,} entries have warning flags. |",
    ]
    for name, size in dlls:
        lines.append(f"| {name} | {size:,} bytes | Library by another company (sound or picture decoding). Not Peggle code, not decompiled. |")
    lines.extend([
        "",
"The large number counts game functions only. Pictures, sound, music and text are not code, so there is nothing in them to decompile and they do not lower it. They are blue when the HTML version uses them ([engine-files.tsv](../Decompiled/Nights/engine-files.tsv)) and dark blue when it does not yet, for example menu, trophy room and credits files. "
        f"Teal tiles are the {sum(is_level(name) for name, _ in files)} level files, which `level_format.py` reads to the last byte, and the file lists of the two PAK archives. The {sum(is_recording(name) for name, _ in files)} recorded shots in `trailer/` are teal too: `replay_format.py` reads every byte of them ([replay-format.md](nights-spec/replay-format.md)). Grey is the copy protection.",
        "",
        "### How much has been read",
        "",
        f"Of {reading()['game']:,} game functions, **{reading()['read']:,} have been read and described** ({100 * reading()['read_bytes'] / reading()['game_bytes']:.0f}% of the game code by size), {reading()['part']:,} are partly read, and {reading()['pattern']:,} are only sorted by an automatic rule. Descriptions are in [notes.tsv](../Decompiled/Nights/notes.tsv). Another {reading()['other']:,} functions belong to the PopCap framework, libraries, the C++ runtime and compiler clean-up code. Every function is listed in [function-map.tsv](../Decompiled/Nights/function-map.tsv); block borders and classes marked `near` are inferred from address order.",
        "",
        "Read means the pseudocode was read through once and summed up in a line or two. The names are ours, the summaries can be wrong, and most were not tested by running the code. What was tested is listed in [nights-spec](nights-spec/README.md).",
        "",
        "### Function output and warning queue",
        "",
        f"Ghidra emitted {row['ghidra']:,} function outputs from {row['total']:,} functions it detected. {row['unrepresented']:,} detected entries have no output. Function discovery itself can miss code, so these counts are not whole-binary coverage. In the game block, `tools/nights/function_map.py` looks for code that is called or pointed to but not listed. It finds five tiny functions, which set up or free a list or an error object: `004010a0`, `0043f690`, `0047f220`, `0047f400` and `0047ffd0`.",
        "",
        "| Ghidra warning category | Entries |",
        "| --- | ---: |",
    ])
    for category, count in sorted(categories.items(), key=lambda item: (-item[1], item[0])):
        lines.append(f"| {category} | {count:,} |")
    lines.extend([
        "",
        "Warning flags are static-analysis observations, not confirmed defects. Entries without a warning flag have not automatically been manually reviewed.",
        "",
        "### Separate reconstruction",
        "",
        "Decompiled/Nights/decoded_005582b0.c contains one independent routine reconstruction. Its output value, cursor advance, and return value were compared with the isolated native routine for 27,391 finite cases. This does not establish equivalence for arbitrary inputs.",
        "",
        "### Behaviour spec and browser engine",
        "",
        f"[nights-spec](nights-spec/README.md) cites {spec_functions()} native functions by address and lists what was run against the native code, with the misses. The browser engine in `engine/` is written from it. A cited function has been read for the spec; that does not mean all of it is understood.",
        "",
        "## Whole-game 1:1 status",
        "",
        "Not measured. The repository has no complete function or behavior inventory that can serve as a defensible denominator. The file-size treemap and function-output counts must not be read as a whole-game completion percentage.",
        "",
        "Regenerate the chart, report, and relative file manifest with python Decompiled/progress.py. Set PEGGLE_INSTALL_ROOT to the Steam common directory if the install is not in its default location.",
        "",
    ])
    return "\n".join(lines)


def render_manifest(files: list[tuple[str, int]]) -> str:
    stream = StringIO(newline="")
    writer = csv.writer(stream, delimiter="\t", lineterminator="\n")
    writer.writerow(("path", "size_bytes", "kind", "decompile_status"))
    image_matches = installed_image_hash() == analyzed_image_hash()
    for name, size in files:
        kind = file_kind(name)[0]
        if Path(name).name.lower() == "pegglenights.exe":
            status = "partial; see function status chart" if image_matches else "analysis hash mismatch; status not mapped"
        elif is_level(name) or is_recording(name) or Path(name).name == "[archive index]":
            status = "read"
        else:
            status = "nothing to decompile" if "nothing to decompile" in kind else "left out"
        writer.writerow((name, size, kind, status))
    return stream.getvalue()



def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check generated files without writing")
    args = parser.parse_args()
    editions, categories = collect()
    files = inventory_files()
    outputs = {
        CHART: render_svg(editions, categories),
        REPORT: render_report(editions, categories),
        INVENTORY: render_manifest(files),
    }
    if args.check:
        stale = [
            str(path) for path, content in outputs.items()
            if not path.is_file() or path.read_text(encoding="utf-8") != content.replace("\r\n", "\n")
        ]
        if stale:
            raise SystemExit("Missing or stale outputs:\n" + "\n".join(stale))
    else:
        for path, content in outputs.items():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="" if path == INVENTORY else None)
    for row in editions:
        print(
            f"{row['edition']}: {row['ghidra']:,} Ghidra outputs; "
            f"{row['warning_flagged']:,} warning-flagged; {row['fallback']} alternate-only; "
            f"{row['unrepresented']} with no output"
        )
    print(
        f"Total: {sum(int(row['total']) for row in editions):,} detected entries, "
        f"{sum(categories.values()):,} warning-flagged; behavioral completeness not measured."
    )


if __name__ == "__main__":
    main()
