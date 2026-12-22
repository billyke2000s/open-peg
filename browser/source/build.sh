#!/bin/sh
# Rebuilds play/peggle.js and play/peggle.wasm. Needs Emscripten 4.0.9 with Binaryen 132, CMake, Ninja and git.
# DEPS is a folder holding the unpacked sources as sdl, openjpeg, ogg, vorbis, lua (the C files directly in it) and openmpt.
set -e
here=$(cd "$(dirname "$0")" && pwd)
: "${DEPS:?set DEPS to the folder with the library sources}"
work=${WORK:-$here/work}
git clone https://github.com/mattsumi/peggleport "$work/peggleport"
git -C "$work/peggleport" checkout c4a343f
git -C "$work/peggleport" apply "$here/browser.patch"
emcmake cmake -S "$work/peggleport/web" -B "$work/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DDEPS="$DEPS"
cmake --build "$work/build"
find "$work/build" -name 'peggle.js' -o -name 'peggle.wasm' | while read -r f; do cp "$f" "$here/../play/"; done
