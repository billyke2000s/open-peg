"""Check Decompiled/Nights/browser-game.tsv and draw docs/assets/browser-game-status.svg from it.

This is about the game in browser/ (PegglePort c4a343f built for the browser). It has nothing to do with the hand rebuild
that rebuilt.py and progress.py count, and it never adds to that number.

browser-game.tsv has one row for each original function that game would need. Each was judged on its own by reading what it
does (notes.tsv, or docs/nights-spec when it has no note) and then the PegglePort source.

yes       the job is done, and "where" names the file and function that does it
part      some of the job is there; "remark" often says what is not
no        looked for and not there
unsure    could not be tied to a place in the source, so it does not count
plumbing  list, text and memory handling that C++ brings along. Left out of the total, and listed in the file

A random 40 greens were read again: 2 were wrong and were changed, so expect a few more mistakes.
A "yes" comes from reading. It is not a line by line comparison, not a test, and does not mean 1:1.

Run: python tools/nights/browser_game.py [PegglePort src folder]
With the folder, every named file and function has to exist.
"""
import collections
import csv
from html import escape
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
TABLE = ROOT / "Decompiled/Nights/browser-game.tsv"
AREAS = ["Ball, pegs and physics", "Rules, powers and computer player", "Effects and score display",
         "Menus, story and windows", "Level editor", "Developer, trial and statistics code"]
COLOURS = {"yes": "#43bd84", "part": "#a6d98f", "unsure": "#6f7f8f", "no": "#ed6675"}
WORDS = {"yes": "found in the game", "part": "partly there", "unsure": "not sure", "no": "missing"}


def check(rows, source):
    known = {r["address"] for r in csv.DictReader((ROOT / "Decompiled/Nights/rebuilt.tsv").open(encoding="utf-8", newline=""), delimiter="\t")
             if r["rebuilt"] in ("yes", "part", "no")}
    addresses = [r["address"] for r in rows]
    if len(set(addresses)) != len(addresses) or set(addresses) != known:
        sys.exit("browser-game.tsv does not list exactly the functions that are needed")
    texts = {}
    for r in rows:
        if r["in_browser_game"] not in (*COLOURS, "plumbing") or r["area"] not in AREAS:
            sys.exit(f"bad row: {r['address']}")
        if r["in_browser_game"] == "yes" and not re.fullmatch(r"[\w/.]+:\w+", r["where"]):
            sys.exit(f"{r['address']} counts but does not name a file and function")
        if source and r["where"]:
            name, function = r["where"].split(":")
            if name not in texts:
                texts[name] = (source / name).read_text(encoding="utf-8")
            if not re.search(rf"\b{function}\b", texts[name]):
                sys.exit(f"{r['address']}: no {function} in {name}")


def main():
    with TABLE.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter="\t"))
    check(rows, Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    needed = [r for r in rows if r["in_browser_game"] != "plumbing"]
    bytes_of = lambda group: sum(int(r["bytes_to_next"]) for r in group)
    share = lambda state, group=needed: 100 * bytes_of(r for r in group if r["in_browser_game"] == state) / max(1, bytes_of(group))
    number = collections.Counter(r["in_browser_game"] for r in rows)
    text = lambda x, y, s, size=13, fill="#ded5e9", extra="": f'<text x="{x}" y="{y}" fill="{fill}" font-family="Segoe UI,Arial,sans-serif" font-size="{size}" {extra}>{escape(s)}</text>'
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="560" viewBox="0 0 1240 560" role="img" aria-labelledby="t d">',
           '<title id="t">Peggle Nights: how much of the original is in the browser game</title>',
           f'<desc id="d">{share("yes"):.0f}% found, {share("part"):.0f}% partly, {share("unsure"):.0f}% not sure, {share("no"):.0f}% missing, by code size.</desc>',
           '<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#251747"/><stop offset="1" stop-color="#100b22"/></linearGradient></defs>',
           '<rect width="1240" height="560" rx="26" fill="url(#g)"/>',
           text(44, 50, "THE GAME YOU CAN PLAY · HOW MUCH OF PEGGLE NIGHTS IS IN IT", 24, "#fff3d1", 'font-weight="700"'),
           text(44, 78, "PegglePort by mattsumi, running in the browser. Not the hand rebuild: that has its own chart and its own number."),
           text(1196, 92, f'{share("yes"):.0f}%', 64, "#fff3d1", 'text-anchor="end" font-weight="700"')]

    def bar(x, y, width, height, group):
        for state, colour in COLOURS.items():
            w = width * share(state, group) / 100
            out.append(f'<rect x="{x:.1f}" y="{y}" width="{w:.1f}" height="{height}" fill="{colour}"/>')
            x += w

    bar(44, 116, 1152, 34, needed)
    for i, (state, colour) in enumerate(COLOURS.items()):
        out += [f'<rect x="{44 + i * 290}" y="168" width="14" height="14" rx="2" fill="{colour}"/>',
                text(66 + i * 290, 180, f"{share(state):.0f}% {WORDS[state]} · {number[state]:,}")]
    for i, area in enumerate(AREAS):
        group, y = [r for r in needed if r["area"] == area], 226 + i * 38
        out.append(text(44, y + 16, area, 14, "#fff3d1"))
        bar(330, y, 760, 22, group)
        out.append(text(1196, y + 16, f'{share("yes", group):.0f}%', 15, "#fff3d1", 'text-anchor="end" font-weight="700"'))
    out += [text(44, 482, f"{len(needed):,} original functions, {bytes_of(needed):,} bytes, each judged on its own. By code size. Only green counts, and every green names the code that does the job.", 12, "#c5bad8"),
            text(44, 502, f'Left out: {number["plumbing"]:,} list, text and memory helpers ({bytes_of(rows) - bytes_of(needed):,} bytes). They are listed in browser-game.tsv.', 12, "#c5bad8"),
            text(44, 522, "Judged by reading the code. It is not a line by line comparison and it does not mean 1:1.", 12, "#ffcf72"), "</svg>"]
    (ROOT / "docs/assets/browser-game-status.svg").write_text("\n".join(out) + "\n", encoding="utf-8")
    for state in COLOURS:
        print(f"{state:7}{number[state]:>6,} functions {share(state):5.1f}%")
    for area in AREAS:
        print(f"{share('yes', [r for r in needed if r['area'] == area]):5.1f}%  {area}")
    print(f"{share('yes', [r for r in needed if r['area'] != 'Level editor']):.1f}% without the level editor")


if __name__ == "__main__":
    main()
