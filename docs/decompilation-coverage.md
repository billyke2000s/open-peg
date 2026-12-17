# Native decompilation coverage

These figures count function entries reported by Ghidra's function manager for the embedded Windows game executable. The rate is the share with Ghidra C-like pseudocode in `game.c`; it is not a percentage of executable bytes, original source lines, or verified behavior.

| Edition | Detected entries | Ghidra output | Ghidra rate | Alternate output | Any output | Review flags |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Deluxe | 10,957 | 10,956 | 99.9909% | 1 | 10,957 / 10,957 | 2,335 |
| Nights | 12,421 | 12,421 | 100.0000% | 0 | 12,421 / 12,421 | 2,748 |
| Extreme | 10,971 | 10,970 | 99.9909% | 1 | 10,971 / 10,971 | 2,336 |

The alternate column counts failed Ghidra entries that have an angr pseudocode fallback. `Any output` counts Ghidra pseudocode plus those fallbacks. Review flags are Ghidra warning rows, not confirmed bugs. Pseudocode is an approximation produced by static analysis; it is not original C++ and has not been proven 1:1 equivalent to the native game.

Regenerate the SVG and this table with `python Decompiled/progress.py` after updating the function manifests.
