"""Audit address-labelled references in an existing Ghidra text export.

This is lexical evidence, not a recovered call graph or native implementation.
Only counts and missing-manifest addresses are reported; no bodies are copied.
"""
from __future__ import annotations

import argparse
from collections import Counter
import csv
import hashlib
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
EDITION = ROOT / "Nights"
REPORT = ROOT.parent / "docs" / "native-reference-audit.md"

ENTRY = re.compile(r"^/\* ENTRY ([0-9a-fA-F]{8}) \*/$", re.MULTILINE)
ADDRESS = re.compile(r"[0-9a-fA-F]{8}")
# Skip complete comments and quoted literals before inspecting identifiers.
TOKEN = re.compile(
    r"//[^\n]*|/\*[\s\S]*?\*/"
    r'|"(?:\\[\s\S]|[^"\\])*"'
    r"|'(?:\\[\s\S]|[^'\\])*'"
    r"|\b(?P<thunk>thunk_)?FUN_(?P<address>[0-9a-fA-F]{8})\b(?P<call>\s*\()?"
)


def refs(body, owner):
    for match in TOKEN.finditer(body):
        address = match["address"]
        if address is None:
            continue
        address = address.lower()
        if address == owner:
            # Suppresses the enclosing function's declaration. Self-references
            # are also excluded intentionally; this is not recursion analysis.
            continue
        yield address, bool(match["call"]), bool(match["thunk"])


def audit(text, entries, warned):
    headers = list(ENTRY.finditer(text))
    addresses = [h[1].lower() for h in headers]
    if len(addresses) != len(set(addresses)) or set(addresses) != entries:
        raise ValueError("Export headers differ from successful function manifest entries")
    mentions = Counter()
    targets = set()
    call_targets = set()
    sources = set()
    call_sources = set()
    missing = Counter()
    missing_sources = set()
    for i, match in enumerate(headers):
        owner = match[1].lower()
        stop = headers[i + 1].start() if i + 1 < len(headers) else len(text)
        for target, call_like, thunk in refs(text[match.end():stop], owner):
            kind = "call-like" if call_like else "other"
            mentions[kind] += 1
            if thunk:
                mentions["thunk-labelled"] += 1
            sources.add(owner)
            targets.add(target)
            if call_like:
                call_sources.add(owner)
                call_targets.add(target)
            if target not in entries:
                missing[target] += 1
                missing_sources.add(owner)
    return {
        "mentions": mentions,
        "targets": targets,
        "call_targets": call_targets,
        "sources": sources,
        "call_sources": call_sources,
        "missing": missing,
        "missing_sources": missing_sources,
        "warned_sources": len(sources & warned),
        "warned_total": len(warned),
    }


def read_manifest(path, column, predicate=lambda row: True):
    with path.open(encoding="utf-8", newline="") as f:
        records = list(csv.DictReader(f, delimiter="\t"))
    keys = [row[column].lower() for row in records if predicate(row)]
    if any(not ADDRESS.fullmatch(key) for key in keys) or len(set(keys)) != len(keys):
        raise ValueError(f"Invalid or duplicate addresses in {path.name}")
    return set(keys)


def render(folder):
    source = (folder / "game.c").read_bytes()
    digest = hashlib.sha256(source).hexdigest()
    checksums = (folder / "checksums.txt").read_text(encoding="utf-8")
    expected = re.search(r"game\.c SHA256 ([0-9a-f]{64})", checksums)
    image = re.search(r"Embedded image SHA256 ([0-9a-f]{64})", checksums)
    if not expected or not image or digest != expected[1]:
        raise ValueError("Export checksum mismatch or missing provenance")
    entries = read_manifest(folder / "functions.tsv", "address", lambda r: r["status"] == "ok")
    warnings = read_manifest(folder / "review.tsv", "Address", lambda r: r["File"] == "game.c")
    if not warnings <= entries:
        raise ValueError("Warning addresses are missing from the successful manifest")
    result = audit(source.decode("utf-8").replace("\r\n", "\n"), entries, warnings)
    mentions = result["mentions"]
    missing = result["missing"]
    lines = [
        "# Nights address-labelled reference audit", "",
        "Read-only lexical scan of the existing Ghidra 12.2 C-like export.",
        "No game image is executed or source implementation reconstructed.", "",
        f"- Embedded image SHA-256: `{image[1]}`",
        f"- Export SHA-256: `{digest}`",
        f"- Successful function entries checked: {len(entries):,}", "",
        "## Results", "",
        "| Measure | Count |", "| --- | ---: |",
        f"| Distinct referenced addresses (excluding enclosing entry) | {len(result['targets']):,} |",
        f"| Distinct call-like referenced addresses | {len(result['call_targets']):,} |",
        f"| Call-like reference occurrences | {mentions['call-like']:,} |",
        f"| Other reference occurrences | {mentions['other']:,} |",
        f"| Thunk-labelled occurrences (subset of both categories) | {mentions['thunk-labelled']:,} |",
        f"| Export entries with at least one non-self reference | {len(result['sources']):,} |",
        f"| Export entries with at least one call-like reference | {len(result['call_sources']):,} |",
        f"| Warning-flagged entries with at least one non-self reference | {result['warned_sources']:,} of {result['warned_total']:,} |",
        f"| Referenced addresses absent from successful manifest | {len(missing):,} |",
        f"| Entries mentioning an absent address | {len(result['missing_sources']):,} |", "",
    ]
    if missing:
        lines += ["### Missing-manifest addresses", "", "| Address | Occurrences |", "| --- | ---: |"]
        lines.extend(f"| `{address}` | {count:,} |" for address, count in sorted(missing.items()))
        lines.append("")
    else:
        lines += ["No matching address-labelled reference lacked a successful function",
                  "manifest entry in this scan.", ""]
    lines += [
        "## Scope and interpretation", "",
        "The scanner matches the literal identifier forms FUN_ followed by eight",
        "hexadecimal digits, and thunk_FUN_ with the same suffix. It ignores",
        "complete comments and quoted literals and excludes references to the",
        "enclosing entry (including recursive references). A call-like occurrence",
        "is simply a matched identifier followed by optional whitespace and a",
        "left parenthesis. This does not establish a native call instruction.",
        "Other names, computed calls, indirect control flow, unresolved jump tables",
        "and missing functions with no matching textual reference are outside this",
        "scan. A matching manifest entry is not proof of semantic correctness or",
        "whole-image coverage. No function bodies or graph edges are redistributed.", "",
        "Regenerate with `python Decompiled/native_reference_audit.py`, or validate",
        "without changes using `python Decompiled/native_reference_audit.py --check`.",
        "",
    ]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = render(EDITION)
    if args.check:
        if not REPORT.exists() or REPORT.read_text(encoding="utf-8") != content:
            raise SystemExit("Reference audit report is missing or stale.")
        print("Native reference audit validated.")
    else:
        REPORT.write_text(content, encoding="utf-8", newline="\n")
        print("Native reference audit report generated.")


if __name__ == "__main__":
    main()
