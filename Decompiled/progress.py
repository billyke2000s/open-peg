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


def render_svg(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    width, height = 1240, 690
    bar_x, bar_width, bar_height = 340, 560, 18
    max_total = max(int(row["total"]) for row in editions)
    colors = {
        "no_warning_flag": "#70dfbd",
        "warning_flagged": "#ffb85b",
        "fallback": "#b497ff",
        "unrepresented": "#f16f7c",
    }
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Peggle Nights reverse-engineering work state</title>',
        '<desc id="desc">Counts of Ghidra output and warning-flagged function entries for Peggle Nights, followed by its warning queue grouped by primary reason. A separate callout records one bounded manual reconstruction. This chart is not a project-completion percentage.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="26" fill="url(#bg)"/>',
        '<text x="44" y="50" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="24" font-weight="700">PEGGLE NIGHTS · REVERSE-ENGINEERING STATUS</text>',
        '<text x="44" y="76" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="14">Active native analysis scope · generated output is not manual review or game completion</text>',
    ]

    legend = [
        ("Ghidra output · no warning flag", colors["no_warning_flag"]),
        ("Ghidra output · warning flagged", colors["warning_flagged"]),
        ("Alternate output only", colors["fallback"]),
        ("No output", colors["unrepresented"]),
    ]
    legend_x = 44
    for label, color in legend:
        lines.extend(
            [
                f'<rect x="{legend_x}" y="101" width="10" height="10" rx="3" fill="{color}"/>',
                f'<text x="{legend_x + 16}" y="110" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="11">{escape(label)}</text>',
            ]
        )
        legend_x += 295 if label.startswith("Ghidra output") else 205

    lines.extend(
        [
            '<text x="44" y="151" fill="#f4dfaa" font-family="Segoe UI,Arial,sans-serif" font-size="16" font-weight="700">NIGHTS FUNCTION EXPORT INVENTORY</text>',
            '<text x="44" y="171" fill="#a99db9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Bar lengths are scaled by detected entry count. A warning-free decompiler row is not the same as a manually understood function.</text>',
        ]
    )

    for index, row in enumerate(editions):
        y = 208 + index * 58
        total = int(row["total"])
        edition = str(row["edition"])
        values = [
            int(row["no_warning_flag"]),
            int(row["warning_flagged"]),
            int(row["fallback"]),
            int(row["unrepresented"]),
        ]
        lines.append(
            f'<text x="44" y="{y + 4}" fill="#fff" font-family="Segoe UI,Arial,sans-serif" font-size="16" font-weight="700">{escape(edition)}</text>'
        )
        lines.append(
            f'<text x="44" y="{y + 21}" fill="#b7acc8" font-family="Segoe UI,Arial,sans-serif" font-size="11">{total:,} detected</text>'
        )
        lines.append(
            f'<rect x="{bar_x}" y="{y - 10}" width="{bar_width * total / max_total:.2f}" height="{bar_height}" rx="9" fill="#39304a"/>'
        )
        cursor = bar_x
        keys = ["no_warning_flag", "warning_flagged", "fallback", "unrepresented"]
        for value, key in zip(values, keys):
            segment_width = bar_width * value / max_total
            if value:
                radius = min(8, segment_width / 2)
                lines.append(
                    f'<rect x="{cursor:.2f}" y="{y - 10}" width="{segment_width:.2f}" height="{bar_height}" rx="{radius:.2f}" fill="{colors[key]}"/>'
                )
            cursor += segment_width
        lines.append(
            f'<text x="{bar_x + bar_width + 20}" y="{y + 3}" fill="#e6deef" font-family="Segoe UI,Arial,sans-serif" font-size="12">Ghidra {int(row["ghidra"]):,} · flagged {int(row["warning_flagged"]):,} · alternate {int(row["fallback"])} · none {int(row["unrepresented"])}</text>'
        )

    lines.extend(
        [
            '<path d="M44 300H1196" stroke="#514469"/>',
            '<text x="44" y="332" fill="#f4dfaa" font-family="Segoe UI,Arial,sans-serif" font-size="16" font-weight="700">NIGHTS GHIDRA WARNING QUEUE · PRIMARY REASON</text>',
            '<text x="44" y="352" fill="#a99db9" font-family="Segoe UI,Arial,sans-serif" font-size="11">One primary triage category per warning-flagged function; these entries still require analyst interpretation.</text>',
        ]
    )
    max_category = max(categories.values(), default=1)
    category_bar_x, category_bar_width = 300, 600
    ordered = sorted(categories.items(), key=lambda item: (-item[1], item[0]))
    for index, (name, count) in enumerate(ordered):
        y = 383 + index * 24
        width_value = category_bar_width * count / max_category
        color = "#ffb85b" if index == 0 else "#db9d57"
        lines.extend(
            [
                f'<text x="44" y="{y + 10}" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="12">{escape(name)}</text>',
                f'<rect x="{category_bar_x}" y="{y}" width="{width_value:.2f}" height="12" rx="6" fill="{color}" opacity="{max(0.48, 1 - index * 0.06):.2f}"/>',
                f'<text x="{category_bar_x + category_bar_width + 14}" y="{y + 10}" fill="#f4e9d2" font-family="Segoe UI,Arial,sans-serif" font-size="12">{count:,}</text>',
            ]
        )

    lines.extend(
        [
            '<rect x="44" y="555" width="1152" height="62" rx="12" fill="#30234a" stroke="#66517f"/>',
            '<text x="64" y="580" fill="#f4dfaa" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">MANUAL RECONSTRUCTION RECORDED</text>',
            '<text x="64" y="602" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="13">Nights 005582b0 text reader · 27,391 finite cases compared · bounded result, not whole-game equivalence</text>',
        ]
    )

    total_entries = sum(int(row["total"]) for row in editions)
    ghidra_count = sum(int(row["ghidra"]) for row in editions)
    flagged = sum(int(row["warning_flagged"]) for row in editions)
    fallback = sum(int(row["fallback"]) for row in editions)
    y = height - 35
    lines.extend(
        [
            '<path d="M44 650H1196" stroke="#514469"/>',
            f'<text x="44" y="{y}" fill="#c9bdd9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Peggle Nights: {total_entries:,} detected · {ghidra_count:,} Ghidra outputs · {flagged:,} warning-flagged · {fallback} alternate-only</text>',
            f'<text x="1196" y="{y}" fill="#ffcf72" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="11" font-weight="700">BEHAVIORAL COMPLETENESS: NOT MEASURED</text>',
            '</svg>',
        ]
    )
    return "\n".join(lines)


