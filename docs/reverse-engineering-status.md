# Peggle Nights reverse-engineering status

**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.

The repository does not support a whole-game 1:1 completion percentage. Its Ghidra function inventory is not a denominator for manually reconstructed behavior, and generated pseudocode is not evidence of equivalence.

## Decompiled source files and amount

| Nights source file | Kind | Amount recorded |
| --- | --- | --- |
| `Decompiled/Nights/game.c` | Ghidra-generated pseudocode | 13,232,119 bytes; 497,817 newline-terminated lines; 12,421 function outputs from 12,421 Ghidra-detected entries. |
| `Decompiled/Nights/decoded_005582b0.c` | Separate reconstruction | 1,300 bytes; 32 newline-terminated lines; 1 game routine. Its output, cursor advance, and return value were compared against the isolated native routine for 27,391 finite cases. |

The bar in the chart divides the generated `game.c` entries by whether `review.tsv` has a Ghidra warning flag. It is an export-review breakdown, not a correctness or completion scale. Ghidra function discovery can miss code or classify data as code. A successful export only means Ghidra returned text; it does not establish behavioral equivalence.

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
