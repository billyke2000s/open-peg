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

from PIL import Image, ImageChops

from level_format import read_level
from nights_fonts import load
from pak import read, root

OUT = Path("Nights")
SKIP = ("at", "ref", "colors", "drawsort", "drawfloat")
# folder under images/ -> files used by the Nights engine
ART = {
    "game": "tiparrow ballpeg brick brickglow ball hat magichat fireball spookball flower guidehit superguidehit lightningrod boltstrike3 "
            "pegshadow ballshadow pegglow guidepoint guiderect guiderect2 guidearrow spaceburst pyramidray "
            "pulse_normal pulse_goal pulse_score pulse_powerup pulse2_score pulse2_powerup bonus10000 bonus50000 bonus100000 bonus5000 bonus25000 feverray uef rainbowchaser feverscore feverscoretop feverglowstar feverstar "
            "streak spacestar fireballfire coinheads cointails coinhilight "
            "sparkle_medium fevertrail spacehalo spacebubble uefglow flametrail ember smoke fleck spookypoof1 spookypoof2 "
            "lightningstrip boltolite spookyghost pyramidpower catcherglow circle grittyblurry boltstrike4 curve starstreak cornerjimmy jimmybubble "
            "blueribbon acedribbon masterbadge hat bubbles ball_",
    "interface": "ballback rglass plunger feverbars feverbarlites counter lprogressbar lptop lpbottom scorehilight oldball "
                 "fbfreeball backshadow rightprogressbar rpbtop ballomaskbl ballomaskbr ballomasktl ballomasktr buttoncover fblightup "
                 "fbpoints fbglow feverglow feverglow1 feverglow2 feverglow3",
    "luckyspin": "spinner arrow haton tripleon randomon extraon",
    "mainmenu": "mainmenu mmleft mmright mmtop mmbottom firelight flame1 flame2 flame3 flame4 steam window bicycle "
                "adventure solo duel challenge trophy_cup_menu_gold trophy_crown_menu_gold trophy_zen_menu_gold "
                "trophy_torch_menu_gold",
    "levelselect": "levelscreen levelscreenleft levelscreenright levelselector littlemaster backbutton nextbutton "
                   "mainmenubutton randombutton locked randomlevels tinyribbon tinyaced mastar",
    "trophy": "top topleft topright left right center bottom bottomleft bottomright bottompoint",
    "dialog": "brownbutton1 replaybutton",
    "ip": "ballotron fevermeter lwindow rwindow shooterorb shooter",
}
# the parts of the game's windows, saved with "dlg-" in front (engine/dialog.js)
WINDOW = ("dialogbox connector segment button3 blueframe masterstage masterstageprogbar stageprogress tip playbutton1 playwidget1")
# (columns, rows) of sheets whose mask is stored once ("alphagrid" in properties/resources.xml)
GRID = {"b": (1, 11), "blc": (11, 1), "brc": (11, 1), "l1": (11, 1), "l2": (11, 1), "r1": (11, 1), "r2": (11, 1),
        "tl1": (1, 11), "tl2": (1, 11), "tr1": (1, 11), "tr2": (1, 11), "tlc": (1, 11), "trc": (1, 11),
        "shooterbacks": (1, 11), "banners": (2, 11), "orbglow": (1, 11), "seams": (1, 11)}


# pictures that share one mask ("alphaimage" in properties/resources.xml)
MASK = {"coinheads": "coin_", "cointails": "coin_", "ball_": "ball_", "buttoncover": "button_", "rightprogressbar": "rightprogressbaralpha",
        "rpbtop": "rpbtopalpha", "replaybutton": "roundbutton_"}
# (columns, rows) of other sheets whose mask is stored once
REPEAT = {"rightprogressbar": (3, 1), "rpbtop": (3, 1), "replaybutton": (1, 2)}


def find(d, name, suffix=""):
    for ext in (".jp2", ".jpg", ".gif", ".png"):
        if name + suffix + ext in d:
            return Image.open(io.BytesIO(d[name + suffix + ext]))
    return None


def level(mask):
    """Mask as grey levels. The game reads the see-through colour of a GIF as nothing at all, whatever that colour is."""
    grey = mask.convert("L")
    if "transparency" in mask.info and mask.mode == "P":
        grey.paste(0, (0, 0), mask.point([255 if i == mask.info["transparency"] else 0 for i in range(256)], "L"))
    return grey


