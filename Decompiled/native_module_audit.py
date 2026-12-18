"""Audit Nights native PE layout, imports and export address provenance.

This is static metadata analysis only. It neither runs nor reconstructs modules.
"""
from __future__ import annotations

import argparse
from collections import Counter
import csv
import hashlib
import os
from pathlib import Path
import re

import pefile

ROOT = Path(__file__).resolve().parent
NIGHTS = ROOT / "Nights"
REPORT = ROOT.parent / "docs" / "native-module-audit.md"
DEFAULT_INSTALL = Path(os.environ.get("PEGGLE_INSTALL_ROOT", r"C:\Program Files (x86)\Steam\steamapps\common")) / "Peggle Nights"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def exact_image(path, expected):
    data = path.read_bytes()
    for match in re.finditer(b"MZ", data):
        start = match.start()
        if start + 64 > len(data):
            continue
        pe_offset = int.from_bytes(data[start + 60:start + 64], "little")
        if data[start + pe_offset:start + pe_offset + 4] != b"PE\0\0":
            continue
        candidate = data[start:]
        if sha(candidate) == expected:
            return candidate
    raise ValueError("No embedded PE matching the recorded Nights image hash")


def mapping(pe, rva, size):
    """Classify an address, not a function extent or decoded instruction."""
    if not 0 <= rva < pe.OPTIONAL_HEADER.SizeOfImage:
        return "unmapped"
    section = pe.get_section_by_rva(rva)
    if section is None:
        return "unmapped"
    delta = rva - section.VirtualAddress
    if not 0 <= delta < section.Misc_VirtualSize:
        return "outside declared virtual section extent"
    if not section.Characteristics & 0x20000000:
        return "non-executable section"
    if delta >= section.SizeOfRawData:
        return "virtual-only executable section"
    if not 0 <= section.PointerToRawData + delta < size:
        return "raw offset outside file"
    return "file-backed executable section"


def inspect(label, data):
    pe = pefile.PE(data=data)
    if pe.FILE_HEADER.Machine != 0x14C:
        raise ValueError(f"{label}: expected x86 PE")
    imports = getattr(pe, "DIRECTORY_ENTRY_IMPORT", [])
    delay = getattr(pe, "DIRECTORY_ENTRY_DELAY_IMPORT", [])
    exports = getattr(getattr(pe, "DIRECTORY_ENTRY_EXPORT", None), "symbols", [])
    classified = Counter(
        "forwarder" if e.forwarder else
        "zero address" if not e.address else mapping(pe, e.address, len(data))
        for e in exports
    )
    return {
        "label": label, "pe": pe, "data": data, "hash": sha(data),
        "imports": len(imports), "import_symbols": sum(len(d.imports) for d in imports),
        "delay_modules": len(delay), "delay_symbols": sum(len(d.imports) for d in delay),
        "export_entries": len(exports), "named": sum(e.name is not None for e in exports),
        "export_mappings": classified,
    }


def functions(image):
    manifest = NIGHTS / "functions.tsv"
    with manifest.open(encoding="utf-8", newline="") as f:
        records = list(csv.DictReader(f, delimiter="\t"))
    addresses = [r["address"].lower() for r in records]
    if any(not re.fullmatch(r"[0-9a-f]{8}", a) for a in addresses):
        raise ValueError("Malformed function entry address")
    if len(set(addresses)) != len(addresses):
        raise ValueError("Duplicate function entry address")
    counts = Counter()
    by_section = Counter()
    pe = image["pe"]
    for address in addresses:
        rva = int(address, 16) - pe.OPTIONAL_HEADER.ImageBase
        counts[mapping(pe, rva, len(image["data"]))] += 1
        section = pe.get_section_by_rva(rva)
        if section is not None:
            by_section[section.Name.rstrip(b"\0").decode("ascii", "replace") or "(unnamed)"] += 1
    return records, counts, by_section, sha(manifest.read_bytes())


