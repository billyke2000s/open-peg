"""Build Nights/boards.js and Nights/art from the installed Peggle Nights main.pak.

Levels go through level_format.py, which reads every byte or stops with an error. Nothing is guessed.
"""
import base64
import csv
import io
import json
import re
import struct
import shutil
import subprocess
from pathlib import Path

from PIL import Image

from level_format import read_level
from nights_fonts import load
from pak import read, root

OUT = Path("Nights")
SKIP = ("at", "ref", "colors", "drawsort", "drawfloat")
# folder under images/ -> files used by the Nights engine
ART = {
    "game": "ballpeg brick ball hat magichat fireball spookball flower guidehit superguidehit lightningrod boltstrike3 "
            "pegshadow ballshadow pegglow guidepoint guiderect guiderect2 guidearrow spaceburst pyramidray "
            "pulse_normal pulse_goal pulse_score pulse_powerup pulse2_score pulse2_powerup bonus10000 bonus50000 bonus100000 bonus5000 bonus25000 feverray uef rainbowchaser feverscore feverscoretop feverglowstar feverstar "
            "streak spacestar fireballfire",
    "interface": "ballback rglass plunger feverbars feverbarlites counter lprogressbar lptop lpbottom scorehilight oldball "
                 "fbfreeball backshadow",
    "luckyspin": "spinner arrow haton tripleon randomon extraon",
    "ip": "ballotron fevermeter lwindow rwindow shooterorb shooter",
}
# (columns, rows) of sheets whose mask is stored once ("alphagrid" in properties/resources.xml)
GRID = {"b": (1, 11), "blc": (11, 1), "brc": (11, 1), "l1": (11, 1), "l2": (11, 1), "r1": (11, 1), "r2": (11, 1),
        "tl1": (1, 11), "tl2": (1, 11), "tr1": (1, 11), "tr2": (1, 11), "tlc": (1, 11), "trc": (1, 11),
        "shooterbacks": (1, 11), "banners": (2, 11)}


def find(d, name, suffix=""):
    for ext in (".jp2", ".jpg", ".gif", ".png"):
        if name + suffix + ext in d:
            return Image.open(io.BytesIO(d[name + suffix + ext]))
    return None


def picture(d, name, grid=(1, 1)):
    image, mask = find(d, name), find(d, name, "_")
    if image is None and mask is None:
        raise SystemExit(f"main.pak has no image {name}")
    if image is None:                      # mask only: a white shape, or a black shadow
        image = Image.new("RGB", mask.size, "black" if name.endswith("shadow") else "white")
    image = image.convert("RGBA")
    if mask is not None:
        mask = mask.convert("L")
        if mask.size != image.size:
            full = Image.new("L", image.size)
            for x in range(grid[0]):
                for y in range(grid[1]):
                    full.paste(mask, (x * mask.width, y * mask.height))
            mask = full
        image.putalpha(mask)
    return image


def compact(value):
    if isinstance(value, float):           # shortest text that reads back as the same 32-bit number
        f = struct.pack("<f", value)
        return next(v for v in (float(f"{value:.{n}g}") for n in range(6, 10)) if struct.pack("<f", v) == f)
    if isinstance(value, list):
        return [compact(v) for v in value]
    if isinstance(value, dict):
        return {k: compact(v) for k, v in value.items() if v is not None}
    return value


def slim(o):
    out = {k: v for k, v in o.items() if k not in SKIP and v is not None and v is not False}   # keep zeros
    if o.get("image"):                     # some boards store a path, others only the name
        out["image"] = Path(o["image"].replace("\\", "/").lower()).name
    if o.get("target"):
        out["target"] = {"position": o["target"].get("position") or o["target"]["mover"]["anchor"]}
    return compact(out)


