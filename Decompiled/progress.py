"""Generate a count-based native-analysis work-state chart from manifests."""
from __future__ import annotations

import csv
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


def render_svg(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    width, height = 1240, 650
    row = editions[0]
    total = int(row["total"])
    ghidra = int(row["ghidra"])
    flagged = int(row["warning_flagged"])
    clean = int(row["no_warning_flag"])
    game_bytes, game_lines = file_metrics("game.c")
    manual_bytes, manual_lines = file_metrics("decoded_005582b0.c")
    bar_x, bar_width = 64, 1112
    flagged_width = bar_width * flagged / max(1, clean + flagged)
    clean_width = bar_width - flagged_width
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Peggle Nights decompiled file inventory</title>',
        '<desc id="desc">File-level inventory of the Nights Ghidra export and the separate 005582b0 reconstruction. The game.c file contains 12,421 generated function entries; 2,748 have warning flags. The standalone routine was compared for 27,391 finite cases. Whole-game one-to-one completeness is not measured.</desc>',
        '<defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
        f'<rect width="{width}" height="{height}" rx="26" fill="url(#bg)"/>',
        '<text x="44" y="50" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="24" font-weight="700">PEGGLE NIGHTS · DECOMPILED FILE INVENTORY</text>',
        '<text x="44" y="76" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="14">Native source artifacts, generated amount, and separately reconstructed code</text>',
        '<rect x="44" y="102" width="1152" height="260" rx="16" fill="#211832" stroke="#49385e"/>',
        '<text x="64" y="134" fill="#70dfbd" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700">AUTOMATIC GHIDRA EXPORT</text>',
        '<text x="64" y="169" fill="#fff3d1" font-family="Consolas,monospace" font-size="19" font-weight="700">Decompiled/Nights/game.c</text>',
        f'<text x="64" y="205" fill="#fff3d1" font-family="Segoe UI,Arial,sans-serif" font-size="26" font-weight="700">{ghidra:,} function entries exported</text>',
        f'<text x="64" y="229" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="13">{game_bytes:,} bytes · {game_lines:,} newline-terminated lines · Ghidra reported {total:,} functions</text>',
        f'<rect x="{bar_x}" y="250" width="{bar_width}" height="22" rx="11" fill="#30263e"/>',
        f'<rect x="{bar_x}" y="253" width="{flagged_width:.2f}" height="16" fill="#ffb85b"/>',
        f'<rect x="{bar_x + flagged_width:.2f}" y="253" width="{clean_width:.2f}" height="16" fill="#70dfbd"/>',
        f'<text x="64" y="299" fill="#ffcf72" font-family="Segoe UI,Arial,sans-serif" font-size="13">{flagged:,} entries with Ghidra warning flags</text>',
        f'<text x="1196" y="299" fill="#70dfbd" text-anchor="end" font-family="Segoe UI,Arial,sans-serif" font-size="13">{clean:,} entries without warning flags</text>',
        '<text x="64" y="333" fill="#a99db9" font-family="Segoe UI,Arial,sans-serif" font-size="11">Bar shows warning-flag distribution in generated output; it is not a correctness or completion scale.</text>',
        '<rect x="44" y="382" width="1152" height="132" rx="16" fill="#211832" stroke="#49385e"/>',
        '<text x="64" y="414" fill="#b497ff" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="700">SEPARATE RECONSTRUCTION</text>',
        '<text x="64" y="446" fill="#fff3d1" font-family="Consolas,monospace" font-size="18" font-weight="700">Decompiled/Nights/decoded_005582b0.c</text>',
        f'<text x="64" y="477" fill="#ded5e9" font-family="Segoe UI,Arial,sans-serif" font-size="13">1 reconstructed game routine · {manual_bytes:,} bytes · {manual_lines:,} newline-terminated lines</text>',
        '<text x="64" y="499" fill="#70dfbd" font-family="Segoe UI,Arial,sans-serif" font-size="12">27,391 finite cases compared against the isolated native routine; this does not establish whole-game 1:1 equivalence.</text>',
        '<text x="44" y="554" fill="#ffcf72" font-family="Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">WHOLE-GAME 1:1 COMPLETION: NOT MEASURED</text>',
        '<text x="44" y="579" fill="#c5bad8" font-family="Segoe UI,Arial,sans-serif" font-size="12">The repository has no complete function or behavior inventory that can serve as a defensible progress denominator.</text>',
        '</svg>',
    ]
    return "\n".join(lines)


def render_report(editions: list[dict[str, int | str]], categories: dict[str, int]) -> str:
    row = editions[0]
    game_bytes, game_lines = file_metrics("game.c")
    manual_bytes, manual_lines = file_metrics("decoded_005582b0.c")
    lines = [
        "# Peggle Nights reverse-engineering status",
        "",
        "**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.",
        "",
        "The repository does not support a whole-game 1:1 completion percentage. Its Ghidra function inventory is not a denominator for manually reconstructed behavior, and generated pseudocode is not evidence of equivalence.",
        "",
        "## Decompiled source files and amount",
        "",
        "| Nights source file | Kind | Amount recorded |",
        "| --- | --- | --- |",
        f"| `Decompiled/Nights/game.c` | Ghidra-generated pseudocode | {game_bytes:,} bytes; {game_lines:,} newline-terminated lines; {row['ghidra']:,} function outputs from {row['total']:,} Ghidra-detected entries. |",
        f"| `Decompiled/Nights/decoded_005582b0.c` | Separate reconstruction | {manual_bytes:,} bytes; {manual_lines:,} newline-terminated lines; 1 game routine. Its output, cursor advance, and return value were compared against the isolated native routine for 27,391 finite cases. |",
        "",
        "The bar in the chart divides the generated `game.c` entries by whether `review.tsv` has a Ghidra warning flag. It is an export-review breakdown, not a correctness or completion scale. Ghidra function discovery can miss code or classify data as code. A successful export only means Ghidra returned text; it does not establish behavioral equivalence.",
        "",
        "### Ghidra warning categories",
        "",
        "| Category | Function entries |",
        "| --- | ---: |",
    ]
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
