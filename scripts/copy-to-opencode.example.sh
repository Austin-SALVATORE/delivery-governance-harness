#!/usr/bin/env bash
#
# copy-to-opencode.example.sh
# ---------------------------------------------------------------------------
# Delivery Governance Harness — example helper to install the framework's
# Skills into an OpenCode workspace.
#
# This is an EXAMPLE. It is intentionally non-destructive and prints what it
# would do. Copy it, adjust the paths for your environment, and remove the
# DRY_RUN guard when you are ready.
#
# The framework is NOT coupled to OpenCode — this script simply copies the
# portable Skill + knowledge + shared assets into a target workspace so an
# OpenCode (or any MCP-capable) runtime can discover them. The same approach
# works for any agent runtime that loads skills from a directory.
# ---------------------------------------------------------------------------

set -euo pipefail

# Resolve the repository root (this script lives in <root>/scripts/).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

# ---------------------------------------------------------------------------
# Configuration — EDIT THESE for your environment.
# ---------------------------------------------------------------------------

# Target OpenCode workspace (where skills are discovered).
# Example default; override with: TARGET_DIR=/path/to/workspace ./copy-to-opencode.example.sh
TARGET_DIR="${TARGET_DIR:-$HOME/.opencode/delivery-governance-harness}"

# Set DRY_RUN=0 to actually copy. Default is 1 (preview only).
DRY_RUN="${DRY_RUN:-1}"

# Assets to install (portable, read-only governance content).
ASSETS=(
  "skills"
  "knowledge"
  "shared"
  "docs"
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

log()  { printf '[copy-to-opencode] %s\n' "$*"; }
run()  {
  if [[ "${DRY_RUN}" == "1" ]]; then
    log "DRY RUN: $*"
  else
    log "RUN: $*"
    eval "$@"
  fi
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

log "Repository root : ${REPO_ROOT}"
log "Target workspace: ${TARGET_DIR}"
log "Dry run         : ${DRY_RUN} (set DRY_RUN=0 to copy for real)"
echo

# Validate examples before installing — never ship invalid intermediate models.
if command -v node >/dev/null 2>&1; then
  log "Validating example JSON against schemas..."
  if [[ "${DRY_RUN}" == "1" ]]; then
    log "DRY RUN: node \"${REPO_ROOT}/scripts/validate-json-examples.js\""
  else
    node "${REPO_ROOT}/scripts/validate-json-examples.js"
  fi
else
  log "WARNING: node not found — skipping example validation."
fi
echo

run "mkdir -p \"${TARGET_DIR}\""

for asset in "${ASSETS[@]}"; do
  src="${REPO_ROOT}/${asset}"
  if [[ -e "${src}" ]]; then
    run "cp -R \"${src}\" \"${TARGET_DIR}/\""
  else
    log "SKIP (not found): ${src}"
  fi
done

echo
log "Done. Point your OpenCode (or MCP-capable) runtime at: ${TARGET_DIR}"
log "Remember: Skills are READ-ONLY by default. Enable write-back only with explicit opt-in."
