#!/usr/bin/env bash
# The gate: the same checks the repo's CI runs. Deterministic, non-interactive, never fixes.
set -euo pipefail

pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
