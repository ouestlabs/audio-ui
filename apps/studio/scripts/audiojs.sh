#!/usr/bin/env bash
# Builds audio.js's engine and elements (audiojs/audio, MIT) and puts them in public/audiojs, which git ignores: its
# <audio-sound> runs its engine in a Worker, which the page can only start from its own origin. Run it once, and again
# to take a newer audio.js: bun run audiojs:build [ref]
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --depth 1 ${1:+--branch "$1"} https://github.com/audiojs/audio.git "$work/audio"
cd "$work/audio"
npm install --no-audit --no-fund --ignore-scripts
node .site-build.js "$work/site"
rm -rf "$here/public/audiojs"
mkdir -p "$here/public/audiojs"
cd "$work/site"
cp -R elements repl assets fn logo deck.js core.js audio.js worker.js store.js cache.js plan.js parallel.js stats.js checkpoint.js batch.js "$here/public/audiojs/"
echo "audio.js is in public/audiojs ($(du -sh "$here/public/audiojs" | cut -f1))"
