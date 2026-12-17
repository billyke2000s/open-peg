"""Generate the GitHub coverage table and SVG from the function manifests."""
from __future__ import annotations

import csv
from html import escape
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parent
DOCS = ROOT.parent / "docs"
CHART = DOCS / "assets" / "decompilation-progress.svg"
TABLE = DOCS / "decompilation-coverage.md"
EDITIONS = ("Deluxe", "Nights", "Extreme")


def rows_for(edition: str) -> list[dict[str, str]]:
    with (ROOT / edition / "functions.tsv").open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def alternate_entries(edition: str) -> set[str]:
    path = ROOT / edition / "alternate.c"
    if not path.exists():
        return set()
    text = path.read_text(encoding="utf-8", errors="replace")
    return set(re.findall(r"/\*\s*(?:angr fallback|ENTRY)\s*,?\s*(?:entry\s+)?([0-9a-fA-F]{8})", text))


def warning_count(edition: str) -> int:
    path = ROOT / edition / "review.tsv"
    with path.open(encoding="utf-8", newline="") as stream:
        return sum(row["File"] == "game.c" for row in csv.DictReader(stream, delimiter="\t"))


def collect() -> list[dict[str, int | str]]:
    result = []
    for edition in EDITIONS:
        rows = rows_for(edition)
        total = len(rows)
        successful = sum(row["status"] == "ok" for row in rows)
        failed = {row["address"].lower() for row in rows if row["status"] != "ok"}
        alternates = {entry.lower() for entry in alternate_entries(edition)}
        represented = failed & alternates
        result.append(
            {
                "edition": edition,
                "total": total,
                "ghidra": successful,
                "rate": successful / total if total else 0.0,
                "fallback": len(represented),
                "available": successful + len(represented),
                "unrepresented": len(failed - alternates),
                "warnings": warning_count(edition),
            }
        )
    return result


def render_svg(data: list[dict[str, int | str]]) -> str:
    width, height = 1000, 344
    x, bar_width, bar_height = 286, 620, 18
    colors = {"Deluxe": "#72e1c0", "Nights": "#c3a0ff", "Extreme": "#ffb85b"}
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Open Peg native pseudocode coverage</title>',
        '<desc id="desc">Ghidra C-like pseudocode output divided by function entries detected in each game executable. This is not executable byte coverage or source equivalence.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#20133d"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="24" fill="url(#bg)"/>',
        '<text x="40" y="50" fill="#fff4d3" font-family="Segoe UI,Arial,sans-serif" font-size="25" font-weight="700">NATIVE DECOMPILATION COVERAGE</text>',
        '<text x="40" y="77" fill="#c4b9da" font-family="Segoe UI,Arial,sans-serif" font-size="14">Ghidra C-like outputs / function entries found · fallback outputs shown in amber</text>',
    ]
    for index, item in enumerate(data):
        y = 126 + index * 64
        edition = str(item["edition"])
        total = int(item["total"])
        ghidra = int(item["ghidra"])
        fallback = int(item["fallback"])
        missing = max(0, total - ghidra - fallback)
        ghidra_width = bar_width * ghidra / total if total else 0
        fallback_width = bar_width * fallback / total if total else 0
        missing_width = bar_width * missing / total if total else 0
        color = colors[edition]
        rate = 100 * float(item["rate"])
        lines.extend(
            [
                f'<text x="40" y="{y + 5}" fill="#fff" font-family="Segoe UI,Arial,sans-serif" font-size="18" font-weight="700">{escape(edition)}</text>',
                f'<text x="40" y="{y + 25}" fill="#b9afca" font-family="Segoe UI,Arial,sans-serif" font-size="12">{int(item["warnings"]):,} review flags</text>',
                f'<rect x="{x}" y="{y - 9}" width="{bar_width}" height="{bar_height}" rx="9" fill="#3a304c"/>',
                f'<path d="M{x + 9} {y - 9} H{x + max(9, ghidra_width)} V{y + 9} H{x + 9} Q{x} {y + 9} {x} {y} Q{x} {y - 9} {x + 9} {y - 9}Z" fill="{color}"/>' if ghidra_width else "",
                f'<rect x="{x + ghidra_width:.2f}" y="{y - 9}" width="{fallback_width:.2f}" height="{bar_height}" fill="#ffb85b"/>' if fallback_width else "",
                f'<rect x="{x + ghidra_width + fallback_width:.2f}" y="{y - 9}" width="{missing_width:.2f}" height="{bar_height}" rx="{9 if missing else 0}" fill="#564c68"/>' if missing_width else "",
                f'<text x="928" y="{y - 12}" fill="{color}" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="19" font-weight="700">{rate:.2f}%</text>',
                f'<text x="928" y="{y + 24}" fill="#c4b9da" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="12">{ghidra:,} / {total:,} · {fallback} fallback</text>',
            ]
        )
    lines.extend(
        [
            '<circle cx="44" cy="320" r="5" fill="#72e1c0"/><text x="56" y="324" fill="#d6cee4" font-family="Segoe UI,Arial,sans-serif" font-size="12">Ghidra output</text>',
            '<circle cx="170" cy="320" r="5" fill="#ffb85b"/><text x="182" y="324" fill="#d6cee4" font-family="Segoe UI,Arial,sans-serif" font-size="12">Alternate decompiler output</text>',
            '<text x="958" y="324" fill="#978ca9" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11">Counts are function entries, not bytes or source lines.</text>',
            '</svg>',
        ]
    )
    return "\n".join(line for line in lines if line)


def render_table(data: list[dict[str, int | str]]) -> str:
    lines = [
        "# Native decompilation coverage",
        "",
        "These figures count function entries reported by Ghidra's function manager for the embedded Windows game executable. The rate is the share with Ghidra C-like pseudocode in `game.c`; it is not a percentage of executable bytes, original source lines, or verified behavior.",
        "",
        "| Edition | Detected entries | Ghidra output | Ghidra rate | Alternate output | Any output | Review flags |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for item in data:
        lines.append(
            f"| {item['edition']} | {item['total']:,} | {item['ghidra']:,} | {100 * float(item['rate']):.4f}% | {item['fallback']} | {item['available']:,} / {item['total']:,} | {item['warnings']:,} |"
        )
    lines.extend(
        [
            "",
            "The alternate column counts failed Ghidra entries that have an angr pseudocode fallback. `Any output` counts Ghidra pseudocode plus those fallbacks. Review flags are Ghidra warning rows, not confirmed bugs. Pseudocode is an approximation produced by static analysis; it is not original C++ and has not been proven 1:1 equivalent to the native game.",
            "",
            "Regenerate the SVG and this table with `python Decompiled/progress.py` after updating the function manifests.",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> None:
    data = collect()
    (CHART.parent).mkdir(parents=True, exist_ok=True)
    DOCS.mkdir(parents=True, exist_ok=True)
    CHART.write_text(render_svg(data), encoding="utf-8")
    TABLE.write_text(render_table(data), encoding="utf-8")
    for item in data:
        print(
            f"{item['edition']}: Ghidra {item['ghidra']:,}/{item['total']:,} "
            f"({100 * float(item['rate']):.4f}%), alternate {item['fallback']}, "
            f"unrepresented {item['unrepresented']}, review flags {item['warnings']:,}"
        )


if __name__ == "__main__":
    main()