def picture(d, name, grid=(1, 1)):
    image, mask = find(d, name), find(d, name, "_")
    folder, _, file = name.rpartition("/")
    if file in MASK:
        mask = find(d, folder + "/" + MASK[file])
    if image is None and mask is None:
        raise SystemExit(f"main.pak has no image {name}")
    if image is None:                      # mask only: a white shape, or a black shadow
        image = Image.new("RGB", mask.size, "black" if name.endswith("shadow") else "white")
    grid = REPEAT.get(file, grid)
    image = image.convert("RGBA")
    if mask is not None:
        mask = level(mask)
        if mask.size != image.size:
            full = Image.new("L", image.size)
            for x in range(grid[0]):
                for y in range(grid[1]):
                    full.paste(mask, (x * mask.width, y * mask.height))
            mask = full
        image.putalpha(mask)
    return image


def faces(d):
    """The Masters in the round window, from characters.cfg: how many ways each looks, where the pupils sit, and the
    room they have (00450ea0). Gives the numbers for engine/master.js and saves three pictures of each Master:
    the face, a pupil, and the lids, which are the face again with holes where the eyes are."""
    out, text = [], re.sub(r"^\s*//[^\n]*", "", d["characters/characters.cfg"].decode("cp1252").replace("\r", ""), flags=re.M)
    for block in re.split(r"(?m)^Character\s", text)[1:]:
        image, eye, wait, back, pos, ways = None, None, 6, 50, [0, 0], []
        for key, value in re.findall(r"^\s*(\w+):[ \t]*(.*?)\s*$", block, re.M):
            if key == "Image":
                image, count = value.lower().split(",")
            elif key == "EyeImage":
                eye = value.lower()
            elif key == "Eyes":
                ways.append({"eyes": [int(v) for v in value.split(",")], "off": [0, 0]})
            elif key == "CharOff":
                ways[-1]["off"] = [int(v) for v in value.split(",")]
            elif key == "TweenSpeed":
                wait = int(value)
            elif key == "Pos":
                pos = [int(v) for v in value.split(",")]
        face = picture(d, "characters/" + image)
        lids, room = level(find(d, "characters/" + image, "mask_")), level(find(d, "characters/" + image, "mask2_"))
        w, h = face.width, face.height // int(count)
        for i, way in enumerate(ways):
            top = i * h
            way["eyes"] = [v - top if j % 2 and way["eyes"][j - 1] >= 0 else v for j, v in enumerate(way["eyes"])]
            hole = lids.crop((0, top, w, top + h)).point(lambda v: 255 if v < 255 else 0).getbbox()
            l, t, r, b = max(0, hole[0] - 1), max(0, hole[1] - 1), min(w, hole[2] + 1), min(h, hole[3] + 1)
            way["lids"] = [l, t, r - l, b - t]
            free = room.crop((0, top, w, top + h)).point(lambda v: 255 if v < 255 else 0)
            l, t, r, b = free.getbbox()
            free, dots = room.crop((l, top + t, r, top + b)), []
            for y in range(b - t):              # one row of the room: 1 for each dot a pupil may cover
                dots.append("".join("01"[free.getpixel((x, y)) < 100] for x in range(r - l)))
            way["room"] = [l, t, r - l, b - t, dots]
        n = len(out)
        face.save(OUT / "art" / f"face{n}.png")
        cut = face.copy()
        cut.putalpha(ImageChops.multiply(face.getchannel("A"), lids))
        cut.save(OUT / "art" / f"lids{n}.png")
        pupil = picture(d, "characters/" + eye)
        pupil.save(OUT / "art" / f"eye{n}.png")
        out.append({"w": w, "h": h, "eye": list(pupil.size), "pos": [400 + pos[0], 70 + pos[1]], "wait": wait, "back": back, "ways": ways})
    picture(d, "characters/yinyangeye").save(OUT / "art" / "yinyangeye.png")
    return out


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