def report(install):
    checksum_text = (NIGHTS / "checksums.txt").read_text(encoding="utf-8")
    match = re.search(r"Embedded image SHA256 ([0-9a-f]{64})", checksum_text)
    if not match:
        raise ValueError("Missing recorded Nights image SHA-256")
    embedded = inspect("Nights embedded image", exact_image(install / "PeggleNights.exe", match[1]))
    modules = [embedded] + [inspect(name, (install / name).read_bytes())
                            for name in ("bass.dll", "j2k-codec.dll")]
    rows, counts, sections, manifest_hash = functions(embedded)
    lines = [
        "# Nights native module audit", "",
        "Read-only PE metadata inspection with pefile. Active edition: Nights; the",
        "outer launcher and other editions are excluded. No binary was executed.",
        "This checks the exact image identity, entry-address mappings and static",
        "import/export table metadata. It does not recover native implementations.", "",
        "## Recorded module identities", "",
        "| Module | PE SHA-256 | Sections | Image base |",
        "| --- | --- | ---: | --- |",
    ]
    for m in modules:
        pe = m["pe"]
        lines.append(f"| {m['label']} | `{m['hash']}` | {len(pe.sections)} | `{pe.OPTIONAL_HEADER.ImageBase:08x}` |")
    lines += [
        "", "All three inspected images report x86 (PE machine 0x014c).", "",
        "## Detected Nights function addresses", "",
        f"- Manifest SHA-256: `{manifest_hash}`.",
        f"- {len(rows):,} distinct entry addresses in the function manifest.",
    ]
    for kind, n in sorted(counts.items()):
        lines.append(f"- {n:,} entries: {kind}.")
    for name, n in sorted(sections.items()):
        lines.append(f"- {n:,} entries mapped to section `{name}`.")
    lines += [
        "", "These are entry-address checks, not function-body coverage or instruction-boundary validation.",
        "", "## Static import and export tables", "",
        "| Module | Import modules | Imported entries | Delay modules | Delay entries | Export entries | Named exports |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for m in modules:
        lines.append(f"| {m['label']} | {m['imports']} | {m['import_symbols']} | {m['delay_modules']} | {m['delay_symbols']} | {m['export_entries']} | {m['named']} |")
    lines += [
        "", "The counts exclude dynamically resolved dependencies. Export entries are not necessarily functions.",
        "", "## DLL export address mapping", "",
        "| DLL | Mapping class | Export entries |",
        "| --- | --- | ---: |",
    ]
    for m in modules[1:]:
        for kind, n in sorted(m["export_mappings"].items()):
            lines.append(f"| {m['label']} | {kind} | {n} |")
    lines += [
        "", "A virtual-only address is within the executable virtual section extent,",
        "but has no corresponding raw byte at that address on disk. This neither",
        "explains how that range is populated at runtime nor proves a particular",
        "packing or protection method. Both DLLs remain without native decompiler",
        "exports in this project. No DLL implementation or binary is included here.",
        "", "## Repeat this check", "",
        "Run `python Decompiled/native_module_audit.py --check` with the local install",
        "and pefile available, or omit `--check` to regenerate the report.",
        "Use `--install PATH` for a non-default Nights installation directory.",
        "The script reads the existing function manifest and exact installed PE metadata.",
        "It does not modify installed files, function manifests, pseudocode or the status chart.",
        "",
    ]
    return "\n".join(lines)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--install", type=Path, default=DEFAULT_INSTALL)
    p.add_argument("--check", action="store_true")
    a = p.parse_args()
    result = report(a.install)
    if a.check:
        if not REPORT.exists() or REPORT.read_text(encoding="utf-8") != result:
            raise SystemExit("Native module audit report is missing or stale.")
        print("Native module audit validated.")
    else:
        REPORT.write_text(result, encoding="utf-8", newline="\n")
        print("Native module audit generated.")


if __name__ == "__main__":
    main()
