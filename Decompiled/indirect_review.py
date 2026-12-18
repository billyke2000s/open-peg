"""Read-only audit of native indirect-flow review evidence for the active edition.

No binaries are executed; the script indexes existing warning metadata, not
function implementations. An indexed warning is not a resolved jump target.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import os
from pathlib import Path
import re
from collections import Counter

ROOT = Path(__file__).resolve().parent
EDITION = ROOT / "Nights"
OUTPUT = EDITION / "indirect-review.tsv"
DEFAULT_EXE = Path(os.environ.get("PEGGLE_INSTALL_ROOT", r"C:\Program Files (x86)\Steam\steamapps\common")) / "Peggle Nights" / "PeggleNights.exe"
REPORT = ROOT.parent / "docs" / "native-indirect-review.md"
SITE = re.compile(r"Could not recover jumptable at 0x([0-9a-fA-F]{8})\.")
ENTRY = re.compile(r"/\* ENTRY ([0-9a-fA-F]{8}) \*/")
ADDRESS = re.compile(r"[0-9a-fA-F]{8}")


def rows(path):
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def unique(records, field):
    result = {}
    for record in records:
        key = record[field].lower()
        if key in result or not ADDRESS.fullmatch(key):
            raise ValueError(f"Duplicate or invalid address: {key}")
        result[key] = record
    return result


def collect(folder):
    functions = unique(rows(folder / "functions.tsv"), "address")
    index = unique(rows(folder / "source-index.tsv"), "Address")
    review = unique(rows(folder / "review.tsv"), "Address")
    triage = unique(rows(folder / "triage.tsv"), "Address")
    if set(functions) != set(index):
        raise ValueError("Function and source-index address sets differ")
    if set(review) != set(triage):
        raise ValueError("Review and triage address sets differ")

    checksums = (folder / "checksums.txt").read_text(encoding="utf-8")
    expected = re.search(r"game\.c SHA256 ([0-9a-f]{64})", checksums)
    image = re.search(r"Embedded image SHA256 ([0-9a-f]{64})", checksums)
    source = (folder / "game.c").read_bytes()
    if not expected or not image or hashlib.sha256(source).hexdigest() != expected[1]:
        raise ValueError("Source checksum mismatch or missing provenance")

    # Validate the index against real headers, even if the line number is stale.
    lines = source.decode("utf-8").splitlines()
    headers = {}
    for no, line in enumerate(lines, 1):
        if match := ENTRY.fullmatch(line.strip()):
            address = match[1].lower()
            if address in headers:
                raise ValueError(f"Duplicate export header {address}")
            headers[address] = no
    ok = {address for address, f in functions.items() if f["status"] == "ok"}
    if set(headers) != ok:
        raise ValueError("Export headers and function manifest differ")
    if not set(review) <= ok:
        raise ValueError("Review address has no successful export")
    for address in ok:
        if int(index[address]["game.c line"]) != headers[address]:
            raise ValueError(f"Stale source index at {address}")

    records = []
    for address, row in sorted(triage.items()):
        reason = row["Reason"].strip()
        if review[address]["Review reason"].strip() != reason:
            raise ValueError(f"Review/triage evidence differs at {address}")
        sites = sorted(set(site.lower() for site in SITE.findall(reason)))
        indirect = "Treating indirect jump as call" in reason
        eliminated = "Recovered jumptable eliminated as dead code" in reason
        if not (sites or indirect or eliminated or row["Review category"] == "indirect control flow"):
            continue
        for site in sites or [""]:
            records.append({
                "Function entry": address,
                "Export line": headers[address],
                "Warning site": site,
                "Site also detected as function entry": ("yes" if site in ok else "no") if site else "not specified",
                "Indirect jump treated as call": "yes" if indirect else "no",
                "Recovered table eliminated": "yes" if eliminated else "no",
                "Primary category": row["Review category"],
                "Review status": "unresolved",
            })
    return image[1], expected[1], records


def render(folder):
    image, source_hash, records = collect(folder)
    if not records:
        raise ValueError("No indirect-flow warning evidence found")
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=list(records[0]), delimiter="\t", lineterminator="\n")
    writer.writeheader()
    writer.writerows(records)
    entries = {r["Function entry"] for r in records}
    site_count = sum(bool(r["Warning site"]) for r in records)
    unique_sites = {r["Warning site"] for r in records if r["Warning site"]}
    calls = {r["Function entry"] for r in records if r["Indirect jump treated as call"] == "yes"}
    dead = {r["Function entry"] for r in records if r["Recovered table eliminated"] == "yes"}
    multiple = Counter(r["Function entry"] for r in records if r["Warning site"])
    shared = sum(r["Site also detected as function entry"] == "yes" for r in records)
    summary = f"""# Native indirect-flow review index

