"""Generate a count-based native-analysis work-state chart from manifests."""
from __future__ import annotations

import csv
from html import escape
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parent
DOCS = ROOT.parent / "docs"
CHART = DOCS / "assets" / "reverse-engineering-status.svg"
REPORT = DOCS / "reverse-engineering-status.md"
# Manual reverse-engineering work is currently scoped to Peggle Nights.
# The other editions have generated exports, but are not active targets here.
EDITIONS = ("Nights",)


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
        category_by_address = {
            row["Address"].lower(): row["Review category"]
            for row in triage
            if row["Address"].lower() in warning_addresses
        }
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


def file_metrics(name: str) -> tuple[int, int]:
    data = (ROOT / "Nights" / name).read_bytes()
    return len(data), data.count(b"\n")


def inventory_files() -> list[tuple[str, int]]:
    return sorted(
        ((path.relative_to(ROOT / "Nights").as_posix(), path.stat().st_size)
         for path in (ROOT / "Nights").rglob("*") if path.is_file()),
        key=lambda item: item[1], reverse=True,
    )


def file_kind(name: str) -> tuple[str, str]:
    if name == "game.c":
        return "Ghidra pseudocode", "#9677e8"
    if name == "decoded_005582b0.c":
        return "standalone reconstruction", "#ffc45c"
    if name == "viewer.js":
        return "source viewer bundle", "#55c8b0"
    if name.endswith(".tsv"):
        return "indexes and review data", "#5799bd"
    return "metadata", "#7e8ba3"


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


def render_svg(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    width, height = 1240, 750
    row = editions[0]
    ghidra = int(row["ghidra"])
    flagged = int(row["warning_flagged"])
    files = inventory_files()
    total_bytes = sum(size for _, size in files)
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Peggle Nights WizTree-style file treemap</title>',
        '<desc id="desc">Treemap of all files in Decompiled/Nights, with each rectangle sized in proportion to its byte size. A footer lists every file and exact byte size, including the standalone 005582b0 reconstruction.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="26" fill="url(#bg)"/>',
        '<text x="44" y="48" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="24" font-weight="700">PEGGLE NIGHTS · FILE SIZE TREEMAP</text>',
        f'<text x="44" y="76" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="13">{len(files)} files · {total_bytes:,} bytes total · rectangle area is proportional to file size</text>',
    ]
    rectangles = layout_treemap(files, 32, 100, 1176, 438)
    for name, size, x, y, w, h in rectangles:
        kind, color = file_kind(Path(name).name)
        lines.append(
            f'<rect x="{x:.2f}" y="{y:.2f}" width="{max(0, w - 2):.2f}" height="{max(0, h - 2):.2f}" fill="{color}" stroke="#171124" stroke-width="2"/>'
        )
        if w >= 190 and h >= 70:
            lines.extend([
                f'<text x="{x + 16:.2f}" y="{y + 31:.2f}" fill="#170f25" font-family="Consolas,monospace" font-size="17" font-weight="700">{escape(Path(name).name)}</text>',
                f'<text x="{x + 16:.2f}" y="{y + 56:.2f}" fill="#211832" font-family="Segoe UI,Arial,sans-serif" font-size="13">{size:,} bytes · {escape(kind)}</text>',
            ])
    lines.append('<text x="44" y="572" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-weight="700">FILE KEY · EXACT SIZES</text>')
    for index, (name, size) in enumerate(files):
        col, r = index % 3, index // 3
        x = 44 + col * 400
        y = 600 + r * 30
        kind, color = file_kind(Path(name).name)
        detail = f"{name} · {size:,} B"
        if name == "game.c":
            detail += f" · {ghidra:,} Ghidra entries · {flagged:,} warning flags"
        elif name == "decoded_005582b0.c":
            detail += " · 1 routine · 27,391 tests"
        lines.extend([
            f'<rect x="{x}" y="{y - 9}" width="9" height="9" rx="2" fill="{color}"/>',
            f'<text x="{x + 16}" y="{y}" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">{escape(detail)}</text>',
        ])
    lines.extend([
        '<text x="44" y="720" fill="#ffcf72" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700">File size shows what is stored in this folder; it is not a measure of whole-game 1:1 completion.</text>',
        '</svg>',
    ])
    return "\n".join(lines)



