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

## The game you can play

![Share of the original Peggle Nights code whose job was found in the browser game, by area](docs/assets/browser-game-status.svg)

[`browser/`](browser/README.md) holds Peggle Deluxe, Nights and Extreme running in a web page, with online rooms. The engine is [PegglePort](https://github.com/mattsumi/peggleport) by mattsumi (MIT), built for the browser here. You need your own copy of the games.

The chart compares it with the original Nights program. Each original function was judged on its own by reading the code, and it counts only when the function that does its job in the browser game is named. Partly there and not sure never count. It is not a line by line comparison and not a test. When 40 random greens were read again, 2 were wrong and were changed, so a few more mistakes are likely. [Every answer is listed](Decompiled/Nights/browser-game.tsv); `tools/nights/browser_game.py` checks the list and makes the chart.

This is separate from the hand rebuild below, which has its own number.

## Reverse-engineering status

Two charts, because there are two questions. Both are about **Peggle Nights**, the active target.

### 1. How much of the original is decompiled

![Map of the installed Peggle Nights files, showing how many of the game's own functions are decompiled](docs/assets/reverse-engineering-status.svg)

A map of everything in the installed game, including what is packed in its two PAK archives. The large number counts the game's own functions that a tool has turned into readable code. That does not mean they are fully understood, and the output does not run as it is. Pictures, sound and text are blue because there is no code in them. The [file list](Decompiled/Nights/installed-files.tsv) names every tile.

### 2. How much of it is rebuilt in HTML

![Every needed function of Peggle Nights as a tile, coloured by whether the hand-written HTML version does its job](docs/assets/html-rebuild-status.svg)

How much of that code the hand-written version in `engine/` does. **The large number is the share, by code size, that is fully rebuilt.** Partly rebuilt is shown beside it and never added to it. [rebuilt.tsv](Decompiled/Nights/rebuilt.tsv) has the state of every function.

The [status report](docs/reverse-engineering-status.md) explains the counts and limits. Neither chart says the game is 1:1.

## Run the browser game

The game reads local assets from your installed copies. Those assets are intentionally excluded from this repository; generate them locally with the setup script.

Requirements: Windows, Python 3.10 or newer, and at least one of the Steam folders `Peggle Nights`, `Peggle Deluxe` and `Peggle Extreme`. Setup builds the ones it finds, so Nights alone is enough. The Nights board music also needs a full [ffmpeg](https://ffmpeg.org/) build with `libopenmpt` on your PATH; without it setup says so and the boards are silent.

```powershell
python -m pip install -r requirements.txt
$env:PEGGLE_INSTALL_ROOT = 'C:\Program Files (x86)\Steam\steamapps\common'
python setup.py
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000), then choose an edition. For a non-default Steam library, set `PEGGLE_INSTALL_ROOT` to the directory containing the `Peggle ...` folders, or pass `--install-root` to `setup.py`. `--games Nights` builds one edition only.

The generated `Deluxe/`, `Nights/`, and `Extreme/` folders stay local and are ignored by Git. Setup reads each game's `main.pak` and embedded executable; it does not modify the installed games.

## What is in this repository

- **Browser port:** a JavaScript implementation with campaign, Quick Play, challenges, local Duel, CPU opponents, profiles, replay, and edition-specific boards and powers. It is an independent implementation and remains incomplete.
- **Native pseudocode:** Ghidra C-like exports for the embedded Windows game executables, function indexes, warning review files, and separate angr fallbacks for the two functions Ghidra did not export.
- **Repeatable tooling:** scripts to extract game data, regenerate the analysis status report, inspect embedded executables, and browse the native pseudocode.

The decompiled text is analysis output, not original C++ source. Types, names, indirect control flow, and behavior can be wrong. See [Decompiled/README.md](Decompiled/README.md) for provenance, address indexes, Ghidra projects, and known limitations.

## Project map

| Path | Purpose |
| --- | --- |
| `index.html`, `game.html`, `bootstrap.js`, `modes.js` | Launcher, page and menus for every edition |
| `engine/` | Nights engine, written from `docs/nights-spec/` |
| `play.js`, `motion.js`, `portals.js` | Earlier engine, still used by Deluxe and Extreme |
| `setup.py`, `nights_data.py`, `nights_fonts.py`, `build.py`, `catalog.py`, `geometry.py` | Build local browser data from installed game files |
| `Decompiled/Nights/game.c` | Active Peggle Nights Ghidra pseudocode export |
| `Decompiled/Nights/functions.tsv`, `review.tsv` | Nights function inventory and Ghidra warnings |
| `Decompiled/{Deluxe,Extreme}/` | Separate-game reference exports; excluded from active status counts |
| `Decompiled/Nights/installed-files.tsv` | Generated relative-path inventory for the local Nights install and PAK members |
| `Decompiled/index.html` | Searchable source explorer |
| `docs/reverse-engineering-status.md` | Generated work-state counts and unmeasured areas |
| `docs/nights-spec/` | Peggle Nights behaviour spec with addresses, evidence and open questions |
| `level_format.py`, `replay_format.py`, `tools/nights/` | Strict Nights readers for levels and recorded shots, and isolated checks against the native functions |
| `AGENTS.md` | Repository-wide instructions for coding agents |

## Checks

After generating local game data, the existing browser checks can be run with Node.js and Chrome:

```powershell
npm install
npm run nights           # Nights rules on made-up boards; needs no game data
npm run nights-browser   # the Nights page with your own boards
npm run verify           # this and the next three: Deluxe and Extreme
npm run regression
npm run scoring
npm run smoke
npm run source-viewer
```

These exercise browser implementation paths. They do not establish parity with the Windows executables. For Nights, the ball, bricks, movers, three powers, the aim, scoring, style shots and CPU choices were compared with the native functions; the results and what was not compared are in [docs/nights-spec](docs/nights-spec/README.md). Deluxe and Extreme remain approximate throughout. See [docs/browser-port.md](docs/browser-port.md).

## Project status

This is an independent research and reimplementation project. Peggle and its assets are owned by their respective rights holders. This repository does not include the original game executables, PAK files, extracted artwork, music, or sound effects. You need your own installed copies to generate local game data.
