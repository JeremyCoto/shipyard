#!/usr/bin/env bash
# Installs the Shipyard factory kit into a repository: the workflow, the gate script, the
# config, the runner and the agent prompts. Usage: ./install.sh <path-to-target-repo>
set -euo pipefail

KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${1:?usage: install.sh <path-to-target-repo>}"

if [ ! -d "$TARGET/.git" ]; then
  echo "error: $TARGET is not a git repository" >&2
  exit 1
fi

FILES=(
  .github/workflows/factory.yml
  factory/checks.sh
  factory/config.json
  factory/runner.mjs
  .factory/agents/intake.md
  .factory/agents/spec-writer.md
  .factory/agents/builder.md
  .factory/agents/reviewer-code.md
  .factory/agents/reviewer-security.md
  .factory/agents/reviewer-ux.md
  .factory/agents/reviewer-ui.md
  .factory/agents/approver.md
)

for file in "${FILES[@]}"; do
  mkdir -p "$TARGET/$(dirname "$file")"
  cp "$KIT/$file" "$TARGET/$file"
  echo "installed $file"
done
chmod +x "$TARGET/factory/checks.sh"

if ! grep -qx '.shipyard/' "$TARGET/.gitignore" 2>/dev/null; then
  echo '.shipyard/' >>"$TARGET/.gitignore"
  echo "added .shipyard/ to .gitignore"
fi

cat <<'NEXT'

Next steps:
  1. Review factory/config.json and factory/checks.sh for this repository, and exclude the
     generated factory/runner.mjs from your linter and formatter.
  2. Set the repository variable SHIPYARD_URL to the control plane's URL.
  3. Leave SHIPYARD_MODEL_CLIENT unset (simulated client, no cost) until you add the
     ANTHROPIC_API_KEY secret and set it to "claude".
  4. Install the Shipyard GitHub App on the repository and commit these files.
NEXT