def render_report(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    row = editions[0]
    files = inventory_files()
    lines = [
        "# Peggle Nights reverse-engineering status",
        "",
        "**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.",
        "",
        "The repository does not support a whole-game 1:1 completion percentage. Its Ghidra function inventory is not a denominator for manually reconstructed behavior, and generated pseudocode is not evidence of equivalence.",
        "",
        "## Nights folder files and sizes",
        "",
        "| File | Contents | Size |",
        "| --- | --- | ---: |",
    ]
    for name, size in files:
        kind, _ = file_kind(Path(name).name)
        detail = kind
        if name == "game.c":
            detail = f"Ghidra pseudocode; {row['ghidra']:,} outputs from {row['total']:,} detected functions; {row['warning_flagged']:,} warning flags"
        elif name == "decoded_005582b0.c":
            detail = "Separate 005582b0 routine reconstruction; 27,391 finite comparisons"
        lines.append(f"| `Decompiled/Nights/{name}` | {detail} | {size:,} bytes |")
    lines.extend([
        "",
        "The treemap rectangle areas represent bytes on disk, as in a disk usage treemap. They do not represent the amount of game behavior reconstructed. Ghidra function discovery can miss code or classify data as code; successful export does not establish behavioral equivalence.",
        "",
        "### Ghidra warning categories",
        "",
        "| Category | Function entries |",
        "| --- | ---: |",
    ])
    for category, count in sorted(categories.items(), key=lambda item: (-item[1], item[0])):
        lines.append(f"| {category} | {count:,} |")
    lines.extend(
        [
            "",
            "Warning categories are static-analysis observations, not confirmed errors. They have not been presented as completed manual review.",
            "",
            "## Concrete work still open",
            "",
            "| Work area | Evidence in this repository | Current state |",
            "| --- | --- | --- |",
            "| Manual warning review | Nights function entries carry Ghidra warning flags and are assigned one primary triage reason. | Open; triage is not a human review record. |",
            "| Manual reconstruction | Nights `005582b0` has a standalone text-reader reconstruction. | One routine; no whole-function or whole-game equivalence claim. |",
            "| Differential comparison | 27,391 cases compare return value, cursor advance, and output against the isolated native routine. | Finite tested cases only; other inputs are unmeasured. |",
            "| Native behavior comparison | No complete runtime-comparison inventory is tracked here. | Not measured. |",
            "| Browser-game parity | Known approximations and missing systems are listed in [browser-port.md](browser-port.md). | Incomplete. |",
            "",
            "## What remains unmeasured",
            "",
            "- How many Nights functions have been manually understood and named correctly.",
            "- How many Nights game systems have been reconstructed from the original binary.",
            "- How much Nights behavior has been compared against the running Windows game.",
            "- Source-level or behavioral 1:1 equivalence. The pseudocode is generated analysis output, not recovered original C++.",
            "",
            "The browser game is a separate, incomplete implementation. Its current features and known gaps are described in [browser-port.md](browser-port.md).",
            "",
            "Regenerate this report and chart from `functions.tsv`, `review.tsv`, and `triage.tsv` with `python Decompiled/progress.py`.",
            "",
        ])
    return "\n".join(lines)


def main() -> None:
    editions, categories = collect()
    CHART.parent.mkdir(parents=True, exist_ok=True)
    DOCS.mkdir(parents=True, exist_ok=True)
    CHART.write_text(render_svg(editions, categories), encoding="utf-8")
    REPORT.write_text(render_report(editions, categories), encoding="utf-8")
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
