#!/usr/bin/env bash
# Downloads the helper programs that go inside the app (macOS, Apple silicon):
#  - yt-dlp_macos: reads the video page and downloads the streams
#  - deno: JavaScript runtime yt-dlp needs for YouTube
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p bin
curl -fL --retry 4 -o bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos
chmod +x bin/yt-dlp
curl -fL --retry 4 -o /tmp/deno.zip https://github.com/denoland/deno/releases/latest/download/deno-aarch64-apple-darwin.zip
unzip -o /tmp/deno.zip -d bin
chmod +x bin/deno
ls -la bin
