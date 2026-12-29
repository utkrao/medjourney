#!/bin/sh
# MedJourney local gate (WP-01; Sprint-1/engineering/05-build-plan.md §3).
# Network-free, Node built-ins only. Every step runs; exit 1 if any step failed.
#
#   sh scripts/check.sh      check the working tree (from app/; `sh app/scripts/check.sh`
#                            from the top of the whole-folder repository does the same)
#
# scripts/hooks/pre-commit runs this with MJ_CHECK_SNAPSHOT=1 inside an export of
# the index, so it checks exactly what will be committed (no git calls in that mode).
# The hook also sets MJ_SNAPSHOT_TOP to the export's top folder: the folder above app/
# in the whole-folder repository (F-34), app/ itself when app/ is the repository root.
set -u
cd "$(dirname "$0")/.." || exit 2

snapshot=${MJ_CHECK_SNAPSHOT:-0}
failed=""

step() { # step <name> <command> [args...]
  name=$1
  shift
  printf '\n== %s\n' "$name"
  if "$@"; then
    printf 'ok: %s\n' "$name"
  else
    printf 'FAIL: %s\n' "$name"
    failed="$failed
  - $name"
  fi
}

check_node() {
  if ! command -v node >/dev/null 2>&1; then
    echo "node not found: install Node 26 (.nvmrc)"
    return 1
  fi
  major=$(node -p 'process.versions.node.split(".")[0]')
  if [ "$major" -lt 26 ]; then
    echo "Node $major found: Node 26 or later is required (.nvmrc)"
    return 1
  fi
  echo "node $(node -p process.version), type stripping: $(node -p 'process.features.typescript')"
}

# F-22 (option B): hooks run per command, `git -c core.hooksPath=<path> commit|merge`, so
# nothing agent-written runs automatically when anyone runs git without the flag (F-22's safety
# reason, kept by F-40(2)). <path> is app/scripts/hooks in
# the whole-folder repository (F-34) and scripts/hooks when app/ is the repository root; the
# rule lives in scripts/check-hooks.sh (T-048), which tests run in both layouts.

step "Node 26 or later" check_node
if [ "$snapshot" = 1 ]; then
  # Every staged file of the commit, inside and outside app/ (T-048). Without MJ_SNAPSHOT_TOP: app/ only.
  step "secret scan (staged snapshot: paths and contents of every staged file)" node scripts/scan-secrets.ts --dir ${MJ_SNAPSHOT_TOP:+"$MJ_SNAPSHOT_TOP"}
else
  step "git hooks ready (F-22: per-command -c core.hooksPath=<app path>/scripts/hooks)" sh scripts/check-hooks.sh
  step "secret scan (whole work tree from its top: tracked and untracked files, paths and contents)" node scripts/scan-secrets.ts --tree
fi
step "import boundary and purity (src/core), nothing sent out (src/server)" node scripts/check-imports.ts
step "unit tests + erasable-syntax import of every .ts module" node scripts/run-tests.ts --test-reporter=dot
step "contract manifest (contracts/v1.5.4 vs MANIFEST.json, and Sprint-1/planner when found)" node scripts/check-manifest.ts
# WP-16 (T-038): the API contract copy whose schemas the planner API's tests check every event and view against.
step "API contract manifest (contracts/api-v1.2.5 vs MANIFEST.json, and Sprint-2/api when found)" node scripts/check-manifest.ts --api
step "synthetic data (contracts/, fixtures/: contracts README §3, synthetic flags, real hospital names)" node scripts/check-synthetic.ts
# WP-09: the eval set copy (frozen like the contracts), then the planner evals OFFLINE on it.
# The runner exits 1 on any hard-gate breach (schema, unsupported claims, raw numbers, rule
# BLOCKs, unknown IDs, parity) or any FAIL/ERROR run; LIVE-only parts are listed as SKIP.
# Its JSON report goes to the OS temp folder, never into the repository.
step "eval-set manifest (evals/v1.4.1 vs MANIFEST.json, and Sprint-1/planner/evals when found)" node scripts/check-manifest.ts --evals
step "planner evals OFFLINE (evals/v1.4.1: frozen fixtures, recorded outputs, hard gates)" node evals/run.ts

# Slots for checks that arrive with later packages. Each becomes a real step
# above when its package lands. Never delete a step to make the gate pass
# (scripts/lib/gate-policy.ts fails if a step is removed or runs only in one mode; T-055 S-3).
# (WP-09's slot is now the two steps above.)

if [ -n "$failed" ]; then
  printf '\ncheck.sh: FAILED%s\n' "$failed"
  exit 1
fi
printf '\ncheck.sh: all checks passed\n'
