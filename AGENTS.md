# Agent instructions

## Project identity

Open Peg has two separate deliverables:

1. A JavaScript browser implementation that uses data extracted locally from installed game files.
2. Static pseudocode and indexes generated from the embedded Windows game executables.

Keep these workstreams distinct. The browser port is not the native game. Decompiled output is not the original C++ source.

## Evidence and accuracy

- State only what the files, binaries, or reproducible analysis support. Label hypotheses as hypotheses and say when a fact cannot be verified.
- Preserve executable identity, edition, version, virtual address, tool, command, and output status for native findings.
- Do not claim 1:1 source recovery, full behavioral parity, byte coverage, or overall completion from function counts. The status chart maps installed-file sizes and Ghidra output/review counts, plus bounded manual work; none of these measures whole-game completeness.
- Active native reverse-engineering scope is Peggle Nights. Keep Deluxe and Extreme out of active progress counts; they are separate games with reference exports in the repository. Record bounded manual Nights work explicitly without implying whole-game completion.
- Ghidra warnings are review flags, not confirmed defects. Alternate pseudocode must remain identified as alternate output.
- A name from the Thunderball map is only a candidate unless the exact binary evidence confirms it.
- Do not silently replace, normalize, or remove existing user-provided source or inputs.

## Repository hygiene

- Never add installed-game executables, DLLs, PAK files, extracted artwork, music, sound effects, generated edition payloads, Ghidra projects, toolchains, caches, browser profiles, or local save files.
- Use `setup.py` to regenerate local edition data from a user's own installations. Keep those generated directories ignored.
- Do not commit secrets, personal paths in newly created files, or analysis logs that expose unrelated machine details.
- Keep the three editions separate in code and documentation. Do not assume fixed offsets transfer to another executable build.

## Decompilation workflow

- Read `Decompiled/README.md` and `Decompiled/AGENTS.md` before changing native-analysis output.
- Use `functions.tsv` to identify export status, `source-index.tsv` to locate addresses, and `review.tsv`/`triage.tsv` to track warnings.
- Do not modify a generated function body to make it appear more certain. Put manual reconstructions in a separate file with address and provenance notes.
- After function manifests or installed-file inventory changes, regenerate the status report, install manifest, and treemap with `python Decompiled/progress.py`. The script reads the user's Peggle Nights install under `PEGGLE_INSTALL_ROOT` (default Steam common folder).

## Browser workflow

- Read `docs/browser-port.md` before changing scoring, physics, powers, challenge rules, or data extraction.
- Keep extracted file parsers version-specific and fail visibly when expected data is missing or malformed.
- Do not describe browser-only checks as native comparisons.
- Avoid broad rewrites when a targeted change will work. Preserve existing behavior unless the task explicitly changes it.

## Communication

- Report concrete changes, affected files, evidence, and remaining limitations.
- Distinguish checks that were run from checks that are merely documented.
- Do not claim a task is complete when there are known failures or unresolved coverage gaps.
