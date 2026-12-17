# Peggle Nights reverse-engineering status

**Active native reverse-engineering target: Peggle Nights.** The hands-on work recorded here includes the `005582b0` text-reader reconstruction and its finite 27,391-case comparison. Deluxe and Extreme are separate games; their generated exports elsewhere in this repository are historical/reference material and are excluded from this active-work report.

There is no defensible overall completion percentage yet. The repository has no finite, reviewed inventory of Nights game behaviors or functions understood against the native executable. Ghidra output counts measure generated text, not how much of the game has been recovered.

## What the chart counts

The upper chart groups Ghidra-detected function entries by the current export artifacts. Ghidra's function inventory can miss code or classify data as code. A warning-free row only means `functions.tsv` has output and `review.tsv` has no warning row for that address; it does not mean a person understood or verified the function. The lower chart groups warning-flagged entries by the single primary category in `triage.tsv`.

| Active target | Detected entries | Ghidra output | Ghidra output with warning flags | Ghidra output without warning flags | Alternate-only | No output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nights | 12,421 | 12,421 | 2,748 | 9,673 | 0 | 0 |

### Primary warning categories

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
| Manual reconstruction | Nights `005582b0` has a text-reader reconstruction with a finite 27,391-case comparison record. | One bounded investigation; it does not establish general equivalence. |
| Native behavior comparison | No complete runtime-comparison inventory is tracked here. | Not measured. |
| Browser-game parity | Known approximations and missing systems are listed in [browser-port.md](browser-port.md). | Incomplete. |

## What remains unmeasured

- How many Nights functions have been manually understood and named correctly.
- How many Nights game systems have been reconstructed from the original binary.
- How much Nights behavior has been compared against the running Windows game.
- Source-level or behavioral 1:1 equivalence. The pseudocode is generated analysis output, not recovered original C++.

The browser game is a separate, incomplete implementation. Its current features and known gaps are described in [browser-port.md](browser-port.md).

Regenerate this report and chart from `functions.tsv`, `review.tsv`, and `triage.tsv` with `python Decompiled/progress.py`.
