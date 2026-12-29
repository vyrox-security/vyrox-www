#!/usr/bin/env bash
# Builds the "How it works" video on vyrox.dev from the real console. See README.md.
#
#   ./build.sh setup     install everything locally (npm, uv venv, the voice model, Chrome)
#   ./build.sh all       footage, voice, compose, render, web: the whole cut, start to finish
#
# One step at a time: footage, voice, compose, render, web (and test).
#   footage  screenshots of the console in mock mode (start it first:
#            NEXT_PUBLIC_MOCK=1 npm run dev -w apps/console in vyrox-console)
#   voice    Kokoro reads script.md, offline, with word timestamps
#   compose  shots, captions, chapters and the audio mix -> build/project/
#   render   HyperFrames -> renders/how-it-works.mp4, then tools/check.py
#   web      the small copy, poster and chapters the site serves -> ../public/demo/
# The console URL comes from $CONSOLE_URL (default http://localhost:5174).
set -euo pipefail

cd "$(dirname "$(readlink -f "$0")")"

# HyperFrames ships PostHog telemetry and a background self-updater, both on by default.
# This build never sends anything, so both stay off for every command below.
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_NO_AUTO_INSTALL=1
# Kokoro's weights are fetched once by `setup`; after that the voice runs offline.
export HF_HUB_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1

PY=.venv/bin/python
HYPERFRAMES=(npx --no-install hyperframes)
NAME=how-it-works
WEB=../public/demo

die() { echo "build.sh: $*" >&2; exit 1; }
step() { printf '\n== %s\n' "$*"; }

need() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null || die "$tool is not installed"
  done
}

setup() {
  step "setup"
  need node npm npx uv ffmpeg ffprobe
  local node_major
  node_major=$(node -p 'process.versions.node.split(".")[0]')
  (( node_major >= 22 )) || die "HyperFrames needs Node 22 or newer (found $(node -v))"

  npm ci --no-audit --no-fund
  [[ -x $PY ]] || uv venv --python 3.12 .venv
  # I install the lock, not requirements.txt: kokoro leaves most of its deps unpinned, and
  # sync makes the venv match the lock exactly. The lock's --extra-index-url brings in the
  # CPU torch index; best-match lets numpy and friends still come from PyPI.
  uv pip sync --python "$PY" --index-strategy unsafe-best-match requirements-lock.txt

  # The voice model (Apache-2.0) and the one voice I use, into ~/.cache/huggingface.
  HF_HUB_OFFLINE=0 "$PY" -c 'from huggingface_hub import hf_hub_download as get
for f in ("config.json", "kokoro-v1_0.pth", "voices/af_heart.pt"): get("hexgrad/Kokoro-82M", f)'
  # HyperFrames renders with its pinned Chrome Headless Shell (into ~/.cache/hyperframes);
  # tools/footage.mjs drives the same browser, so the screenshots and the render agree.
  "${HYPERFRAMES[@]}" browser ensure
}

footage() {
  step "footage (console at ${CONSOLE_URL:-http://localhost:5174}, 2x)"
  node tools/footage.mjs
}

voice() {
  step "voice (Kokoro, af_heart, offline)"
  "$PY" tools/voice.py 2> >(grep -v -iE 'warn|deprecat' >&2)
}

compose() {
  step "compose (shots, captions, chapters, audio mix)"
  "$PY" tools/compose.py
  "${HYPERFRAMES[@]}" lint build/project
}

render() {
  step "render -> renders/$NAME.mp4"
  mkdir -p renders
  # The renderer logs every browser step even with --quiet; keep that in a file and show
  # only its closing summary, or the whole log if it fails.
  local log="build/render.log"
  if ! "${HYPERFRAMES[@]}" render build/project --output "renders/$NAME.mp4" --fps 30 --quality looks >"$log" 2>&1; then
    cat "$log" >&2
    die "render failed (log: $log)"
  fi
  grep -E '^ +[0-9.]+ MB|capture ·' "$log" || true
  "$PY" tools/check.py "renders/$NAME.mp4"
}

web() {
  step "web copy -> $WEB/"
  [[ -f renders/$NAME.mp4 ]] || die "no renders/$NAME.mp4; run ./build.sh render first"
  mkdir -p "$WEB"
  # The master is ~1080p "looks" quality; the site gets a smaller H.264 with the moov atom
  # up front, so the browser can start playing before the whole file arrives.
  ffmpeg -v error -y -i "renders/$NAME.mp4" -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p \
    -movflags +faststart -c:a aac -b:a 96k "$WEB/$NAME.mp4"
  # The poster is the title card. Every console frame has a caption burned in, and half a
  # sentence makes a strange still; the title card is also the first frame, so autoplay
  # starts without a jump.
  local at
  at=$("$PY" -c 'import json; print(json.load(open("build/project/review.json"))["intro"])')
  ffmpeg -v error -y -ss "$at" -i "renders/$NAME.mp4" -frames:v 1 -vf scale=1600:-2 -c:v libwebp -quality 82 "$WEB/poster.webp"
  cp build/project/chapters.json "$WEB/chapters.json"
  cp build/project/chapters.json ../src/lib/chapters.json
  local size
  size=$(stat -c %s "$WEB/$NAME.mp4")
  (( size < 6 * 1024 * 1024 )) || die "$WEB/$NAME.mp4 is $((size / 1024)) KB; the page budget is 6 MB"
  echo "  $WEB/$NAME.mp4 $((size / 1024)) KB, poster at ${at}s, $(wc -c <"$WEB/chapters.json") B of chapters"
}

all() {
  footage
  voice
  compose
  render
  web
}

selftest() {
  step "self-checks"
  "$PY" tools/script.py
  "$PY" tools/audio.py
  "$PY" tools/voice.py --selftest
  node --check composition/main.js
  node --check tools/footage.mjs
  if command -v shellcheck >/dev/null; then shellcheck build.sh; fi
  echo "all self-checks pass"
}

usage() {
  sed -n '2,/^set /{s/^# \{0,1\}//p}' "$0" | sed '$d'
  exit "${1:-0}"
}

(( $# == 1 )) || usage 1
case $1 in
  setup) setup ;;
  footage) footage ;;
  voice) voice ;;
  compose) compose ;;
  render) render ;;
  web) web ;;
  all) all ;;
  test) selftest ;;
  -h | --help | help) usage ;;
  *) die "unknown command $1 (try --help)" ;;
esac
