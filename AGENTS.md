# Agent instructions

## STOP: progress number rules

Billy set these on 22 Dec 2026. The headline went from 100% to 41% to 64% to 100% to 9% because its meaning kept changing, not because work was lost. If you are already part-way through work here, these rules apply to you from now on. Read them before your next commit, and tell Billy about anything you have in progress that breaks them.

**Ask Billy first, and wait for a yes, before you:**

- change what a progress number, colour or label means, or which functions it counts
- change the big number on the chart, or replace it with a different measure
- add names to `YES`, `PART` or `DONE` in `tools/nights/rebuilt.py`, or otherwise mark a group of functions as done together
- edit, loosen or remove any rule in this section
- change, switch off or work around the `progress-guard` check or the GitHub ruleset

**GitHub enforces this**

- `main` and `nights-spec` refuse direct pushes. Push your work to a new branch made from `main`, open a pull request into `main`, and merge it once `progress-guard` passes.
- To move a function to rebuilt or partly rebuilt, add its own row to `Decompiled/Nights/evidence.tsv`: address, state (`yes` or `part`), the HTML file, the function in it, and the test file if there is one. Then run `tools/nights/rebuilt.py` and `Decompiled/progress.py`.
- These files are locked: this file, `Decompiled/AGENTS.md`, `Decompiled/progress.py`, `tools/nights/rebuilt.py`, `tools/nights/function_map.py`, `tools/guard/` and `.github/`. Only Billy can let a change to them in. If you need one, stop and tell him why.
- The check cannot tell whether an evidence row is true. That is still your job, and a false row breaks these rules.

**What the words mean**

- **Read**: the function's own body has been read and it has its own row in `Decompiled/Nights/notes.tsv`. An address mentioned in the spec, a name, a class or a pattern match is not enough. Read does not mean fully understood.
- **Rebuilt**: the function has been read, the HTML version does its whole job, and you can name the file and function that does it. If any of it is missing, it is partly rebuilt.
- **Tested**: rebuilt, and a named test compared it with the original game's code or recordings and passed. Record what was covered and every mismatch. A browser-only test does not count.
- **100%**: every function in scope is both read and rebuilt. Show tested as its own number. Never write 100%, complete, finished or 1:1 for anything less.

**How to count**

- Judge each function separately, never a whole class at once. If you are unsure, it does not count.
- Partly rebuilt never adds to rebuilt. Always show it separately.
- Never type a test score by hand. Take it from a run you did, and say which commit it was run on. If the engine has changed since, call the score out of date until it is rerun.
- Never remove functions from the total to make a percentage rise. List anything left out, with the reason.
- Whether the level editor counts is not decided. Ask Billy; do not choose for him.
- When a number moves, say in the commit message what it was, what it is now, and whether the cause was new work, a corrected mistake or a definition Billy approved.

**Known problems with the current chart (commit 209ad79)**

- The 9% is a rough judgement by class name, not a tested result. Do not present it as exact.
- 123 of the 3,147 functions shown as read have no row in `notes.tsv`, so "100% read" does not meet the rule above.
- 1,100 functions are marked as not rebuilt, and 669 of those have no class in their name. Many may never have been judged individually.
- The test scores in `Decompiled/progress.py` are typed in as text.

Do not redesign the chart to fix these unless Billy asks. Report them when they matter.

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
