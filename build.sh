#!/usr/bin/env bash
set -euo pipefail

mkdir -p dist

echo "Building openpay-cli for linux-x64..."
bun build --compile --target=bun-linux-x64 --minify --external proxy-agent --outfile=dist/openpay-cli-linux-x64 ./cli.js

echo "Building openpay-cli for darwin-arm64..."
bun build --compile --target=bun-darwin-arm64 --minify --external proxy-agent --outfile=dist/openpay-cli-darwin-arm64 ./cli.js

echo "Building openpay-cli for darwin-x64..."
bun build --compile --target=bun-darwin-x64 --minify --external proxy-agent --outfile=dist/openpay-cli-darwin-x64 ./cli.js

echo "Done. Binaries in dist/:"
ls -lh dist/
