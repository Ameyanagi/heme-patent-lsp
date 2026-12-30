#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
profile=$(mktemp -d)
cleanup_profile() {
  # The editor may finish a cache write just after the test host exits.
  local status=$?
  if ! rm -rf -- "$profile" 2>/dev/null; then
    rm -rf -- "$profile" || echo "Could not completely remove the test profile." >&2
  fi
  exit "$status"
}
trap cleanup_profile EXIT
export PATENT_TEST_SAMPLES="$profile/samples"
mkdir -p "$PATENT_TEST_SAMPLES/.vscode" "$profile/data/User" "$profile/driver" "$profile/extensions"
cp examples/dew.uspat examples/dew.jppat "$PATENT_TEST_SAMPLES/"
cat > "$profile/other.txt" <<'TEXT'
1. A lamp.
2. A lamp of claim 9.
【請求項１】灯。
【請求項２】請求項９に記載の灯。
TEXT
cp "$profile/other.txt" "$PATENT_TEST_SAMPLES/"
cat > "$profile/workspace-settings.json" <<'JSON'
{
  "heme-patent.serverPath": "/no-such-server",
  "heme-patent.command": "/no-such-command"
}
JSON
cp "$profile/workspace-settings.json" "$PATENT_TEST_SAMPLES/.vscode/settings.json"
# Leave editor, language and Unicode settings at their product defaults.
cat > "$profile/user-settings.json" <<'JSON'
{
  "chat.disableAIFeatures": true,
  "telemetry.telemetryLevel": "off",
  "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": "off",
  "security.workspace.trust.startupPrompt": "never",
  "update.mode": "none",
  "workbench.startupEditor": "none"
}
JSON
cp "$profile/user-settings.json" "$profile/data/User/settings.json"
export MESA_SHADER_CACHE_DISABLE=true
export XDG_CACHE_HOME="$profile/cache"
export XDG_STATE_HOME="$profile/state"
# A terminal launched by VS Code inherits CLI hooks. Keep this test in its
# own profile, and run the Electron executable so Xvfb lives until exit.
unset ELECTRON_RUN_AS_NODE VSCODE_IPC_HOOK_CLI VSCODE_PORTABLE
if ! editor=$(command -v -- "${VSCODE_BIN:-code}"); then
  echo "VS Code not found. Set VSCODE_BIN to the Linux executable or its bin/code launcher." >&2
  exit 1
fi
editor=$(readlink -f -- "$editor")
if [[ "$editor" == */bin/code && -x "${editor%/bin/code}/code" ]]; then
  editor="${editor%/bin/code}/code"
fi
cli=$editor
if [[ -x "$(dirname "$editor")/bin/code" ]]; then cli="$(dirname "$editor")/bin/code"; fi
profile_args=(--extensions-dir="$profile/extensions" --disable-telemetry)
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
  timeout 60s "${VSCODE_CLI:-$cli}" "${profile_args[@]}" --user-data-dir="$profile/data" \
    --install-extension "$PWD/dist/heme-patent-linux-x64.vsix" </dev/null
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
run_profile() {
  local start=$1 data="$profile/$1"
  mkdir -p "$data/User"
  cp "$profile/user-settings.json" "$data/User/settings.json"
  PATENT_TEST_START=$start timeout 90s xvfb-run -a "$editor" "${profile_args[@]}" \
    --user-data-dir="$data" --disable-gpu --skip-welcome --skip-release-notes \
    --extensionDevelopmentPath="$profile/driver" \
    --extensionTestsPath="$PWD/editors/vscode/test.cjs" \
    "$PATENT_TEST_SAMPLES" </dev/null 2>&1 | tee "$data/run.log"
  grep -Fq 'Heme Patent passed' "$data/run.log" || {
    echo "VS Code exited without the patent test result. Check VSCODE_BIN ($editor)." >&2
    exit 1
  }
  cmp "$data/User/settings.json" "$profile/user-settings.json"
  cmp "$PATENT_TEST_SAMPLES/.vscode/settings.json" "$profile/workspace-settings.json"
  cmp "$PATENT_TEST_SAMPLES/other.txt" "$profile/other.txt"
  cmp "$PATENT_TEST_SAMPLES/dew.uspat" examples/dew.uspat
  cmp "$PATENT_TEST_SAMPLES/dew.jppat" examples/dew.jppat
}

# Both the filename and example command should work from a cold start.
run_profile language
run_profile command
