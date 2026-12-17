# Peggle Nights reverse-engineering status

**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.

The repository does not support a whole-game 1:1 completion percentage. Its Ghidra function inventory is not a denominator for manually reconstructed behavior, and generated pseudocode is not evidence of equivalence.

## Nights folder files and sizes

| File | Contents | Size |
| --- | --- | ---: |
| `Decompiled/Nights/viewer.js` | source viewer bundle | 13,758,961 bytes |
| `Decompiled/Nights/game.c` | Ghidra pseudocode; 12,421 outputs from 12,421 detected functions; 2,748 warning flags | 13,232,119 bytes |
| `Decompiled/Nights/source-index.tsv` | indexes and review data | 466,783 bytes |
| `Decompiled/Nights/functions.tsv` | indexes and review data | 351,975 bytes |
| `Decompiled/Nights/triage.tsv` | indexes and review data | 266,773 bytes |
| `Decompiled/Nights/review.tsv` | indexes and review data | 238,060 bytes |
| `Decompiled/Nights/decoded_005582b0.c` | Separate 005582b0 routine reconstruction; 27,391 finite comparisons | 1,300 bytes |
| `Decompiled/Nights/checksums.txt` | metadata | 168 bytes |
| `Decompiled/Nights/summary.txt` | metadata | 49 bytes |

The treemap rectangle areas represent bytes on disk, as in a disk usage treemap. They do not represent the amount of game behavior reconstructed. Ghidra function discovery can miss code or classify data as code; successful export does not establish behavioral equivalence.

### Ghidra warning categories

| Category | Function entries |
| --- | ---: |
| nonreturning call | 1,696 |
| overlapping data | 474 |
| removed blocks | 262 |
| compiler helper | 227 |
| indirect control flow | 78 |
| other | 10 |
| instruction decoding | 1 |

Warning categories are static-analysis observations, not confirmed errors. They have not been presented as completed manual review.

## Concrete work still open

| Work area | Evidence in this repository | Current state |
| --- | --- | --- |
| Manual warning review | Nights function entries carry Ghidra warning flags and are assigned one primary triage reason. | Open; triage is not a human review record. |
| Manual reconstruction | Nights `005582b0` has a standalone text-reader reconstruction. | One routine; no whole-function or whole-game equivalence claim. |
| Differential comparison | 27,391 cases compare return value, cursor advance, and output against the isolated native routine. | Finite tested cases only; other inputs are unmeasured. |
| Native behavior comparison | No complete runtime-comparison inventory is tracked here. | Not measured. |
| Browser-game parity | Known approximations and missing systems are listed in [browser-port.md](browser-port.md). | Incomplete. |

## What remains unmeasured

- How many Nights functions have been manually understood and named correctly.
- How many Nights game systems have been reconstructed from the original binary.
- How much Nights behavior has been compared against the running Windows game.
- Source-level or behavioral 1:1 equivalence. The pseudocode is generated analysis output, not recovered original C++.

The browser game is a separate, incomplete implementation. Its current features and known gaps are described in [browser-port.md](browser-port.md).

Regenerate this report and chart from `functions.tsv`, `review.tsv`, and `triage.tsv` with `python Decompiled/progress.py`.
