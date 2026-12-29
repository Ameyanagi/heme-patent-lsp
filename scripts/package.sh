#!/usr/bin/env bash
# Build locally. No publishing, signing, or global installation.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo 'This package includes a native Linux x64 server. Build on Linux x86_64.' >&2
  exit 1
fi
scripts/build.sh
mkdir -p dist
archive="$PWD/dist/heme-patent-linux-x64.vsix"
(
  cd editors/vscode
  node_modules/.bin/vsce package --target linux-x64 --skip-license --out "$archive"
)
unzip -p "$archive" extension/bin/heme-patent-lsp | cmp - editors/vscode/bin/heme-patent-lsp
unzip -p "$archive" extension/extension.cjs | cmp - editors/vscode/extension.cjs
unzip -p "$archive" extension/node_modules/vscode-languageclient/package.json >/dev/null
