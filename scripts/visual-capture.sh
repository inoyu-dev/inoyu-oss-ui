#!/usr/bin/env bash
# Capture OSS UI screenshots and usage videos for e2e and visual review.
#
#   ./scripts/visual-capture.sh
#   VISUAL_BASE_URL=http://localhost:3134 ./scripts/visual-capture.sh
#   ./scripts/visual-capture.sh --screens-only
#   ./scripts/visual-capture.sh --demos-only
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export VISUAL_BASE_URL="${VISUAL_BASE_URL:-${PLAYWRIGHT_BASE_URL:-http://localhost:3131}}"
PROJECTS="setup screens demos"

for arg in "$@"; do
  case "$arg" in
    --screens-only) PROJECTS="setup screens" ;;
    --demos-only) PROJECTS="setup demos" ;;
    --help|-h)
      sed -n '2,8p' "$0"
      exit 0
      ;;
  esac
done

echo "OSS visual capture against ${VISUAL_BASE_URL}"
PROJECT_ARGS=()
for project in $PROJECTS; do
  PROJECT_ARGS+=(--project="$project")
done

npx playwright test --config playwright.config.visual.ts "${PROJECT_ARGS[@]}"

echo "Gallery: ${ROOT}/visual-assets/gallery.html"
echo "Manifest: ${ROOT}/visual-assets/manifest.json"
