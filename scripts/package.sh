#!/usr/bin/env bash
# Build and package the Decky install zip: release/spindeckplus-<version>.zip
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
bun build/build.ts
rm -rf release/pkg && mkdir -p release/pkg/spindeck-plus/dist
cp dist/index.js release/pkg/spindeck-plus/dist/
cp plugin.json package.json main.py README.md LICENSE release/pkg/spindeck-plus/
(cd release/pkg && zip -qr "../spindeckplus-${VERSION}.zip" spindeck-plus)
rm -rf release/pkg
echo "release/spindeckplus-${VERSION}.zip"
