"""Runs the browser game: the pages, your own game files, and the rooms for playing online.

    python server.py                 play on this PC, or on other devices in the house
    python server.py --port 9000     use another port
    python server.py --games PATH    where the Peggle folders are, if they are not found by themselves

Needs only Python 3.9 or newer. Your game files are sent to this PC and to devices on your own network. Anybody who
comes in over the internet is asked for their own copy instead.
"""
import argparse
import asyncio
import base64
import gzip
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import string
import struct
import sys
import time
import urllib.request
from urllib.parse import parse_qs, unquote, urlsplit
import webbrowser

HERE = Path(__file__).resolve().parent
GAMES = {"Deluxe": "Peggle Deluxe", "Nights": "Peggle Nights", "Extreme": "Peggle Extreme"}
PAGES = {"/": "index.html", "/index.html": "index.html", "/play.html": "play.html"}
OPEN_FOLDERS = ("play/",)
OPEN_FILES = {"style.css"}
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
         ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
         ".jpg": "image/jpeg", ".gif": "image/gif", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".ico": "image/x-icon"}
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
MAX_FRAME = 1 << 20
folders = {}


# ---- the installed games ----------------------------------------------------------------------------------------

def find_games(extra):
    roots = [Path(p) for p in (extra, os.environ.get("PEGGLE_INSTALL_ROOT")) if p]
    steam = [Path(r"C:\Program Files (x86)\Steam"), Path(r"C:\Program Files\Steam"), Path.home() / ".steam/steam",
             Path.home() / ".local/share/Steam"]
    if sys.platform == "win32":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as key:
                steam.insert(0, Path(winreg.QueryValueEx(key, "SteamPath")[0]))
        except OSError:
            pass
    for base in steam:
        try:
            text = (base / "steamapps/libraryfolders.vdf").read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        roots += [Path(p.replace("\\\\", "\\")) / "steamapps/common" for p in re.findall(r'"path"\s+"([^"]+)"', text)]
        roots.append(base / "steamapps/common")
    roots.append(HERE / "Games")
    for key, name in GAMES.items():
        for root in roots:
            if (root / name / "main.pak").is_file():
                folders[key] = root / name
                break


def game_files(key):
    """The files the game reads: its archive, music and level packs. Never the program itself."""
    base = folders[key]
    found = [base / "main.pak"]
    for folder, endings in (("music", {".mo3", ".ogg"}), ("levelpacks", {".pak"})):
        if (base / folder).is_dir():
            found += sorted(p for p in (base / folder).iterdir() if p.suffix.lower() in endings and p.is_file())
    return {p.relative_to(base).as_posix(): p for p in found}


TILES = {"Nights": "levels/bjorn4", "Extreme": "levels/cached_thumbnails/headcrab"}
tiles = {}


def tile(key):
    """A picture for the launcher, read from the player's own main.pak: (type, bytes) or None."""
    if key not in tiles:
        tiles[key] = None
        with open(folders[key] / "main.pak", "rb") as pak:
            unlock = bytes(i ^ 0xF7 for i in range(256))
            if pak.read(8).translate(unlock)[:4] != b"\xc0\x4a\xc0\xba":
                return None
            entries, offset = [], 0
            while (flag := pak.read(1).translate(unlock)) and not flag[0] & 0x80:
                name = pak.read(pak.read(1).translate(unlock)[0]).translate(unlock).decode("latin-1").lower().replace("\\", "/")
                size = struct.unpack("<I", pak.read(12).translate(unlock)[:4])[0]
                entries.append((name, offset, size))
                offset += size
            start = pak.tell()
            for name, at, size in entries:
                if name in (TILES.get(key, "") + ".jpg", TILES.get(key, "") + ".png"):
                    pak.seek(start + at)
                    tiles[key] = (TYPES[name[-4:]], pak.read(size).translate(unlock))
    return tiles[key]


# ---- rooms: the same line protocol as pp_lobbyd, over WebSockets --------------------------------------------------

class Room:
    def __init__(self, host, code, name, players, party, level, digest):
        self.host, self.code, self.name, self.players = host, code, name, players
        self.party, self.level, self.digest = party, level, digest
        self.token, self.joined = secrets.token_hex(16), 0