Active edition: Nights. Evidence: existing Ghidra 12.2 export and warning manifests.
No game image was executed, and no indirect target is asserted to be recovered.

- Embedded image SHA-256: `{image}`
- Export SHA-256: `{source_hash}`
- Functions with indirect-flow evidence: {len(entries)}
- Explicit warning-site occurrences: {site_count} ({len(unique_sites)} distinct addresses)
- Functions with multiple explicit warning sites: {sum(n > 1 for n in multiple.values())}
- Functions where an indirect jump was treated as a call: {len(calls)}
- Functions with recovered-table-eliminated warning: {len(dead)}
- Explicit warning sites also listed as detected function entries: {shared}

The [review index](../Decompiled/Nights/indirect-review.tsv) joins each warning
site to the existing function entry and exact export header line. Blank warning
sites mean the warning did not specify an address; they are not missing bytes.
A warning site matching a detected entry does not establish the jump target.
All records remain unresolved. The index does not modify the original function
bodies or warning manifests and is not a measure of whole-game coverage.

Regenerate with `python Decompiled/indirect_review.py`; validate without writing
with `python Decompiled/indirect_review.py --check`. The original export checksum,
header addresses, line index, and review/triage correspondence are validated
before generating the files.

For an additional read-only check against the actual PE, use
`python Decompiled/indirect_review.py --check --verify-image` (requires pefile
and the exact local installation). This verifies the recorded image hash and
checks that each explicit warning site is file-backed executable code. It
does not execute or disassemble the game, resolve destinations, or prove
that a warning site is an instruction boundary.
"""
    return stream.getvalue(), summary


def verify_image(executable):
    """Check warning-address section membership against the exact analyzed PE."""
    import pefile

    expected, _, records = collect(EDITION)
    data = executable.read_bytes()
    image = None
    for match in re.finditer(b"MZ", data):
        start = match.start()
        if start + 64 > len(data):
            continue
        offset = int.from_bytes(data[start + 60:start + 64], "little")
        if data[start + offset:start + offset + 4] != b"PE\0\0":
            continue
        candidate = data[start:]
        if hashlib.sha256(candidate).hexdigest() == expected:
            image = candidate
            break
    if image is None:
        raise ValueError("No PE image matches the recorded SHA-256")
    pe = pefile.PE(data=image, fast_load=True)
    if pe.FILE_HEADER.Machine != 0x14C:
        raise ValueError("Expected the recorded x86 PE image")
    count = Counter()
    sites = {int(row["Warning site"], 16) for row in records if row["Warning site"]}
    for site in sorted(sites):
        rva = site - pe.OPTIONAL_HEADER.ImageBase
        section = pe.get_section_by_rva(rva)
        if section is None:
            raise ValueError(f"Unmapped warning site: {site:08x}")
        delta = rva - section.VirtualAddress
        offset = section.PointerToRawData + delta
        if not (0 <= delta < min(section.Misc_VirtualSize, section.SizeOfRawData)
                and 0 <= offset < len(image)
                and section.Characteristics & 0x20000000):
            raise ValueError(f"Warning site is not file-backed executable code: {site:08x}")
        count[section.Name.rstrip(b"\0").decode("ascii")] += 1
    return expected, pe.OPTIONAL_HEADER.ImageBase, count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate existing outputs without writing")
    parser.add_argument("--verify-image", nargs="?", type=Path, const=DEFAULT_EXE,
                        help="verify exact installed PE and section membership (requires pefile)")
    args = parser.parse_args()
    expected = dict(zip((OUTPUT, REPORT), render(EDITION)))
    if args.check:
        for path, content in expected.items():
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                raise SystemExit(f"Missing or stale output: {path.name}")
        print("Indirect-flow evidence index validated.")
    else:
        for path, content in expected.items():
            path.write_text(content, encoding="utf-8", newline="\n")
        print("Indirect-flow evidence index generated.")
    if args.verify_image is not None:
        sha, base, counts = verify_image(args.verify_image)
        print(f"Exact PE SHA-256: {sha}; x86 image base: {base:08x}")
        for section, n in sorted(counts.items()):
            print(f"{section}: {n} distinct warning sites in file-backed executable bytes")
        print("Section membership only; indirect destinations have not been recovered.")


if __name__ == "__main__":
    main()