def render_report(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    lines = [
        "# Peggle Nights reverse-engineering status",
        "",
        "**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.",
        "",
        "There is no defensible overall completion percentage yet. The repository has no finite, reviewed inventory of Nights game behaviors or functions understood against the native executable. Ghidra output counts measure generated text, not how much of the game has been recovered.",
        "",
        "## What the chart counts",
        "",
        "The upper chart groups Ghidra-detected function entries by the current export artifacts. Ghidra's function inventory can miss code or classify data as code. A warning-free row only means `functions.tsv` has output and `review.tsv` has no warning row for that address; it does not mean a person understood or verified the function. The lower chart groups warning-flagged entries by the single primary category in `triage.tsv`.",
        "",
        "| Active target | Detected entries | Ghidra output | Ghidra output with warning flags | Ghidra output without warning flags | Alternate-only | No output |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for row in editions:
        lines.append(
            f"| {row['edition']} | {row['total']:,} | {row['ghidra']:,} | {row['warning_flagged']:,} | {row['no_warning_flag']:,} | {row['fallback']} | {row['unrepresented']} |"
        )
    lines.extend(
        [
            "",
            "### Primary warning categories",
            "",
            "| Category | Function entries |",
            "| --- | ---: |",
        ]
    )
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
            "| Manual reconstruction | Nights `005582b0` has a text-reader reconstruction with a finite 27,391-case comparison record. | One bounded investigation; it does not establish general equivalence. |",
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
        ]
    )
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
