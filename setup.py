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
        help="folder containing Peggle Deluxe, Peggle Nights, and Peggle Extreme",
    )
    args = parser.parse_args()
    install_root = args.install_root.expanduser().resolve()

    missing = [
        str(install_root / folder / "main.pak")
        for folder in EDITIONS.values()
        if not (install_root / folder / "main.pak").is_file()
    ]
    if missing:
        print("Could not find these game data files:", file=sys.stderr)
        print("\n".join(f"  {path}" for path in missing), file=sys.stderr)
        print("Set PEGGLE_INSTALL_ROOT or pass --install-root.", file=sys.stderr)
        return 2

    env = os.environ.copy()
    env["PEGGLE_INSTALL_ROOT"] = str(install_root)
    commands = [
        ["build.py", *EDITIONS],
        ["catalog.py"],
        ["interface.py"],
        ["geometry.py"],
        ["story.py"],
        ["bonuses.py"],
    ]
    for command in commands:
        path = ROOT / command[0]
        print(f"\n==> {sys.executable} {path.name} {' '.join(command[1:])}".rstrip(), flush=True)
        subprocess.run([sys.executable, str(path), *command[1:]], cwd=ROOT, env=env, check=True)
    print("\nGame data generated. Start a local web server and open http://localhost:8000/.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
