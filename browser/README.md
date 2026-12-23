# Peggle in the browser

Peggle Deluxe, Nights and Extreme running in a web page. The game engine is [PegglePort](https://github.com/mattsumi/peggleport) by mattsumi (MIT), commit `c4a343f`, compiled to WebAssembly. No game data is included: it uses your own installed copy.

## Play

Double-click `Play Peggle.bat` (needs Python 3.9 or newer), or run `python server.py`. It finds your Steam copies and opens the launcher at `http://localhost:8000`.

## Invite a mate

In the game: **Online → Create Room → Open Room**. The page shows a link made of the site address and the game code, such as `https://your-site/63PMB`. Opening it puts them straight in your room. Duel is two players, Peg Party three or four.

- A `localhost` link only works on your own PC. In your house, open the game by your PC's network address, for example `http://192.168.1.20:8000`, and links will use that.
- For mates elsewhere, `server.py` has to be reachable from the internet at your own HTTPS address, for example through a tunnel or reverse proxy that passes WebSockets.
- Mates outside your network choose their own Peggle folder once. Your files are only sent to your PC and your own network. The server recognises outside visitors by their address or by the usual proxy headers (`X-Forwarded-For`, `CF-Connecting-IP`), so a reverse proxy must send one of those.

## Differences from desktop PegglePort

- Added from the original game's code: the moving ball tube, the level title and pegs popping in, points x pegs totals, turn and last-ball messages, "No Orange" text, the Duel turn light, help tips, the computer using its flippers, trophy room trophies and glints, credits confetti, stepping through a level's shots in Instant Replay, and editor autosaves.
- Game rules and artwork are PegglePort's own. Two faults in its online matches (`c4a343f`) are fixed here: the launcher was pulled back to the middle while aiming (`src/online/online_match.cpp`), and Zen Shot never started (`src/match.cpp`).
- Sound is played through the browser's audio clock, and tunes are unpacked once when the game starts.
- Not possible in a browser: native (non-Lua) mods, mods that use the network, converting PS3 artwork, Discord and Steam features, and finding games on the local network without a room code.
- The level in progress is saved every two seconds, because a closed tab gives no warning. Full screen switches as soon as it is ticked. Vertical Sync and the PS3 pack are not shown.
- On a touch screen, a real text field lies over the game's own text boxes (player name, room code, replay name), because a phone only opens its keyboard for one.
- On a touch screen: drag to aim, the arrow buttons fine-tune the aim (hold to keep turning), FIRE shoots where it points, and a quick tap clicks (on the board that shoots where you tap, as a mouse click does).
- Saves, mods and replays are kept by the browser for that site address. Clearing the site's data deletes them. Mods and replays can be downloaded from their **Open Folder** window.

## What was checked

- 1,300 whole games, covering every level of the three editions with ten seeds each, ended with the same state in the WebAssembly engine and in PegglePort built natively from the same source.
- Sound was measured (gaps and freezes), not listened to.
- Play-tested in Chromium only. Not tested: Firefox, Safari, a real phone, or a match over the real internet.

## Building

`source/browser.patch` applies to PegglePort `c4a343f`; `source/build.sh` shows the steps. Built with Emscripten 4.0.9 and Binaryen 132, SDL 3.2.24, OpenJPEG 2.5.3, libogg 1.3.5, libvorbis 1.3.7, Lua 5.4.8 and libopenmpt 0.8.10.

PegglePort's licence is in `LICENSE`; the libraries' licences are in `THIRD_PARTY.md`.
