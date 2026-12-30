#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/fetch.sh
mkdir -p editors/vscode/bin editors/vscode/examples
cp examples/dew.uspat examples/dew.jppat editors/vscode/examples/
blood build --frozen --release -o editors/vscode/bin/heme-patent-lsp
npm ci --prefix editors/vscode --no-audit --no-fund --ignore-scripts
