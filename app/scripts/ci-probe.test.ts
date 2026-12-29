// CI probe (T-049, item 3): a test that fails only in GitHub Actions. It passes the local
// pre-commit gate (no --no-verify needed), and in Actions it shows that a failing gate fails
// the run. It lives only on branch ci-probe-T-049, which is never merged.

import assert from 'node:assert/strict';
import { test } from 'node:test';

test('CI probe (T-049): fails in GitHub Actions on purpose', () => {
  assert.notEqual(process.env.GITHUB_ACTIONS, 'true', 'expected failure: the T-049 CI probe shows that a failing gate fails the GitHub Actions run');
});
