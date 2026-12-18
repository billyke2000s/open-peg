# Nights native module audit

Read-only PE metadata inspection with pefile. Active edition: Nights; the
outer launcher and other editions are excluded. No binary was executed.
This checks the exact image identity, entry-address mappings and static
import/export table metadata. It does not recover native implementations.

## Recorded module identities

| Module | PE SHA-256 | Sections | Image base |
| --- | --- | ---: | --- |
| Nights embedded image | `63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c` | 4 | `00400000` |
| bass.dll | `3627adef7e04dd7aa9b8e116d0afc11dcee40d0e09d573210a4f86bdc81a80b6` | 4 | `10000000` |
| j2k-codec.dll | `6d57ca3b8196bc608df906f5a26a373529f33e37c9d56412addb72c5da645ab0` | 5 | `10000000` |

All three inspected images report x86 (PE machine 0x014c).

## Detected Nights function addresses

- Manifest SHA-256: `139cfa5975169a808b018c5523ddbcfe6cd0dc884d0bda6c4315ef34f30e9494`.
- 12,421 distinct entry addresses in the function manifest.
- 12,421 entries: file-backed executable section.
- 12,421 entries mapped to section `.text`.

These are entry-address checks, not function-body coverage or instruction-boundary validation.

## Static import and export tables

| Module | Import modules | Imported entries | Delay modules | Delay entries | Export entries | Named exports |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nights embedded image | 10 | 282 | 0 | 0 | 0 | 0 |
| bass.dll | 6 | 12 | 0 | 0 | 95 | 95 |
| j2k-codec.dll | 2 | 35 | 0 | 0 | 22 | 22 |

The counts exclude dynamically resolved dependencies. Export entries are not necessarily functions.

## DLL export address mapping

| DLL | Mapping class | Export entries |
| --- | --- | ---: |
| bass.dll | file-backed executable section | 19 |
| bass.dll | virtual-only executable section | 76 |
| j2k-codec.dll | file-backed executable section | 22 |

A virtual-only address is within the executable virtual section extent,
but has no corresponding raw byte at that address on disk. This neither
explains how that range is populated at runtime nor proves a particular
packing or protection method. Both DLLs remain without native decompiler
exports in this project. No DLL implementation or binary is included here.

## Repeat this check

Run `python Decompiled/native_module_audit.py --check` with the local install
and pefile available, or omit `--check` to regenerate the report.
Use `--install PATH` for a non-default Nights installation directory.
The script reads the existing function manifest and exact installed PE metadata.
It does not modify installed files, function manifests, pseudocode or the status chart.
