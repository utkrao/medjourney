#!/bin/sh
# Hooks readiness (F-22; T-048): the "git hooks ready" step of scripts/check.sh.
#
# Hooks run per command, `git -c core.hooksPath=<path> commit|merge`, so nothing
# agent-written runs automatically when anyone runs git without the flag (F-22's safety
# reason, kept by F-40(2)). <path> is the hooks folder's
# path from the top of the work tree: app/scripts/hooks in the whole-folder repository
# (F-34), scripts/hooks when app/ is the repository root. The hooks must exist and be
# executable, and .git/config either leaves core.hooksPath unset or sets exactly <path>
# (any other value would run other hooks, or none).
set -u
cd "$(dirname "$0")/.." || exit 2

status=0
for hook in pre-commit commit-msg pre-merge-commit; do
  if [ ! -x "scripts/hooks/$hook" ]; then
    echo "scripts/hooks/$hook is missing or not executable"
    status=1
  fi
done

# "app/" in the whole-folder repository, "" when app/ is the root (or outside git).
prefix=$(git rev-parse --show-prefix 2>/dev/null) || prefix=''
flag="${prefix}scripts/hooks"
local_path=$(git config --local --get core.hooksPath 2>/dev/null) || local_path=''
if [ -n "$local_path" ] && [ "$local_path" != "$flag" ]; then
  echo ".git/config sets core.hooksPath=$local_path: remove it (F-22: pass -c core.hooksPath=$flag per command)"
  status=1
fi
if [ "$status" -eq 0 ]; then
  echo "hooks ready in $flag; .git/config hooksPath: ${local_path:-unset}. Commit and merge with: git -c core.hooksPath=$flag ..."
fi
exit "$status"