def music():
    """Copy the .ogg tracks and cut the ten board tunes into loops.

    The tunes are .mo3 tracker files, which browsers cannot play. Each holds six loops, one for every step of
    intensity (docs/nights-spec/screen.md). Only ffmpeg builds with libopenmpt can read them.
    """
    folder, missing = root / "Peggle Nights" / "music", []
    for p in sorted(folder.glob("*.ogg")):
        shutil.copyfile(p, OUT / p.name.lower())
    ffmpeg, ffprobe, tunes = shutil.which("ffmpeg"), shutil.which("ffprobe"), []
    for p in sorted(folder.glob("*.mo3")):
        target, loops = OUT / f"tune-{p.stem.lower()}.js", []
        for i in range(6) if ffmpeg and ffprobe else ():
            source = ["-f", "libopenmpt", "-subsong", str(i), "-i", str(p)]
            length = subprocess.run([ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", *source], capture_output=True, text=True).stdout.strip()
            if not length:
                break
            sound = subprocess.run([ffmpeg, "-v", "error", *source, "-t", length, "-ar", "44100", "-c:a", "libvorbis", "-q:a", "5", "-f", "ogg", "-"], capture_output=True).stdout
            loops.append([float(length), base64.b64encode(sound).decode()])
        if len(loops) == 6 and all(sound for _, sound in loops):
            target.write_text("(window.tunes??={})[" + json.dumps(p.stem.lower()) + "]=" + json.dumps(loops), encoding="utf-8")
        if target.exists():
            tunes.append(p.stem.lower())
        else:
            missing.append(p.name)
    return tunes, missing


def main():
    d = read("Nights")
    (OUT / "art").mkdir(parents=True, exist_ok=True)
    levels = {}
    for name, data in sorted(d.items()):
        if name.startswith("levels/") and name.endswith(".dat"):
            objects = read_level(data)["objects"]
            levels[Path(name).stem] = [slim(o) for o in objects if o["kind"] != "emitter"]
    base = levels.pop("_base")
    used = {o["image"] for objs in [base, *levels.values()] for o in objs if o.get("image")}
    for image in sorted(used):
        picture(d, "images/levels/" + image).save(OUT / "art" / ("level-" + image + ".png"))
    for folder, names in ART.items():
        for name in names.split():
            picture(d, f"images/{folder}/{name}").save(OUT / "art" / (name + ".png"))
    for name in ("feverstar_green", "feverstar_blue"):   # these two borrow the mask of the red one
        star, mask = find(d, "images/game/" + name).convert("RGBA"), find(d, "images/game/feverstar_").convert("L")
        star.putalpha(mask)
        star.save(OUT / "art" / (name.replace("_", "-") + ".png"))
    fonts = load(d, picture, OUT / "art")
    (OUT / "fonts.js").write_text("window.nightsFonts=" + json.dumps(fonts, separators=(",", ":")), encoding="utf-8")
    for name, grid in GRID.items():
        picture(d, "images/ip/" + name, grid).save(OUT / "art" / ("ip-" + name + ".png"))
    for name in levels:
        source = "hu4" if name == "tilt" else name
        back = find(d, "levels/" + source)
        if back is None:
            raise SystemExit(f"main.pak has no background for {name}")
        back.convert("RGB").save(OUT / (name + ".jpg"), quality=93)
    text = re.sub(r"/\*.*?\*/|//[^\n]*", "", d["levels/stages.cfg"].decode("cp1252"), flags=re.S)
    ace = {}
    for row in re.findall(r"^\s*Level:[ \t]*(.+)", text, re.M):
        a = next(csv.reader([row.strip()], skipinitialspace=True))
        if len(a) > 2:
            ace[a[0].lower()] = int(a[2])
    resources = d["properties/resources.xml"].decode("cp1252")
    volume = {p.lower(): float(v) for p, v in re.findall(r'<Sound [^>]*path="([^"]+)"[^>]*volume="([\d.]+)"', resources)}
    tunes, missing = music()
    (OUT / "boards.js").write_text(
        "window.boards=" + json.dumps(levels, separators=(",", ":")) + ";window.nightsBase=" + json.dumps(base, separators=(",", ":"))
        + ";window.nightsAce=" + json.dumps(ace) + ";window.nightsVolume=" + json.dumps(volume)
        + ";window.nightsTunes=" + json.dumps(tunes))
    print("Nights", len(levels), "boards,", sum("peg" in o for v in levels.values() for o in v), "pegs,", len(used), "level images,", len(ace), "Ace scores")
    if missing:
        print("  No board music:", ", ".join(missing), "are tracker files. Install a full ffmpeg build (one with libopenmpt) and run setup.py again.")


if __name__ == "__main__":
    main()
