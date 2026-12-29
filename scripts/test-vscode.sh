#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT
extension="$PWD/editors/vscode"
if [[ "${1:-}" == --packaged ]]; then
  unzip -q dist/heme-patent-linux-x64.vsix -d "$profile/unpacked"
  extension="$profile/unpacked/extension"
  test -x "$extension/bin/heme-patent-lsp"
  test ! -e "$extension/test.cjs"
  test ! -e "$extension/node_modules/@vscode/vsce"
fi
export PATENT_TEST_SAMPLES="$profile/samples"
mkdir -p "$PATENT_TEST_SAMPLES" "$profile/data/User"
cp examples/dew.uspat examples/dew.jppat "$PATENT_TEST_SAMPLES/"
cat > "$profile/data/User/settings.json" <<'JSON'
{
  "chat.disableAIFeatures": true,
  "telemetry.telemetryLevel": "off",
  "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": false,
  "update.mode": "none",
  "workbench.startupEditor": "none"
}
JSON
export MESA_SHADER_CACHE_DISABLE=true
export XDG_CACHE_HOME="$profile/cache"
export XDG_STATE_HOME="$profile/state"
display=()
if [[ -z "${DISPLAY:-}" ]]; then
  display=(xvfb-run -a)
fi
timeout 90s "${display[@]}" "${VSCODE_BIN:-code}" \
  --user-data-dir="$profile/data" --extensions-dir="$profile/extensions" \
  --disable-extensions --disable-telemetry --disable-gpu \
  --skip-welcome --skip-release-notes \
  --extensionDevelopmentPath="$extension" \
  --extensionTestsPath="$PWD/editors/vscode/test.cjs" 2>&1 | tee "$profile/run.log"
grep -Fq 'Heme Patent passed' "$profile/run.log"
