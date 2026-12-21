<p align="center">
  <img src="docs/assets/open-peg-banner.svg" alt="Open Peg — browser game and native decompilation" width="100%">
</p>

<p align="center">
  <strong>A local-first Peggle research project.</strong><br>
  Peggle Nights native reverse engineering, an independent three-edition browser implementation, and tools to reproduce data from your own installs.
</p>

<p align="center">
  <a href="docs/reverse-engineering-status.md">Reverse-engineering status</a> ·
  <a href="Decompiled/README.md">Native pseudocode guide</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

## Reverse-engineering status

![WizTree-style treemap of the installed Peggle Nights tree and its PAK members, with native-code decompile status colors](docs/assets/reverse-engineering-status.svg)

The active native target is **Peggle Nights**. The chart is a WizTree-style treemap of the installed game tree, including virtual entries from both PAK archives. Tile area follows file size. Green and yellow split the EXE's detected function outputs by Ghidra warning state; red marks native DLLs with no decompiler output, and gray marks non-code game data. The [full file manifest](Decompiled/Nights/installed-files.tsv) lists each tile. The [status report](docs/reverse-engineering-status.md) explains the counts and limits. File sizes do not measure whole-game 1:1 completion.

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
- **Repeatable tooling:** scripts to extract game data, regenerate the analysis status report, inspect embedded executables, and browse the native pseudocode.

The decompiled text is analysis output, not original C++ source. Types, names, indirect control flow, and behavior can be wrong. See [Decompiled/README.md](Decompiled/README.md) for provenance, address indexes, Ghidra projects, and known limitations.

## Project map

| Path | Purpose |
| --- | --- |
| `index.html`, `game.html`, `play.js`, `modes.js` | Browser launcher and game implementation |
| `setup.py`, `build.py`, `catalog.py`, `geometry.py` | Build local browser data from installed game files |
| `Decompiled/Nights/game.c` | Active Peggle Nights Ghidra pseudocode export |
| `Decompiled/Nights/functions.tsv`, `review.tsv` | Nights function inventory and Ghidra warnings |
| `Decompiled/{Deluxe,Extreme}/` | Separate-game reference exports; excluded from active status counts |
| `Decompiled/Nights/installed-files.tsv` | Generated relative-path inventory for the local Nights install and PAK members |
| `Decompiled/index.html` | Searchable source explorer |
| `docs/reverse-engineering-status.md` | Generated work-state counts and unmeasured areas |
| `docs/nights-spec/` | Peggle Nights behaviour spec with addresses, evidence and open questions |
| `level_format.py`, `tools/nights/` | Strict Nights level reader and isolated checks against the native functions |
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
