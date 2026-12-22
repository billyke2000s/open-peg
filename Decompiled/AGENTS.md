# Native analysis instructions

**Before changing any progress number, `progress.py` or `tools/nights/rebuilt.py`, read "STOP: progress number rules" in the root `AGENTS.md`.**

- This directory is an execution-free static analysis export. Do not execute the embedded game image as part of decompilation.
- `game.c` is Ghidra C-like pseudocode. It is not original source code and may contain incorrect types, names, and control flow.
- Keep each edition's executable image, function addresses, indexes, and fallback output paired. Never move code between editions based only on a similar name.
- Peggle Nights is the active manual reverse-engineering target. Deluxe and Extreme exports are separate-game reference material and must not appear as active progress.
- Preserve decompiler warnings. Treat warning counts as review work, not as confirmed bugs.
- Keep alternate decompiler output in `alternate.c` and disassembly in `fallback.asm`; identify the tool in comments and notes.
- Cross-project source-map names are candidates, especially when the mapped implementation is a stub.
- Do not commit `projects/`, embedded binaries, analysis caches, or the generated ZIP. Regenerate local Ghidra databases from the instructions in `README.md` if needed.
- Run `python progress.py` after changing function manifests or the local Peggle Nights install. It derives native-code status from `functions.tsv`, `review.tsv`, and `triage.tsv`, and file sizes from `PEGGLE_INSTALL_ROOT`; it must not label either measure as whole-game completion.