class Conn:
    def __init__(self, reader, writer, address, game):
        self.reader, self.writer, self.address, self.game = reader, writer, address, game
        self.role, self.code, self.peer, self.text, self.closed = "new", "", None, b"", False
        self.counted = False
        self.born = self.last = time.monotonic()

    def send(self, data):
        if self.closed:
            return
        if isinstance(data, str):
            data = data.encode("ascii", "replace")
        size = len(data)
        head = b"\x82" + (bytes([size]) if size < 126 else b"\x7e" + struct.pack(">H", size) if size < 65536
                          else b"\x7f" + struct.pack(">Q", size))
        self.writer.write(head + data)
        if self.writer.transport.get_write_buffer_size() > 4 * MAX_FRAME:
            self.writer.transport.abort()

    def close(self):
        if not self.closed:
            self.closed = True
            try:
                self.writer.write(b"\x88\x02\x03\xe8")
                self.writer.close()
            except (OSError, RuntimeError):
                pass


rooms, waiting, live = {}, {}, set()


def clean(text, limit):
    return "".join(c for c in text if c in string.ascii_letters + string.digits + "_-.'?!()&,")[:limit]


def refuse(conn, why):
    conn.send(f"ERR {why}\n")
    conn.close()


def command(conn, line):
    words = line.split(" ")
    what = words[0]
    fresh = conn.role == "new"
    if what == "HOST" and fresh and len(words) >= 6:
        name, players, party, level, digest = clean(words[1], 32), words[2], words[3], clean(words[4], 32), clean(words[5], 16)
        if not name or not level or not players.isdigit():
            return refuse(conn, "bad HOST")
        if len(rooms) >= 64:
            return refuse(conn, "lobby is full")
        if sum(r.host.address == conn.address for r in rooms.values()) >= 6:
            return refuse(conn, "too many rooms from your address")
        code = "".join(secrets.choice(ALPHABET) for _ in range(5))
        while code in rooms:
            code = "".join(secrets.choice(ALPHABET) for _ in range(5))
        room = rooms[code] = Room(conn, code, name, min(4, max(2, int(players))), party == "1", level, digest)
        conn.role, conn.code = "host", code
        conn.send(f"OK {code} {room.token}{' H' if words[6:7] == ['H'] else ''}\n")
        print(f"room {code} opened ({conn.game or 'desktop game'}, {room.players} players)", flush=True)
    elif what == "WATCH" and fresh and words[1:2] == ["H"]:
        conn.role = "watch"
        conn.send("OK H\n")
    elif what == "PING" and conn.role in ("host", "watch"):
        if len(words) == 2 and words[1].isdigit() and len(words[1]) <= 20:
            conn.send(f"PONG {words[1]}\n")
        else:
            refuse(conn, "bad PING")
    elif what == "LIST" and fresh:
        out = "".join(f"ROOM {r.code} {r.players} {r.joined + 1} {int(r.party)} {r.level} {r.digest} {r.name}\n" for r in rooms.values())
        conn.send(out + "END\n")
        conn.close()
    elif what == "JOIN" and fresh and len(words) >= 2:
        room = rooms.get(words[1])
        if not room:
            return refuse(conn, "no such room")
        if room.joined + sum(c.code == room.code for c in waiting.values()) >= room.players - 1:
            return refuse(conn, "room is full")
        number = secrets.randbelow(0xFFFFFFFF) + 1
        while number in waiting:
            number = secrets.randbelow(0xFFFFFFFF) + 1
        conn.role, conn.code = "waiting", room.code
        waiting[number] = conn
        room.host.send(f"INCOMING {number}\n")
    elif what == "ATTACH" and fresh and len(words) >= 4 and words[2].isdigit():
        room, guest = rooms.get(words[1]), waiting.get(int(words[2]))
        if not room or not guest or guest.code != room.code or not secrets.compare_digest(room.token, words[3]):
            return refuse(conn, "not allowed")
        del waiting[int(words[2])]
        conn.role = guest.role = "pipe"
        conn.code, conn.peer, guest.peer, conn.counted = room.code, guest, conn, True
        room.joined += 1
        conn.send("OK\n")
        guest.send("OK\n")
    else:
        refuse(conn, "unknown command")


def drop(conn):
    live.discard(conn)
    if conn.role == "host" and rooms.pop(conn.code, None):
        print(f"room {conn.code} closed", flush=True)
        for number, guest in list(waiting.items()):
            if guest.code == conn.code:
                del waiting[number]
                refuse(guest, "host left")
    elif conn.role == "waiting":
        for number, guest in list(waiting.items()):
            if guest is conn:
                del waiting[number]
    elif conn.role == "pipe" and conn.peer:
        room = rooms.get(conn.code)
        if room and (conn.counted or conn.peer.counted) and room.joined:
            room.joined -= 1
        peer, conn.peer = conn.peer, None
        peer.peer = None
        peer.close()
    conn.close()


