"""Write Decompiled/Nights/rebuilt.tsv: is each game function's job done by the HTML version?

yes     the HTML version does this job (a judgement for each class or name, not a line by line check)
part    some of it is there
no      missing. Everything not named below counts as missing.
browser memory, text and list handling, clean-up code and Windows-only code: JavaScript or the browser does this
shop    trial, buy and copy protection code, left out on purpose

Only "yes" counts as done in the chart. The lists here are locked. When a function is built, give it its own row in
Decompiled/Nights/evidence.tsv; that row replaces "part" or "no".
"""
import collections
import csv
from pathlib import Path
import re

HOME = Path(__file__).resolve().parents[2] / "Decompiled/Nights"
YES = """CollisionMgr Gun AIBall AIMgr CPU Hole Line Poly Mover PegInfo LevelScreen MagicHatInfo FlashList""".split()
PART = """Board LogicMgr InterfaceMgr Effect EffectMgr FloatingText FloatingTextMgr SoundMgr Ball Brick PhysObj PixelText Resources
MainMenu InstituteLounge TrophyScreen SpeechBubble SlotMachineDialog StageMgr TrophyMgr TrophyInfo StageInfo LevelInfo CharacterMgr
CharacterDialog EndLevelDialog ReplayDialog PlayerInfo Profile ProfileMgr HighScoreMgr Curve CurvedVal LightningMaker LightningRod
Particle Sparks ThunderButton ThunderballApp ImageMgr Image Stats StageDialog NewUserDialog UserDialog LoadTimer""".split()
SHOP = "UpsellScreen Trial BuyLink DownloadOrPlayDialog".split()
BROWSER = """std String DropTargetImpl DropTarget DragDropListener LogicError LengthError BadAlloc OutOfRange DataReaderException
RefCount SharedPtr TextList DotList LevelFileList ReplayList ZList MasterList SparkList SparkStore FloatList FileParts
OpenFileJob""".split()
METHOD_PLUMBING = re.compile(r"::(ctor\w*|dtor\w*|`.*'|operator=|.* \(copy\)|Clear|Push\w*|~\w+)$")
PLUMBING = re.compile(r"destroy|destructor|\bfrees?\b|exception|error handler|unwind|clean-?up|vector|\blist\b|\btree\b|memory|allocat|grows? (a|the)|copies|"
                      r"stops the program|bounds|out of range|iterator|empty function|does nothing|returns its (first )?argument", re.I)
# single functions whose job is done, by name
DONE = re.compile(r"^(StyleShotName|StyleShotPointsTable|PowerFromName|PowerOrder|MasterOrder|MasterOrderBack|RandomInCircle|LineCircle|Project|"
                  r"BoxesTouch|BoxesOverlap|Normalise|StepAngle|AngleGap|Sign|NextAdventureLevel|CurveNumber|CurveChar|CurveLetter|"
                  r"FloorF|SinF|CosF|SqrtF|FloatMod|ShowLevelScreen|ShowMainMenu|DrawFramedPicture|SetupTripleButton|MakeArrowButton|"
                  r"MakeDialogButton|MakePlayButton|BucketTop|ShuffleList|TrophyPicture)$")


def main():
    with (HOME / "notes.tsv").open(encoding="utf-8", newline="") as stream:
        notes = {r["address"]: r for r in csv.DictReader(stream, delimiter="\t")}
    with (HOME / "function-map.tsv").open(encoding="utf-8", newline="") as stream:
        rows = [r for r in csv.DictReader(stream, delimiter="\t") if r["block"] == "game"]
    with (HOME / "evidence.tsv").open(encoding="utf-8", newline="") as stream:
        evidence = {r["address"]: r["state"] for r in csv.DictReader(stream, delimiter="\t")}
    out, total = [], collections.defaultdict(lambda: [0, 0])
    for r in rows:
        note = notes.get(r["address"], {})
        name, what = note.get("name", ""), note.get("what_it_does", "")
        owner = name.split("::")[0] if "::" in name else r["class"].split("::")[-1]
        if owner in SHOP:
            state = "shop"
        elif owner in BROWSER or name.startswith("Extract") and name.endswith("Resources") or METHOD_PLUMBING.search(name) or "::" not in name and PLUMBING.search(what):
            state = "browser"
        elif owner in YES or DONE.match(name):
            state = "yes"
        elif owner in PART:
            state = "part"
        else:
            state = "no"
        if state in ("part", "no"):
            state = evidence.get(r["address"], state)
        out.append((r["address"], r["bytes_to_next"], state, name or owner))
        total[state][0] += 1
        total[state][1] += int(r["bytes_to_next"])
    with (HOME / "rebuilt.tsv").open("w", encoding="utf-8", newline="") as stream:
        w = csv.writer(stream, delimiter="\t", lineterminator="\n")
        w.writerow(("address", "bytes_to_next", "rebuilt", "name"))
        w.writerows(out)
    for state in ("yes", "part", "no", "browser", "shop"):
        print(f"{state:9}{total[state][0]:>6,} functions {total[state][1]:>9,} bytes")


if __name__ == "__main__":
    main()
