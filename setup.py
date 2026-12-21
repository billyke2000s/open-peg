"""Build the local browser-game data from an installed copy of Peggle."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import subprocess
import sys


ROOT = Path(__file__).resolve().parent
EDITIONS = {
    "Deluxe": "Peggle Deluxe",
    "Nights": "Peggle Nights",
    "Extreme": "Peggle Extreme",
}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--install-root",
        type=Path,
        default=Path(os.environ.get("PEGGLE_INSTALL_ROOT", r"C:\Program Files (x86)\Steam\steamapps\common")),
        help="folder containing Peggle Nights, Peggle Deluxe and/or Peggle Extreme",
    )
    parser.add_argument("--games", nargs="+", choices=EDITIONS, help="editions to build (default: every one that is installed)")
    args = parser.parse_args()
    install_root = args.install_root.expanduser().resolve()

    installed = [game for game, folder in EDITIONS.items() if (install_root / folder / "main.pak").is_file()]
    games = args.games or installed
    missing = [str(install_root / EDITIONS[game] / "main.pak") for game in games if game not in installed]
    if missing or not games:
        print("Could not find these game data files:" if missing else f"No Peggle games found in {install_root}.", file=sys.stderr)
        print("\n".join(f"  {path}" for path in missing), file=sys.stderr)
        print("Set PEGGLE_INSTALL_ROOT or pass --install-root.", file=sys.stderr)
        return 2
    for game in EDITIONS:
        if game not in games:
            print(f"Skipping Peggle {game}: " + ("not selected" if game in installed else "not installed"))

    env = os.environ.copy()
    env["PEGGLE_INSTALL_ROOT"] = str(install_root)
    older = [game for game in games if game != "Nights"]     # these two still use the pattern-based extractor
    commands = []
    if "Nights" in games:
        commands.append(["nights_data.py"])
    if older:
        commands.append(["build.py", *older])
    commands += [[name, *games] for name in ("catalog.py", "interface.py", "story.py", "bonuses.py")]
    if older:
        commands.append(["geometry.py", *older])
    for command in commands:
        path = ROOT / command[0]
        print(f"\n==> {sys.executable} {path.name} {' '.join(command[1:])}".rstrip(), flush=True)
        subprocess.run([sys.executable, str(path), *command[1:]], cwd=ROOT, env=env, check=True)
    print("\nGame data generated. Start a local web server and open http://localhost:8000/.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