async def frames(conn):
    """Each whole binary message; answers pings; ends when the other side closes."""
    message = b""
    while True:
        first, second = await conn.reader.readexactly(2)
        size = second & 127
        if size == 126:
            size = struct.unpack(">H", await conn.reader.readexactly(2))[0]
        elif size == 127:
            size = struct.unpack(">Q", await conn.reader.readexactly(8))[0]
        if not second & 128 or size + len(message) > MAX_FRAME:
            return
        mask = await conn.reader.readexactly(4)
        body = await conn.reader.readexactly(size)
        body = (int.from_bytes(body, "big") ^ int.from_bytes((mask * (size // 4 + 1))[:size], "big")).to_bytes(size, "big") if size else b""
        kind = first & 15
        if kind == 8:
            return
        if kind == 9 and size < 126:
            conn.writer.write(b"\x8a" + bytes([size]) + body)
        elif kind in (0, 2):
            message += body
            if first & 128:
                yield message
                message = b""
        elif kind != 10:
            return


async def lobby(reader, writer, headers, address, game):
    key = headers.get("sec-websocket-key", "")
    origin = headers.get("origin")
    if headers.get("upgrade", "").lower() != "websocket" or not key or (origin and urlsplit(origin).netloc != headers.get("host")):
        return reply(writer, 400, b"expected a WebSocket from this site")
    if len(live) >= 256 or sum(c.address == address for c in live) >= 48:
        return reply(writer, 503, b"too many connections")
    accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
    writer.write(f"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n".encode())
    conn = Conn(reader, writer, address, game)
    live.add(conn)
    try:
        async for data in frames(conn):
            conn.last = time.monotonic()
            if conn.role == "pipe":
                if conn.peer:
                    conn.peer.send(data)
                continue
            conn.text += data
            while b"\n" in conn.text and conn.role != "pipe" and not conn.closed:
                line, conn.text = conn.text.split(b"\n", 1)
                command(conn, line.decode("ascii", "replace").rstrip("\r"))
            if conn.role == "pipe" and conn.text and conn.peer:
                conn.peer.send(conn.text)
                conn.text = b""
            if conn.closed or len(conn.text) > 4096:
                break
    except (asyncio.IncompleteReadError, ConnectionError, OSError):
        pass
    finally:
        drop(conn)


async def sweep():
    while True:
        await asyncio.sleep(5)
        now = time.monotonic()
        for conn in list(live):
            quiet = now - conn.last
            if (conn.role in ("new", "waiting") and now - conn.born > 15) or (conn.role in ("host", "watch") and quiet > 90):
                drop(conn)
            elif conn.role == "pipe" and quiet > 30:
                conn.writer.write(b"\x89\x00")


# ---- pages and files --------------------------------------------------------------------------------------------

def reply(writer, status, body, kind="text/plain; charset=utf-8", extra=()):
    names = {200: "OK", 304: "Not Modified", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 503: "Service Unavailable"}
    head = [f"HTTP/1.1 {status} {names[status]}", f"Content-Type: {kind}", f"Content-Length: {len(body)}", "X-Content-Type-Options: nosniff", *extra]
    writer.write("\r\n".join(head).encode() + b"\r\n\r\n" + body)


def at_home(writer, headers):
    """True for this PC and the local network. A request passed on by a tunnel or proxy is from outside."""
    if any(h in headers for h in ("cf-connecting-ip", "x-forwarded-for", "x-real-ip", "forwarded", "cdn-loop")):
        return False
    try:
        address = ipaddress.ip_address(writer.get_extra_info("peername")[0].split("%")[0])
    except (TypeError, ValueError):
        return False
    address = getattr(address, "ipv4_mapped", None) or address
    return address.is_loopback or address.is_private or address.is_link_local


packed = {}


def send_file(writer, headers, path, method, private=False):
    stat = path.stat()
    tag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
    cache = "Cache-Control: private, no-cache" if private else "Cache-Control: no-cache"
    if headers.get("if-none-match") == tag:
        return reply(writer, 304, b"", extra=[f"ETag: {tag}", cache])
    kind = TYPES.get(path.suffix.lower(), "application/octet-stream")
    extra = [f"ETag: {tag}", cache]
    body = path.read_bytes()
    if path.suffix in (".wasm", ".js") and stat.st_size > 50000 and "gzip" in headers.get("accept-encoding", ""):
        if packed.get(path, (None,))[0] != tag:
            packed[path] = (tag, gzip.compress(body, 6))
        body = packed[path][1]
        extra += ["Content-Encoding: gzip", "Vary: Accept-Encoding"]
    reply(writer, 200, b"" if method == "HEAD" else body, kind, extra)


def route(writer, headers, method, target):
    parts = urlsplit(target)
    path = unquote(parts.path)
    if path == "/gamefiles":
        home = at_home(writer, headers)
        listed = {key: {n: p.stat().st_size for n, p in game_files(key).items()} for key in folders} if home else {}
        return reply(writer, 200, json.dumps({"home": home, "games": listed}).encode(), "application/json", ["Cache-Control: no-store"])
    if path.startswith("/gamefiles/"):
        key, _, name = path[11:].partition("/")
        if not at_home(writer, headers):
            return reply(writer, 403, b"these files are only for the owner's own devices")
        file = game_files(key).get(name) if key in folders else None
        return send_file(writer, headers, file, method, True) if file else reply(writer, 404, b"not found")
    if path.startswith("/tile/"):
        key = path[6:].split(".")[0]
        picture = tile(key) if key in folders and at_home(writer, headers) else None
        return reply(writer, 200, picture[1], picture[0], ["Cache-Control: private, max-age=3600"]) if picture else reply(writer, 404, b"no picture")
    if path.startswith("/room/"):
        room = rooms.get(path[6:].upper())
        told = {"open": bool(room)}
        if room:
            told.update(game=room.host.game, party=room.party, players=room.players, joined=room.joined + 1)
        return reply(writer, 200, json.dumps(told).encode(), "application/json", ["Cache-Control: no-store"])
    if re.fullmatch(rf"/[{ALPHABET}{ALPHABET.lower()}]{{5}}/?", path):
        return send_file(writer, headers, HERE / "play.html", method)
    name = PAGES.get(path, path[1:])
    file = (HERE / name).resolve()
    if ".." in name or "\\" in name or ":" in name:
        return reply(writer, 404, b"not found")
    allowed = name in PAGES.values() or name in OPEN_FILES or name.startswith(OPEN_FOLDERS)
    if not allowed or not file.is_relative_to(HERE) or not file.is_file():
        return reply(writer, 404, b"not found")
    return send_file(writer, headers, file, method)


async def serve(reader, writer):
    try:
        while True:
            head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 60)
            lines = head.decode("latin-1").split("\r\n")
            method, target, _ = lines[0].split(" ", 2)
            headers = {k.strip().lower(): v.strip() for k, _, v in (line.partition(":") for line in lines[1:] if line)}
            if method not in ("GET", "HEAD") or "content-length" in headers or "transfer-encoding" in headers:
                reply(writer, 405, b"not allowed")
                break
            if urlsplit(target).path == "/lobby":
                game = parse_qs(urlsplit(target).query).get("game", [""])[0]
                address = headers.get("cf-connecting-ip") or str(writer.get_extra_info("peername")[0])
                return await lobby(reader, writer, headers, address, game if game in GAMES else "")
            route(writer, headers, method, target)
            await writer.drain()
            if headers.get("connection", "").lower() == "close":
                break
    except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError, ConnectionError, OSError, ValueError):
        pass
    finally:
        writer.close()


def already_running(port):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/gamefiles", timeout=3) as answer:
            return "games" in json.load(answer)
    except (OSError, ValueError):
        return False


async def main():
    parser = argparse.ArgumentParser(description="Peggle in the browser")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--games", help="folder that holds the Peggle folders")
    parser.add_argument("--no-open", action="store_true", help="do not open the browser")
    options = parser.parse_args()
    find_games(options.games)
    for port in range(options.port, options.port + 10):
        try:
            server = await asyncio.start_server(serve, None, port, limit=65536)
            break
        except OSError:
            if already_running(port):  # always the same address, because browsers keep saves for each address
                print(f"Peggle is already running at http://localhost:{port}")
                if not options.no_open:
                    webbrowser.open(f"http://localhost:{port}")
                return
            print(f"Port {port} is in use by something else, trying the next one. Saves made at another port will not show up here.")
    else:
        sys.exit("No free port. Choose one with --port.")
    options.port = port
    for key, name in GAMES.items():
        print(f"{name}: {folders.get(key, 'not found')}")
    print(f"\nPlay at http://localhost:{options.port}   (close this window to stop)", flush=True)
    if not options.no_open:
        webbrowser.open(f"http://localhost:{options.port}")
    sweeper = asyncio.create_task(sweep())
    async with server:
        await server.serve_forever()
    sweeper.cancel()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
