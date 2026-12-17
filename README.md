<p align="center">
  <img src="docs/assets/open-peg-banner.svg" alt="Open Peg — browser game and native decompilation" width="100%">
</p>

<p align="center">
  <strong>A local-first Peggle research project.</strong><br>
  Three Windows executable analyses, an independent browser implementation, and tools to reproduce the data from your own installs.
</p>

<p align="center">
  <a href="docs/decompilation-coverage.md">Decompilation coverage</a> ·
  <a href="Decompiled/README.md">Native pseudocode guide</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

## Native analysis at a glance

![Function-entry pseudocode coverage for Peggle Deluxe, Peggle Nights, and Peggle Extreme](docs/assets/decompilation-progress.svg)

See the [generated coverage table and definitions](docs/decompilation-coverage.md) for exact counts. The chart and table are generated from the checked-in function manifests with `python Decompiled/progress.py`. Percentages count function entries found by Ghidra. They do **not** measure executable bytes, recovered original source, or behavioral equivalence. Ghidra warnings need review; they are not confirmed defects. Deluxe and Extreme each have one Ghidra failure with a separate angr pseudocode fallback.

## Run the browser game

The game reads local assets from your installed copies. Those assets are intentionally excluded from this repository; generate them locally with the setup script.

Requirements: Windows, Python 3.10 or newer, and the three Steam folders `Peggle Deluxe`, `Peggle Nights`, and `Peggle Extreme` under one common install directory.

```powershell
python -m pip install -r requirements.txt
$env:PEGGLE_INSTALL_ROOT = 'C:\Program Files (x86)\Steam\steamapps\common'
python setup.py
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000), then choose an edition. For a non-default Steam library, set `PEGGLE_INSTALL_ROOT` to the directory containing the three `Peggle ...` folders, or pass `--install-root` to `setup.py`.

The generated `Deluxe/`, `Nights/`, and `Extreme/` folders stay local and are ignored by Git. Setup reads each game's `main.pak` and embedded executable; it does not modify the installed games.

## What is in this repository

- **Browser port:** a JavaScript implementation with campaign, Quick Play, challenges, local Duel, CPU opponents, profiles, replay, and edition-specific boards and powers. It is an independent implementation and remains incomplete.
- **Native pseudocode:** Ghidra C-like exports for the embedded Windows game executables, function indexes, warning review files, and separate angr fallbacks for the two functions Ghidra did not export.
- **Repeatable tooling:** scripts to extract game data, regenerate coverage documentation, inspect embedded executables, and browse the native pseudocode.

The decompiled text is analysis output, not original C++ source. Types, names, indirect control flow, and behavior can be wrong. See [Decompiled/README.md](Decompiled/README.md) for provenance, address indexes, Ghidra projects, and known limitations.

## Project map

| Path | Purpose |
| --- | --- |
| `index.html`, `game.html`, `play.js`, `modes.js` | Browser launcher and game implementation |
| `setup.py`, `build.py`, `catalog.py`, `geometry.py` | Build local browser data from installed game files |
| `Decompiled/{Deluxe,Nights,Extreme}/game.c` | Ghidra pseudocode exports |
| `Decompiled/{Deluxe,Nights,Extreme}/functions.tsv` | Function inventory and export status |
| `Decompiled/{Deluxe,Nights,Extreme}/review.tsv` | Ghidra warnings and functions requiring review |
| `Decompiled/index.html` | Searchable source explorer |
| `docs/decompilation-coverage.md` | Generated counts, definitions, and caveats |
| `AGENTS.md` | Repository-wide instructions for coding agents |

## Checks

After generating local game data, the existing browser checks can be run with Node.js and Chrome:

```powershell
npm install
npm run verify
npm run regression
npm run scoring
npm run smoke
npm run source-viewer
```

These exercise browser implementation paths. They do not establish parity with the Windows executables. The physics, level parser, moving-object timing, obstacle behavior, unlock rules, CPU strategy, and several challenge and bonus details remain approximate. The specifics are listed in [docs/browser-port.md](docs/browser-port.md).

## Project status

This is an independent research and reimplementation project. Peggle and its assets are owned by their respective rights holders. This repository does not include the original game executables, PAK files, extracted artwork, music, or sound effects. You need your own installed copies to generate local game data.
