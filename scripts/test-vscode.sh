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
  timeout 60s "${VSCODE_CLI:-$cli}" "${profile_args[@]}" --install-extension "$PWD/dist/heme-patent-linux-x64.vsix" </dev/null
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
timeout 90s "${display[@]}" "$editor" "${profile_args[@]}" --disable-gpu \
  --skip-welcome --skip-release-notes \
  --extensionDevelopmentPath="$profile/driver" \
  --extensionTestsPath="$PWD/editors/vscode/test.cjs" \
  "$PATENT_TEST_SAMPLES" </dev/null 2>&1 | tee "$profile/run.log"
grep -Fq 'Heme Patent passed' "$profile/run.log" || {
  echo "VS Code exited without the patent test result. Check VSCODE_BIN ($editor)." >&2
  exit 1
}
