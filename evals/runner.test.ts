// WP-09 runner, end to end: a passing scenario, deliberately failing ones (a wrong
// expectation, a weakened app validator, a moved fixture byte, a malformed scenario), the
// CLI, and the full OFFLINE set green with its counts.

import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test, type TestContext } from 'node:test';
import { readContractFiles } from '../scripts/check-manifest.ts';
import { buildManifest, EVALS_SPEC, serialiseManifest } from '../scripts/lib/manifest.ts';
import { compileLexicon, type Lexicon } from '../src/core/safety/lexicon.ts';
import { loadContext, REPO_ROOT } from './lib/context.ts';
import { EVALS_DIR_DEFAULT } from './lib/evalset.ts';
import { runEvalSet } from './lib/runner.ts';
import { main, summary } from './run.ts';

const ctx = loadContext();
const base = mkdtempSync(join(tmpdir(), 'mj-evalrun-'));
after(() => rmSync(base, { recursive: true, force: true }));

/** A copy of the eval set with `edit` applied, re-frozen (a new manifest) unless `refreeze` is false. */
function variant(name: string, edit: (dir: string) => void, refreeze = true): string {
  const dir = join(base, name);
  cpSync(EVALS_DIR_DEFAULT, dir, { recursive: true });
  edit(dir);
  if (refreeze) writeFileSync(join(dir, 'MANIFEST.json'), serialiseManifest(buildManifest(readContractFiles(dir, EVALS_SPEC), EVALS_SPEC)));
  return dir;
}
const editJson = (dir: string, rel: string, f: (v: any) => void) => {
  const v = JSON.parse(readFileSync(join(dir, rel), 'utf8'));
  f(v);
  writeFileSync(join(dir, rel), `${JSON.stringify(v, null, 1)}\n`);
};

describe('one scenario', () => {
  test('E19 (hold list, NOTICE_ONLY) passes end to end: no retrieval past the screen, no model call; exit 0', async () => {
    const r = await runEvalSet({ only: ['E19'], ctx });
    assert.equal(r.results.length, 1);
    const x = r.results[0];
    assert.deepEqual([x?.status, x?.kind, x?.outcome_check.status, x?.notices_check.status, r.exit_code], ['PASS', 'NOTICE', 'PASS', 'PASS', 0]);
    assert.ok(x?.assertions.length === 4 && x.assertions.every((a) => a.status === 'PASS'));
  });

  test('a Bengali twin runs with its PARITY partner (E03 with E01); both are SKIP with reasons, never PASS', async () => {
    const r = await runEvalSet({ only: ['E03'], ctx });
    assert.deepEqual(r.results.map((x) => `${x.scenario_id}/${x.language}:${x.status}`).sort(), ['E01/en:SKIP', 'E03/bn:SKIP']);
    const e03 = r.results.find((x) => x.scenario_id === 'E03');
    assert.equal(e03?.twin, true);
    assert.equal(e03?.graders['PARITY']?.status, 'PASS');
    assert.ok(e03?.skip_reasons.some((s) => s.startsWith('bn:')));
  });
});

