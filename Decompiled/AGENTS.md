# Native analysis instructions

- This directory is an execution-free static analysis export. Do not execute the embedded game image as part of decompilation.
- `game.c` is Ghidra C-like pseudocode. It is not original source code and may contain incorrect types, names, and control flow.
- Keep each edition's executable image, function addresses, indexes, and fallback output paired. Never move code between editions based only on a similar name.
- Preserve decompiler warnings. Treat warning counts as review work, not as confirmed bugs.
- Keep alternate decompiler output in `alternate.c` and disassembly in `fallback.asm`; identify the tool in comments and notes.
- Cross-project source-map names are candidates, especially when the mapped implementation is a stub.
- Do not commit `projects/`, embedded binaries, analysis caches, or the generated ZIP. Regenerate local Ghidra databases from the instructions in `README.md` if needed.
- Run `python progress.py` after changing function manifests. The script derives chart values from `functions.tsv` and `review.tsv`.
