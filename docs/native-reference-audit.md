# Nights address-labelled reference audit

Read-only lexical scan of the existing Ghidra 12.2 C-like export.
No game image is executed or source implementation reconstructed.

- Embedded image SHA-256: `63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c`
- Export SHA-256: `299127a39d012652922d011dcaea93a18a0a2b33947f4801c7fa558e23b4260f`
- Successful function entries checked: 12,421

## Results

| Measure | Count |
| --- | ---: |
| Distinct referenced addresses (excluding enclosing entry) | 5,433 |
| Distinct call-like referenced addresses | 5,265 |
| Call-like reference occurrences | 39,775 |
| Other reference occurrences | 330 |
| Thunk-labelled occurrences (subset of both categories) | 1,258 |
| Export entries with at least one non-self reference | 10,061 |
| Export entries with at least one call-like reference | 10,009 |
| Warning-flagged entries with at least one non-self reference | 2,135 of 2,748 |
| Referenced addresses absent from successful manifest | 0 |
| Entries mentioning an absent address | 0 |

No matching address-labelled reference lacked a successful function
manifest entry in this scan.

## Scope and interpretation

The scanner matches the literal identifier forms FUN_ followed by eight
hexadecimal digits, and thunk_FUN_ with the same suffix. It ignores
complete comments and quoted literals and excludes references to the
enclosing entry (including recursive references). A call-like occurrence
is simply a matched identifier followed by optional whitespace and a
left parenthesis. This does not establish a native call instruction.
Other names, computed calls, indirect control flow, unresolved jump tables
and missing functions with no matching textual reference are outside this
scan. A matching manifest entry is not proof of semantic correctness or
whole-image coverage. No function bodies or graph edges are redistributed.

Regenerate with `python Decompiled/native_reference_audit.py`, or validate
without changes using `python Decompiled/native_reference_audit.py --check`.