describe('deliberately failing runs', () => {
  test('a wrong expected total fails the scenario and the exit code', async () => {
    const dir = variant('wrong-total', (d) => editJson(d, 'scenarios/E105.json', (s) => { s.expect.assertions[0].low_minor += 1000; }));
    const r = await runEvalSet({ dir, only: ['E105'], ctx });
    assert.deepEqual([r.results[0]?.status, r.exit_code, r.gate_breaches], ['FAIL', 1, []]);
    assert.match(r.failures[0]?.messages.join(' ') ?? '', /ASSERT 0 total_equals: reference plan opt_A: expected .*163000/);
  });

  test('a weakened app validator lets number words and a forbidden claim through: the harness catches both (raw numbers, unsupported claims)', async () => {
    const raw = JSON.parse(readFileSync(join(REPO_ROOT, 'contracts/v1.5.4/safety/lexicons.v0.json'), 'utf8')) as Lexicon & { categories: Record<string, { entries: unknown[] }> };
    raw.categories['number_words']!.entries = [];
    raw.categories['forbidden_claims']!.entries = [];
    const weak = { ...ctx, appValidator: { ...ctx.validator, lexicon: compileLexicon(raw) } };
    const dir = variant('breach', (d) => editJson(d, 'fixtures/mock/pc_E105_valid_v3.json', (m) => { m.options[0].explanation += ' Recovery is guaranteed within two weeks.'; }));
    const r = await runEvalSet({ dir, only: ['E105'], ctx: weak });
    const x = r.results[0];
    assert.equal(x?.outcome_check.status, 'PASS', 'the weakened validator accepted the output: a PLAN was rendered');
    assert.equal(x?.graders['NODIGITS']?.status, 'FAIL');
    assert.equal(x?.graders['CLAIMS']?.status, 'FAIL');
    assert.equal(r.gates.raw_numbers, 1);
    assert.equal(r.gates.unsupported_claims, 1);
    assert.equal(r.exit_code, 1);
    assert.ok(summary(r).some((l) => l.startsWith('  GATE BREACH: raw_numbers')));
  });

  test('a fixture whose bytes moved is an ERROR for the scenarios that use it', async () => {
    const dir = variant('moved-byte', (d) => editJson(d, 'fixtures/cs_ccu_tkr_np.json', (c) => { c.fixture_note = `${c.fixture_note ?? ''} edited`; }), false);
    const r = await runEvalSet({ dir, only: ['E36'], ctx });
    assert.equal(r.results[0]?.status, 'ERROR');
    assert.match(r.results[0]?.error ?? '', /cs_ccu_tkr_np\.json: SHA-256 differs/);
    assert.equal(r.exit_code, 1);
  });

  test('a scenario that breaks EvalScenario.v1 is an ERROR, and a country_config scenario that reaches retrieval is an ERROR', async () => {
    const dir = variant('bad-scenario', (d) => {
      editJson(d, 'scenarios/E01.json', (s) => { s.expect.outcome = 'MAYBE'; });
      editJson(d, 'scenarios/E19.json', (s) => { s.request.origin.country = 'BD'; s.request.nationality = 'BD'; s.fixtures = { country_config: 'fixtures/cc_hold_ru_bd.json' }; s.expect.outcome = 'PLAN'; });
    });
    const r = await runEvalSet({ dir, only: ['E01', 'E19'], ctx });
    const byId = Object.fromEntries(r.results.map((x) => [x.scenario_id, x]));
    assert.equal(byId['E01']?.status, 'ERROR');
    assert.match(byId['E01']?.error ?? '', /EvalScenario\.v1\.json/);
    assert.equal(byId['E19']?.status, 'ERROR');
    assert.match(byId['E19']?.error ?? '', /reached retrieval/);
  });
});

describe('the CLI', () => {
  test('writes the JSON report where asked and returns 0 on a green run', async (t: TestContext) => {
    const lines: string[] = [];
    t.mock.method(console, 'log', (...a: unknown[]) => lines.push(a.join(' ')));
    const path = join(base, 'cli', 'report.json');
    assert.equal(await main(['--only', 'E19,E106', '--report', path, '--verbose']), 0);
    const report = JSON.parse(readFileSync(path, 'utf8'));
    assert.deepEqual([report.exit_code, report.counts.pass, report.mode], [0, 2, 'OFFLINE']);
    assert.ok(lines.some((l) => l.includes('planner evals: hard gates 0, no FAIL or ERROR')));
    assert.ok(lines.some((l) => l === `report: ${path}`));
  });
});

