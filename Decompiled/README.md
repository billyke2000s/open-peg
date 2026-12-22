# Peggle decompiler output

This folder is separate from the JavaScript browser game in the parent directory. **The active native reverse-engineering target is Peggle Nights.** Ghidra 12.2 and angr generated C-like pseudocode from embedded Windows x86 PE images. Deluxe and Extreme are different games; their existing exports are reference artifacts and are excluded from active Nights progress counts. The outer Steam launchers are excluded. This is static analysis output, not the original C++ project, local variable names, comments, or a working native build.

## Reading an edition

- Open game.c in a text editor. Each exported function begins with an ENTRY address.
- Search source-index.tsv for a string from the game, function name or address. The third column points to the line in game.c. Strings are only a sample and may include library code.
- functions.tsv records the status of every function returned by Ghidra's function manager, including any failed decompilations.
- summary.txt contains the counts. checksums.txt identifies both the embedded input image and the output text.
- Local `projects` contains the Ghidra databases for inspection and cross-references. These databases include the analyzed game images and are excluded from Git. Re-import an image extracted from your own installation to create a fresh project.

## Provenance and limitations

The input images came from inspect_game.py in the parent folder. ExportPeggle.java ran after automatic analysis with a 15-second decompiler timeout per function. index_exports.py checks the address list against the emitted function headers and builds the line index.

Ghidra reported invalid PNG data during resource analysis and warnings while processing external library exports. The browser build uses independently extracted artwork. Function discovery can miss code or classify data incorrectly. Recovered types, calling conventions, indirect calls, inferred control flow and names require manual review. Successful export means the decompiler returned text. It does not demonstrate behavioral equivalence to the installed games.

See ../README.md for the browser implementation and tests.

## Exceptions and review notes

The Nights export contains 12,421 detected function entries. The separate Deluxe and Extreme exports are not evidence that those games have received the manual reverse-engineering work described here. Nights `005582b0` carries a bad instruction and control-flow warning; its separate text-reader reconstruction and finite comparison are documented below. Search for WARNING in the exports for other local caveats.

`package.py` can create a portable ZIP of the text exports, indexes, and analysis scripts. The generated ZIP and larger Ghidra projects remain local and are excluded from Git.

## Coverage audit

Run `python Decompiled/audit.py` from PeggleWeb to check export hashes and function addresses against the manifests. The active Nights warning count is 2,748. The Deluxe and Extreme warning counts belong to their separate reference exports and are not included in the active status chart. These counts do not measure native code coverage or correctness.

## Indirect-flow address audit

The [Nights indirect review index](Nights/indirect-review.tsv) maps warning sites
to their exact export header lines and distinguishes explicit site addresses
from warnings without an address. See the [native review report](../docs/native-indirect-review.md)
for the findings and the read-only PE verification command. All entries are
still marked unresolved; no function bodies are rewritten. The read-only PE
check was run against the recorded Nights image SHA-256 and confirmed all 83
distinct explicit warning sites are within file-backed executable bytes in
`.text` (x86 image base `00400000`). It does not establish decoded instruction
boundaries or indirect destinations.

## Native module layout

The [Nights native module audit](../docs/native-module-audit.md) records the exact
PE identities, validates every detected function entry against the executable
section layout, and distinguishes file-backed and virtual-only DLL export
addresses. Reproduce it with `python Decompiled/native_module_audit.py --check`.
It is a static metadata check, not additional decompiler output.

## Native reference consistency

The [address-labelled reference audit](../docs/native-reference-audit.md) scans
the existing Nights export for FUN_ and thunk_FUN_ identifiers, excluding
comments, quoted literals and self-references. It checks whether the referenced
addresses exist in the successful function manifest. It is lexical evidence,
not a recovered call graph. Run `python Decompiled/native_reference_audit.py --check`
to reproduce it.

## Bounded compiler-helper recovery

The [generic alignment wrapper reconstruction](compiler-alignment.md)
records the two Nights compiler helper entries and the recovered caller-stack
dependency. It includes a standalone arithmetic model and byte-shape
verification, not a native stack probe implementation or a game mechanic.
The original Ghidra bodies and warning flags are preserved.

## Installed-file status treemap

The root status chart maps the installed Peggle Nights folder and expands entries from `main.pak` and `levelpacks/z_spring.pak`. Tile area follows file size. Inside the EXE, green marks game functions that have been read (`Nights/notes.tsv`) and whose job the HTML version does (`Nights/rebuilt.tsv`), pale green marks those partly rebuilt, yellow marks those read but not rebuilt, slate marks memory, Windows and shop code that a browser does not need, and purple marks library code that has not been read, including the two DLLs. Teal marks level files read in full by `level_format.py`, recorded shots read in full by `replay_format.py`, and the PAK file lists. Blue marks art, sound, music and text, which hold no code: bright blue ones are used by the browser engine (listed in `Nights/engine-files.tsv` by `tools/nights/list_engine_files.py`), dark blue ones are not yet. Grey marks copy protection, which is left out. The large number is the green share of the needed game code, by size. Rebuilt is a judgement for each class, not a line by line check, and unsorted functions count as missing. These colors do not measure 1:1 behavioral completeness. `Nights/installed-files.tsv` lists relative paths and sizes for every treemap tile. Run `python Decompiled/progress.py --check` from the repository root to validate function and warning records and compare all three generated files against the local install without writing changes. Regenerate it with `python Decompiled/progress.py`; set `PEGGLE_INSTALL_ROOT` when the Steam common folder is not in its default location.

The browser pegValue function follows the multiplier branches at Deluxe 004370b0, Nights 0046a060 and Extreme 00437050. The purple peg adjustment appears at Deluxe 0046f480, Nights 004701b0 and Extreme 0046f1d0. Mapping the native zero-orange flag to browser Fever is an approximation. Run node fever.cjs to test the browser boundaries.


## Source explorer

Open `Decompiled/index.html` in a browser. Use the edition selector and search by address, candidate name or code. The local .analysis/Thunderball checkout is pinned to 727dc054c343bd5eab473f26b367d630afc2eb14 from https://github.com/teampopwork/Thunderball. Its reccmp-project.yml names a different SHA256 from our embedded image. Deluxe/thunderball.tsv records 3,455 distinct local function entries sharing annotated addresses. This includes stubs, compiler helpers and libraries. Treat names as candidates. The map is not applied to the other editions. See the upstream LICENSE.md for terms. The local checkout and build dependencies are excluded from Git.

triage.tsv groups warnings by a primary reason. The full warnings remain in review.tsv and game.c. The counts include 196 indirect-flow entries across all editions. These still require review. Run map_thunderball.py from the workspace to rebuild the maps and build_viewer.py to regenerate the local viewer data.

Nights/decoded_005582b0.c is a separate reconstruction of a multibyte text reader. The original Ghidra export is untouched. check_unit.py compared its output, cursor advance and return value against the isolated x86 routine for 27,391 cases using Unicorn, pefile and Zig. This finite test does not establish equivalence for arbitrary inputs. The test needs the original .analysis/Nights.bin and local Python environment. The browser runs JavaScript and does not load the compiled test DLL.
