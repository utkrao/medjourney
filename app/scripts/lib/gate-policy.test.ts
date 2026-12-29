import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { gateProblems } from './gate-policy.ts';
import { repoRoot } from './repo.ts';

// The real check.sh is the fixture: each case plants one change in a copy of its text.
const REAL = readFileSync(join(repoRoot, 'scripts', 'check.sh'), 'utf8');
const UNIT = 'step "unit tests + erasable-syntax import of every .ts module" node scripts/run-tests.ts --test-reporter=dot';

function plant(from: string, to: string): string {
  assert.ok(REAL.includes(from), `check.sh has no ${JSON.stringify(from)}`);
  return REAL.replace(from, to);
}

describe('gateProblems (T-055 S-3)', () => {
  test('the real check.sh keeps the policy', () => {
    assert.deepEqual(gateProblems(REAL), []);
  });

  const cases: [string, string, string, RegExp][] = [
    ['PB21: the unit tests skipped in the snapshot (if block)', UNIT, `if [ "$snapshot" != 1 ]; then\n  ${UNIT}\nfi`, /only the secret-scan block may depend on the snapshot mode/],
    ['the unit tests skipped in the snapshot (one line)', UNIT, `[ "$snapshot" = 1 ] || ${UNIT}`, /a step runs on a line of its own/],
    ['the unit tests skipped by reading MJ_CHECK_SNAPSHOT directly', UNIT, `if [ "\${MJ_CHECK_SNAPSHOT:-0}" != 1 ]; then\n  ${UNIT}\nfi`, /only the secret-scan block may depend on the snapshot mode/],
    ['the unit tests moved into the working-tree branch', '  step "secret scan (whole work tree', `  ${UNIT}\n  step "secret scan (whole work tree`, /only the hooks step and the --tree scan run only in the working tree/],
    ['the unit tests moved into the snapshot branch', '  step "secret scan (staged snapshot', `  ${UNIT}\n  step "secret scan (staged snapshot`, /only the export's secret scan runs only in the snapshot/],
    ['the unit tests inside a case statement', UNIT, `case "$-" in\n  *) ${UNIT} ;;\nesac`, /steps run unconditionally, at the top level|on a line of its own/],
    ['the unit-test step deleted', `${UNIT}\n`, '', /no unconditional step runs "node scripts\/run-tests\.ts --test-reporter=dot"/],
    ['the snapshot secret scan deleted', '  step "secret scan (staged snapshot', '  true # step "secret scan (staged snapshot', /the snapshot block has no step running "node scripts\/scan-secrets\.ts --dir"/],
    ['the hooks step deleted', '  step "git hooks ready', '  true # step "git hooks ready', /the working-tree branch has no step running "sh scripts\/check-hooks\.sh"/],
    ['an early exit 0', 'step "Node 26 or later" check_node', 'exit 0\nstep "Node 26 or later" check_node', /no "exit 0"/],
    ['a step that never records a failure', '  if "$@"; then', '  if "$@" || true; then', /step\(\) must run its command and record a failure/],
    ['no failure summary at the end', '  exit 1\nfi', '  true\nfi', /must end with the failure summary/],
    ['a second snapshot block', UNIT, `if [ "$snapshot" = 1 ]; then\n  true\nfi\n${UNIT}`, /expected one .* block, found 2/],
  ];
  for (const [name, from, to, why] of cases) {
    test(`flags ${name}`, () => {
      const problems = gateProblems(plant(from, to));
      assert.ok(problems.some((p) => why.test(p)), problems.join('\n') || '(no problems)');
    });
  }
});