def screens(d):
    """Thumbnails for the level pictures, plus the challenge pages and Master texts that the menus show."""
    for name in d:
        if name.startswith("levels/cached_thumbnails/"):
            find(d, name.rsplit(".", 1)[0]).convert("RGB").save(OUT / "art" / ("thumb-" + Path(name).stem + ".jpg"), quality=93)
    def text(file):
        return re.sub(r"/\*.*?\*/|^\s*//[^\n]*", "", d[file].decode("cp1252").replace("\r", ""), flags=re.S | re.M)
    plain = lambda s: s.replace("\\n", "\n")
    pages = []
    for title, body in re.findall(r'^Page\s+"([^"]*)"\s*\{(.*?)(?=^Page\s|\Z)', text("levels/trophy.cfg"), re.M | re.S):
        head = body.split("Trophy", 1)[0]
        field = lambda key, part: plain(next(iter(re.findall(rf'^\s*{key}:\s*"([^"]*)"', part, re.M)), ""))
        rows = [{"name": n, "id": next(iter(re.findall(r"^\s*Id:\s*(\d+)", b, re.M)), ""), "small": field("SmallDesc", b),
                 "desc": field("Desc", b), "levels": "".join(re.findall(r"^\s*Levels:[ \t]*(.*)", b, re.M)[:1]).replace(" ", "").strip('"').lower()}
                for n, b in re.findall(r'Trophy\s+"([^"]*)"\s*\{([^}]*)\}', body)]
        pages.append({"title": plain(title), "desc": field("Desc", head), "small": field("SmallDesc", head), "tasks": rows})
    return {"pages": pages}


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
    for name in WINDOW.split():
        picture(d, "images/dialog/" + name).save(OUT / "art" / ("dlg-" + name + ".png"))
    for n in range(1, 12):                               # the Masters as they stand in the end window of Adventure
        path = re.search(r'<Image id="CHARACTER_NEW%d"\s+path="([^"]+)"' % n, d["properties/resources.xml"].decode("cp1252"))[1]
        picture(d, "characters/" + path.lower().split("/")[-1]).save(OUT / "art" / ("chr-character-new%d.png" % n))
    sheet, mask = find(d, "images/dialog/purplebutton").convert("RGBA"), Image.new("L", (51, 153))
    for row in range(3):                                 # all three rows share the mask of one round button
        mask.paste(find(d, "images/dialog/roundbutton", "_").convert("L"), (0, 51 * row))
    sheet.putalpha(mask)
    sheet.save(OUT / "art" / "purplebutton.png")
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
    quoted = lambda s: re.findall(r'^\s*Tip:[ \t]*"(.*)"\s*$', s, re.M)
    masters = d["characters/characters.cfg"].decode("cp1252").replace("\r", "")
    tips = {"all": quoted(text.replace("\r", "")), "masters": [quoted(b) for b in re.split(r"(?m)^Character\s", masters)[1:]]}
    ace = {}
    for row in re.findall(r"^\s*Level:[ \t]*(.+)", text, re.M):
        a = next(csv.reader([row.strip()], skipinitialspace=True))
        if len(a) > 2:
            ace[a[0].lower()] = int(a[2])
    resources = d["properties/resources.xml"].decode("cp1252")
    volume = {p.lower(): float(v) for p, v in re.findall(r'<Sound [^>]*path="([^"]+)"[^>]*volume="([\d.]+)"', resources)}
    menu = screens(d)
    looks = faces(d)
    tunes, missing = music()
    (OUT / "boards.js").write_text(
        "window.boards=" + json.dumps(levels, separators=(",", ":")) + ";window.nightsBase=" + json.dumps(base, separators=(",", ":"))
        + ";window.nightsAce=" + json.dumps(ace) + ";window.nightsVolume=" + json.dumps(volume)
        + ";window.nightsTunes=" + json.dumps(tunes) + ";window.nightsMenu=" + json.dumps(menu, separators=(",", ":"))
        + ";window.nightsTips=" + json.dumps(tips, separators=(",", ":"))
        + ";window.nightsFaces=" + json.dumps(looks, separators=(",", ":")))
    print("Nights", len(levels), "boards,", sum("peg" in o for v in levels.values() for o in v), "pegs,", len(used), "level images,", len(ace), "Ace scores")
    if missing:
        print("  No board music:", ", ".join(missing), "are tracker files. Install a full ffmpeg build (one with libopenmpt) and run setup.py again.")


if __name__ == "__main__":
    main()
