# Native indirect-flow review index

Active edition: Nights. Evidence: existing Ghidra 12.2 export and warning manifests.
No game image was executed, and no indirect target is asserted to be recovered.

- Embedded image SHA-256: `63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c`
- Export SHA-256: `299127a39d012652922d011dcaea93a18a0a2b33947f4801c7fa558e23b4260f`
- Functions with indirect-flow evidence: 78
- Explicit warning-site occurrences: 83 (83 distinct addresses)
- Functions with multiple explicit warning sites: 6
- Functions where an indirect jump was treated as a call: 77
- Functions with recovered-table-eliminated warning: 1
- Explicit warning sites also listed as detected function entries: 15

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
