# Peggle Nights reverse-engineering status

**Active native target: Peggle Nights.** The chart maps the installed game tree and expands the two PAK archives into their member files. It uses only relative file names and sizes from the local install.

## Installed file inventory

- 82 physical files totaling 31,385,190 bytes.
- 1,261 entries inside main.pak and levelpacks/z_spring.pak, shown as virtual child files in the treemap.
- 1,343 treemap tiles, including archive directory overhead.
- Ghidra input hash matches this installed executable: yes. Installed image SHA-256: 63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c.
- Each tile's area is proportional to file bytes. Hover a tile in the SVG for its path, size, and type.
- The [full relative-path manifest](../Decompiled/Nights/installed-files.tsv) records size, kind, and decompile status for each tile.

| Native module | Size | Decompiled status |
| --- | ---: | --- |
| PeggleNights.exe | 5,278,776 bytes | Game code read in part: Ghidra output exists for 12,421 of 12,421 detected functions; 2,748 entries have warning flags. |
| bass.dll | 92,216 bytes | Library by another company (sound or picture decoding). Not Peggle code, not decompiled. |
| j2k-codec.dll | 94,208 bytes | Library by another company (sound or picture decoding). Not Peggle code, not decompiled. |

The large number counts game functions only. Pictures, sound, music and text are not code, so there is nothing in them to decompile and they do not lower it. They are blue when the HTML version uses them ([engine-files.tsv](../Decompiled/Nights/engine-files.tsv)) and dark blue when it does not yet, for example menu, trophy room and credits files. Teal tiles are the 73 level files, which `level_format.py` reads to the last byte, and the file lists of the two PAK archives. Orange tiles are the 8 recorded shots in `trailer/`, in a format of the game's own that has not been read yet. Grey is the copy protection.

### How much has been read

Of 3,147 game functions, **2,003 have been read and described** (84% of the game code by size), 0 are partly read (0%), and 1,144 small helpers are sorted by an automatic rule (16%). Descriptions are in [notes.tsv](../Decompiled/Nights/notes.tsv). Another 9,274 functions belong to the PopCap framework, libraries, the C++ runtime and compiler clean-up code. Every function is listed in [function-map.tsv](../Decompiled/Nights/function-map.tsv); block borders and classes marked `near` are inferred from address order.

Read means the pseudocode was read through once and summed up in a line or two. The names are ours, the summaries can be wrong, and most were not tested by running the code. What was tested is listed in [nights-spec](nights-spec/README.md). The automatic rule was checked on samples only.

### Function output and warning queue

Ghidra emitted 12,421 function outputs from 12,421 functions it detected. 0 detected entries have no output. Function discovery itself can miss code, so these counts are not whole-binary coverage. In the game block, `tools/nights/function_map.py` looks for code that is called or pointed to but not listed. It finds five tiny functions, which set up or free a list or an error object: `004010a0`, `0043f690`, `0047f220`, `0047f400` and `0047ffd0`.

| Ghidra warning category | Entries |
| --- | ---: |
| nonreturning call | 1,696 |
| overlapping data | 474 |
| removed blocks | 262 |
| compiler helper | 227 |
| indirect control flow | 78 |
| other | 10 |
| instruction decoding | 1 |

Warning flags are static-analysis observations, not confirmed defects. Entries without a warning flag have not automatically been manually reviewed.

### Separate reconstruction

Decompiled/Nights/decoded_005582b0.c contains one independent routine reconstruction. Its output value, cursor advance, and return value were compared with the isolated native routine for 27,391 finite cases. This does not establish equivalence for arbitrary inputs.

### Behaviour spec and browser engine

[nights-spec](nights-spec/README.md) cites 161 native functions by address and lists what was run against the native code, with the misses. The browser engine in `engine/` is written from it. A cited function has been read for the spec; that does not mean all of it is understood.

## Whole-game 1:1 status

Not measured. The repository has no complete function or behavior inventory that can serve as a defensible denominator. The file-size treemap and function-output counts must not be read as a whole-game completion percentage.

Regenerate the chart, report, and relative file manifest with python Decompiled/progress.py. Set PEGGLE_INSTALL_ROOT to the Steam common directory if the install is not in its default location.
