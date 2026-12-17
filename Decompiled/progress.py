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
    width, height = 1240, 590
    row = editions[0]
    total = int(row["total"])
    ghidra = int(row["ghidra"])
    flagged = int(row["warning_flagged"])
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Peggle Nights reverse-engineering evidence</title>',
        '<desc id="desc">Separate evidence counts for automated Ghidra output, warning flags, one standalone manual reconstruction, and 27,391 finite comparisons. Whole-game one-to-one completeness is unmeasured. No completion percentage is shown.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="26" fill="url(#bg)"/>',
        '<text x="44" y="50" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="24" font-weight="700">PEGGLE NIGHTS · REVERSE-ENGINEERING EVIDENCE</text>',
        '<text x="44" y="76" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="14">Recorded work and its evidence · these counts are not a whole-game completion score</text>',
    ]
    cards = [
        (44, 112, "AUTOMATIC GHIDRA OUTPUT", f"{ghidra:,} records", "Export inventory only; not 1:1 progress", "#70dfbd"),
        (626, 112, "WARNING REVIEW QUEUE", f"{flagged:,}", "Static-analysis warnings; not confirmed defects", "#ffb85b"),
        (44, 286, "STANDALONE RECONSTRUCTION", "1 routine", "Nights 005582b0 text reader", "#b497ff"),
        (626, 286, "FINITE COMPARISON", "27,391 cases", "Return value, cursor advance, and output", "#70dfbd"),
    ]
    for x, y, heading, value, note, accent in cards:
        lines.extend([
            f'<rect x="{x}" y="{y}" width="570" height="148" rx="16" fill="#211832" stroke="#49385e"/>',
            f'<rect x="{x}" y="{y}" width="6" height="148" rx="3" fill="{accent}"/>',
            f'<text x="{x + 24}" y="{y + 31}" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700">{escape(heading)}</text>',
            f'<text x="{x + 24}" y="{y + 82}" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="30" font-weight="700">{escape(value)}</text>',
            f'<text x="{x + 24}" y="{y + 119}" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="13">{escape(note)}</text>',
        ])
    lines.extend([
        '<rect x="44" y="462" width="1152" height="78" rx="14" fill="#332414" stroke="#79592d"/>',
        '<text x="66" y="491" fill="#ffcf72" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">WHOLE-GAME 1:1 STATUS: NOT MEASURED</text>',
        '<text x="66" y="517" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="13">The finite routine comparison does not establish equivalence outside those tested cases. No complete routine or behavior inventory exists as a denominator.</text>',
    ])
    lines.extend(
        [
            '<text x="44" y="568" fill="#a99db9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Automated pseudocode volume describes export status only; it is not the fraction of the original game reconstructed 1:1.</text>',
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
        "The repository does not support a whole-game 1:1 completion percentage. Its Ghidra function inventory is not a denominator for manually reconstructed behavior, and generated pseudocode is not evidence of equivalence.",
        "",
        "## What the chart counts",
        "",
        "The chart separates automatic output from manual reconstruction evidence. Ghidra's function inventory can miss code or classify data as code. A successful export means only that Ghidra returned text; it does not mean a person understood the function or that the output matches the original behavior.",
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
            "### Warning queue (static-analysis flags, not confirmed defects)",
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
