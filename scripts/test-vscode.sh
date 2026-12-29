#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT
export PATENT_TEST_SAMPLES="$profile/samples"
mkdir -p "$PATENT_TEST_SAMPLES/.vscode" "$profile/data/User" "$profile/driver" "$profile/extensions"
cp examples/dew.uspat examples/dew.jppat "$PATENT_TEST_SAMPLES/"
echo '1. This is outside the draft suffixes, even when assigned a draft language.' > "$PATENT_TEST_SAMPLES/other.txt"
cat > "$PATENT_TEST_SAMPLES/.vscode/settings.json" <<'JSON'
{
  "heme-patent.serverPath": "/no-such-server",
  "heme-patent.command": "/no-such-command"
}
JSON
cat > "$profile/data/User/settings.json" <<'JSON'
{
  "chat.disableAIFeatures": true,
  "telemetry.telemetryLevel": "off",
  "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": false,
  "security.workspace.trust.startupPrompt": "never",
  "update.mode": "none",
  "workbench.startupEditor": "none"
}
JSON
export MESA_SHADER_CACHE_DISABLE=true
export XDG_CACHE_HOME="$profile/cache"
export XDG_STATE_HOME="$profile/state"
code="${VSCODE_BIN:-code}"
profile_args=(--user-data-dir="$profile/data" --extensions-dir="$profile/extensions" --disable-telemetry)
# A development extension can bypass Restricted Mode. The test driver has
# only metadata; the actual client is a regular extension in a fresh profile.
cat > "$profile/driver/package.json" <<'JSON'
{
  "name": "heme-patent-test-host",
  "publisher": "heme-local",
  "version": "0.0.0",
  "engines": { "vscode": "^1.91.0" }
}
JSON
id=$(node -p "const pkg = require('./editors/vscode/package.json'); pkg.publisher + '.' + pkg.name")
if [[ "${1:-}" == --packaged ]]; then
  cli="$code"
  if [[ "$code" == */* && -x "$(dirname "$code")/bin/code" ]]; then cli="$(dirname "$code")/bin/code"; fi
  timeout 60s "$cli" "${profile_args[@]}" --install-extension "$PWD/dist/heme-patent-linux-x64.vsix"
  installed=("$profile/extensions/$id"-*)
  test "${#installed[@]}" -eq 1
  export PATENT_TEST_EXTENSION="${installed[0]}"
  test ! -e "$PATENT_TEST_EXTENSION/test.cjs"
  test ! -e "$PATENT_TEST_EXTENSION/node_modules/@vscode/vsce"
  export PATENT_TEST_FIRST=jppat
else
  ln -s "$PWD/editors/vscode" "$profile/extensions/$id"
  export PATENT_TEST_EXTENSION="$PWD/editors/vscode"
  export PATENT_TEST_FIRST=uspat
fi
test -x "$PATENT_TEST_EXTENSION/bin/heme-patent-lsp"
display=()
if [[ -z "${DISPLAY:-}" ]]; then
  display=(xvfb-run -a)
fi
timeout 90s "${display[@]}" "$code" "${profile_args[@]}" --disable-gpu \
  --skip-welcome --skip-release-notes \
  --extensionDevelopmentPath="$profile/driver" \
  --extensionTestsPath="$PWD/editors/vscode/test.cjs" \
  "$PATENT_TEST_SAMPLES" 2>&1 | tee "$profile/run.log"
grep -Fq 'Heme Patent passed' "$profile/run.log"
