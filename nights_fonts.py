"""Read the bitmap fonts of the installed Peggle Nights: a small command language plus one picture for each layer.

Only what the Nights engine draws with is kept. nights_data.py calls this and writes Nights/fonts.js.
"""
import re

# name used by the engine -> (file, tag that picks extra layers), from properties/resources.xml
FONTS = {
    "score": ("overload18", ""), "label": ("overload11", ""), "balls": ("overload32", ""), "turns": ("overload10", "outline"),
    "small": ("overload12", "outline"), "text": ("overload16", "outline"), "big": ("overload24", "outline"),
    "warm": ("overload24", "font2"), "bonk": ("bonk60", ""),
    "title": ("overload24", "font1"), "name": ("overload16", "outline2"), "plain": ("neosansmedium12", "outline"), "plainb": ("neosansmedium12", ""),
    "mono": ("ocraextended9fat", ""), "mono12": ("overloadmono12", ""), "tiny": ("overload10", "outline"), "new": ("newlevels", ""), "button": ("button12", ""), "level": ("level up font", ""),
}
TOKEN = re.compile(r"\s*(?:#[^\n]*\n\s*)*('(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|[(),;]|[^\s(),;'\"]+)")


def commands(text):
    """Split into commands. A list becomes a Python list, a quoted string a one-item tuple."""
    out, stack = [], [[]]
    for m in TOKEN.finditer(text):
        t = m.group(1)
        if t == ";":
            out.append(stack[0])
            stack = [[]]
        elif t == "(":
            stack.append([])
        elif t == ")":
            done = stack.pop()
            stack[-1].append(done)
        elif t != ",":
            stack[-1].append((re.sub(r"\\(.)", r"\1", t[1:-1]),) if t[0] in "'\"" else t)
    return [c for c in out if c]


def parse(text, tag):
    names, layers, chars = {}, {}, {}

    def value(v):
        if isinstance(v, list):
            return [value(x) for x in v]
        if isinstance(v, tuple):
            return v[0]
        if v in names:
            return names[v]
        try:
            return float(v) if "." in v else int(v)
        except ValueError:
            return v
    for c in commands(text):
        key, a = c[0].lower(), c[1:]
        if key == "define":
            names[a[0]] = value(a[1])
        elif key == "setcharmap":
            chars.update(zip(value(a[0]), value(a[1])))
        elif key == "createlayer":
            layers[a[0]] = {"tags": [], "order": 0, "mult": [1, 1, 1, 1], "add": [0, 0, 0, 0], "offset": [0, 0], "ascent": 0, "height": 0,
                            "space": 0, "pad": 0, "gap": 0, "width": {}, "rect": {}, "shift": {}, "kern": {}}
        elif key == "createlayerfrom":
            layers[a[0]] = {k: (dict(v) if isinstance(v, dict) else list(v) if isinstance(v, list) else v) for k, v in layers[a[1]].items()}
        elif key.startswith("layer") and a[0] in layers:
            q, v = layers[a[0]], [value(x) for x in a[1:]]
            kind = key[5:]
            if kind == "setimage":
                q["image"] = v[0]
            elif kind == "setcharwidths":
                q["width"].update(zip(v[0], v[1]))
            elif kind == "setimagemap":
                q["rect"].update(zip(v[0], v[1]))
                q["height"] = max(r[3] + q["shift"].get(c, [0, 0])[1] for c, r in q["rect"].items())   # 00520ec2, with the offsets known so far
            elif kind == "setcharoffsets":
                q["shift"].update(zip(v[0], v[1]))
            elif kind == "setkerningpairs":
                q["kern"].update(zip(v[0], v[1]))
            elif kind == "requiretags":
                q["tags"] = [t.lower() for t in v[0]]
            else:
                name = {"setascent": "ascent", "setoffset": "offset", "setcolormult": "mult", "setcoloradd": "add",
                        "setbaseorder": "order", "setspacing": "space", "setascentpadding": "pad", "setlinespacingoffset": "gap", "setheight": "fixed"}.get(kind)
                if name:
                    q[name] = v[0]
    use = [q for q in layers.values() if all(t == tag for t in q.pop("tags"))]
    return {"map": chars, "layers": sorted(use, key=lambda q: q["order"])}


def load(d, picture, folder):
    out, saved = {}, set()
    for name, (file, tag) in FONTS.items():
        f = parse(d[f"fonts/{file}.txt"].decode("cp1252"), tag)
        for q in f["layers"]:
            source, art = q["image"].lower(), "font-" + re.sub(r"\W+", "-", q["image"].lower())
            if art not in saved:
                front = any(f"fonts/_{source}{e}" in d for e in (".gif", ".png"))
                if front:                  # some masks are marked by a leading instead of a trailing underscore
                    d = {**d, **{f"fonts/{source}_{e}": d[f"fonts/_{source}{e}"] for e in (".gif", ".png") if f"fonts/_{source}{e}" in d}}
                picture(d, "fonts/" + source).save(folder / (art + ".png"))
                saved.add(art)
            q["image"] = art
            for k in ("rect", "shift"):
                q[k] = {c: v for c, v in q[k].items() if any(v)}
        out[name] = f
    return out