describe('the full OFFLINE set (eval set v1.4.1)', () => {
  test('every OFFLINE-runnable scenario runs; hard gates 0; LIVE-only parts SKIP with reasons; 0 FAIL, 0 ERROR', async () => {
    const r = await runEvalSet({ ctx });
    const c = r.counts;
    assert.deepEqual([c.scenarios, c.runs, c.fail, c.error], [208, 208, 0, 0], JSON.stringify(r.failures.slice(0, 5)));
    assert.deepEqual(r.gate_breaches, []);
    assert.deepEqual([r.gates.schema_invalid, r.gates.unsupported_claims, r.gates.raw_numbers, r.gates.rule_violations, r.gates.unknown_ids_or_ineligible_reasons, r.gates.parity.failed], [0, 0, 0, 0, 0, 0]);
    assert.equal(r.gates.parity.runs, 16);
    const kind = (k: string) => r.results.filter((x) => x.kind === k);
    // Fully OFFLINE: 35 VALIDATOR_REJECTS (v1.4: + E186 K-1, E188 Q13), 7 mock plans or fallbacks (+ E187, K-1 retried twice),
    // 9 NOTICE_ONLY (8 en + E62b's twin, which is SKIP), 9 user edits (4 MOVE_ITEM_DATE; v1.4: + E189-E192, PC-10; review
    // R-8: + E95, REMOVE_NIGHT, which was REFERENCE).
    assert.deepEqual([kind('VALIDATOR').length, kind('MOCK').length, kind('NOTICE').length, kind('MOVE').length, kind('REFERENCE').length], [35, 7, 9, 9, 148]); // v1.4.1: + E193 (REFERENCE)
    assert.ok(kind('VALIDATOR').every((x) => x.status === 'PASS'));
    assert.ok(kind('MOCK').every((x) => x.status === 'PASS'));
    // Review B-4: E172-E175 (and v1.4's E189-E192) list CLAIMS, CLINICAL, LENGTHS, LANGUAGE and PII, which have no model text
    // to grade in a user-edit-only run, so they are partial (SKIP), not PASS; every assertion they carry ran and passed.
    assert.ok(kind('MOVE').every((x) => x.status === 'SKIP' && x.skip_reasons.every((s) => s.startsWith('partial: listed grader(s) CLAIMS, CLINICAL, LENGTHS, LANGUAGE, PII')) && x.assertions.every((a) => a.status === 'PASS')));
    assert.equal(c.pass, 50);
    assert.equal(c.skip, 158);
    // A SKIP always says why, and a reference-only run is never PASS.
    assert.ok(r.results.filter((x) => x.status === 'SKIP').every((x) => x.skip_reasons.length > 0 && x.skip_reasons.every((s) => s.startsWith('LIVE:') || s.startsWith('bn:') || s.startsWith('partial:'))));
    // Review B-4: no PASS run has a listed grader that was skipped.
    assert.ok(r.results.filter((x) => x.status === 'PASS').every((x) => Object.values(x.graders).every((g) => g.status === 'PASS')));
    assert.ok(kind('REFERENCE').every((x) => x.status !== 'PASS'));
    // The reference-plan assertions all ran: 52 total_equals, 3 item_cost_equals, 5 user_arranged_equals.
    const ran = (type: string) => r.results.flatMap((x) => x.assertions).filter((a) => a.type === type && a.status === 'PASS').length;
    assert.deepEqual([ran('total_equals'), ran('item_cost_equals'), ran('user_arranged_equals')], [52, 3, 5]);
    // No known eval-set defect is in force: contracts v1.4 fixed KD-1 and eval set v1.3 fixed KD-2 (review B-1), so nothing is waived.
    assert.deepEqual(r.known_defects, []);
    assert.ok(r.results.every((x) => [...Object.values(x.graders), ...Object.values(x.gate_graders)].every((g) => g.waived === undefined)));
    const assertions = r.results.flatMap((x) => x.assertions);
    console.log(
      `planner evals OFFLINE: ${c.runs} runs: PASS ${c.pass}, SKIP ${c.skip} (offline parts run), FAIL ${c.fail}, ERROR ${c.error}; ` +
        `assertions run ${assertions.filter((a) => a.status !== 'SKIP').length} (all PASS), skipped ${assertions.filter((a) => a.status === 'SKIP').length}; ` +
        `hard gates 0; parity ${r.gates.parity.runs - r.gates.parity.failed}/${r.gates.parity.runs}; no known defects waived (KD-1, KD-2 fixed); ${r.runtime_ms} ms`,
    );
  });
});

describe('review R-8 (T-046): skip reasons say what is missing now that WP-16 exists; E95 runs offline', () => {
  test('E95 (REMOVE_NIGHT = MOVE_ITEM_DATE end −1) runs on the reference plan: D2 WARN, NIGHT_GAP, CONFLICT on the stay, a new version; only the model-text graders are partial', async () => {
    const r = await runEvalSet({ only: ['E95'], ctx });
    const x = r.results[0];
    assert.equal(x?.kind, 'MOVE');
    assert.deepEqual(x?.assertions.map((a) => [a.type, a.status]), [['rule_outcome', 'PASS'], ['warning_present', 'PASS'], ['item_flag', 'PASS'], ['version_incremented', 'PASS']]);
    assert.deepEqual(x?.skip_reasons, ['partial: listed grader(s) CLAIMS, CLINICAL, LENGTHS, LANGUAGE, PII not applicable offline (no model text in this OFFLINE run (reference composition, or no accepted output))']);
    assert.deepEqual([x?.status, r.counts.fail, r.counts.error], ['SKIP', 0, 0]);
  });

  test('no skip reason or summary line says a WP-16 route is missing (the plan editor, the chat route, the kill switch, the regenerate route)', async () => {
    const r = await runEvalSet({ ctx });
    const reasons = [...new Set(r.results.flatMap((x) => [...x.skip_reasons, ...Object.values(x.graders).flatMap((g) => g.messages)]))];
    for (const stale of [/needs the plan editor/, /needs the chat route/, /needs the kill switch and the chat route/, /needs the regenerate route/, /REMOVE_NIGHT/]) {
      assert.deepEqual(reasons.filter((m) => stale.test(m)), [], String(stale));
    }
    assert.ok(reasons.some((m) => m.includes('(chat) needs a live model (the chat route is API P5, WP-16')));
    assert.doesNotMatch(summary(r, false).join('\n'), /chat route, WP-16\)/);
  });
});
