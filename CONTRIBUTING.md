# Contributing

Open Peg combines two different kinds of work: an independent browser implementation and static analysis of the installed Windows game executables. Keep their evidence and claims separate.

## Before opening a change

1. Read [`AGENTS.md`](AGENTS.md) and the relevant section of this guide.
2. Search the existing implementation and `Decompiled/` indexes before adding a duplicate feature or analysis.
3. Keep installed-game assets, executables, PAK files, Ghidra databases, and local build output out of commits.
4. For native-analysis changes, preserve the executable identity, address, tool, output status, and uncertainty. Put manual hypotheses in a separate annotated file.
5. Regenerate the native-analysis status chart and report after changing a function manifest: `python Decompiled/progress.py`.

## Browser implementation

- Keep edition-specific behavior explicit; do not infer parity from matching behavior in another edition.
- Document approximations where they affect scoring, physics, progression, or challenge rules.
- Avoid adding extracted game artwork, music, sound, or level files to a pull request. Contributors can run `python setup.py` against their own installed copies.
- The local checks listed in [the browser notes](docs/browser-port.md#existing-browser-checks) require generated data. Include the exact commands and relevant edition when reporting results.

## Native decompilation

- Treat `game.c` as decompiler output, not recovered original source.
- Keep the exported entry address and function index synchronized. Generated output must retain its provenance and warning text.
- Do not rename a function from a guessed behavior. Cross-project address-map names are candidates until corroborated by binary evidence.
- Keep alternate decompiler output separate from Ghidra output. State its tool and limitations in the file header and notes.
- Never turn warning counts into bug counts or function percentages into claims about byte coverage or 1:1 equivalence.

## Change description

Summarize the change, identify affected editions, list checks actually run, and mention unresolved assumptions. Do not report a check as passing if it was not run.
