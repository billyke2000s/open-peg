# Native reverse-engineering status

There is no defensible overall completion percentage yet. The repository has no finite, reviewed inventory of game behaviors or functions understood against the native executables. Ghidra output counts measure generated text, not how much of the game has been recovered.

## What the chart counts

The upper chart groups Ghidra-detected function entries by the current export artifacts. Ghidra's function inventory can miss code or classify data as code. A warning-free row only means `functions.tsv` has output and `review.tsv` has no warning row for that address; it does not mean a person understood or verified the function. The lower chart groups warning-flagged entries by the single primary category in `triage.tsv`.

| Edition | Detected entries | Ghidra output | Ghidra output with warning flags | Ghidra output without warning flags | Alternate-only | No output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Deluxe | 10,957 | 10,956 | 2,335 | 8,621 | 1 | 0 |
| Nights | 12,421 | 12,421 | 2,748 | 9,673 | 0 | 0 |
| Extreme | 10,971 | 10,970 | 2,336 | 8,634 | 1 | 0 |

### Primary warning categories

| Category | Function entries |
| --- | ---: |
| nonreturning call | 4,611 |
| overlapping data | 1,321 |
| compiler helper | 681 |
| removed blocks | 577 |
| indirect control flow | 196 |
| other | 32 |
| instruction decoding | 1 |

Warning categories are static-analysis observations, not confirmed errors. They have not been presented as completed manual review.

## Concrete work still open

| Work area | Evidence in this repository | Current state |
| --- | --- | --- |
| Manual warning review | 7,419 function entries carry Ghidra warning flags and are assigned one primary triage reason. | Open; triage is not a human review record. |
| Ghidra failures | Deluxe `004ab780` and Extreme `004aae20` have separate angr output and assembly. | Alternate text exists; semantic reconstruction remains incomplete. |
| Function names | The Deluxe Thunderball map has 3,455 address-sharing candidates, including stubs, helpers, and library entries. | Candidate labels; not verified names. |
| Manual reconstruction | Nights `005582b0` has a text-reader reconstruction with a finite 27,391-case comparison record. | One bounded investigation; it does not establish general equivalence. |
| Native behavior comparison | No complete runtime-comparison inventory is tracked here. | Not measured. |
| Browser-game parity | Known approximations and missing systems are listed in [browser-port.md](browser-port.md). | Incomplete. |

## What remains unmeasured

- How many functions have been manually understood and named correctly.
- How many game systems have been reconstructed from the original binaries.
- How much behavior has been compared against the running Windows games.
- Source-level or behavioral 1:1 equivalence. The pseudocode is generated analysis output, not recovered original C++.

The browser game is a separate, incomplete implementation. Its current features and known gaps are described in [browser-port.md](browser-port.md).

Regenerate this report and chart from `functions.tsv`, `review.tsv`, and `triage.tsv` with `python Decompiled/progress.py`.
