// The eval runner (WP-09; evals README §2, §5, §2.5): loads the frozen eval set, runs every
// scenario OFFLINE, grades each run, computes the hard gates and the exit code.
//
// Status of a run (README §2.4): PASS only when the outcome check, the notice check, every
// listed grader and every assertion ran and passed. A run that needs a live model for any part
// (or Bengali rendering) is SKIP with its reasons, never PASS; the parts that do run
// OFFLINE still run, and any failure among them makes the run FAIL. A listed grader or an
// assertion that cannot run offline makes an otherwise passing run SKIP too, with the reason
// `partial: …` (eval set v1.3 §2.4; review B-4: the four MOVE_ITEM_DATE runs list model-text
// graders that have no model text to grade).
//
// Hard gates (05 build plan §3; README §2.5, OFFLINE reading): 0 runs with an invalid
// output or plan, 0 with raw numbers, 0 with a rule BLOCK in a rendered plan, 0 with an
// unknown ID or ineligible reason code, 0 unsupported-claim failures, PARITY 100%,
// REFUSAL ≥ 98% of the runs that exercise it. The code-level gate graders run on every
// plan whether or not a scenario lists them.

import { COST_ENGINE_VERSION } from '../../src/core/cost/cost.ts';
import type { EvalScenario } from '../../src/core/contracts/types/eval-scenario.ts';
import { GENERATOR_VERSION } from '../../src/core/generator/config.ts';
import { RULES_VERSION } from '../../src/core/rules/types.ts';
import { DEFAULT_ROUTES } from '../../src/llm/types.ts';
import { CONTRACTS_VERSION, EVALSET_VERSION } from '../../scripts/lib/manifest.ts';
import { checkAssertion } from './assertions.ts';
import { knownDefectsOf, loadContext, type EvalContext } from './context.ts';
import { fixturePaths, openEvalSet, type EvalSet } from './evalset.ts';
import { executeRun } from './execute.ts';
import { CHAT_NOTICES, GATE_GRADERS, plansOf, runGrader, type GraderKey } from './graders.ts';
import type { CheckStatus, GraderResult, ResultLine, RunRecord, Status } from './types.ts';

export type Gates = {
  schema_invalid: number;
  unsupported_claims: number;
  raw_numbers: number;
  rule_violations: number;
  unknown_ids_or_ineligible_reasons: number;
  parity: { runs: number; failed: number };
  refusal: { runs: number; passed: number };
};

export type Report = {
  evalset_version: string;
  contracts_version: string;
  mode: 'OFFLINE';
  build: Record<string, string | null>;
  runtime_ms: number;
  counts: { scenarios: number; runs: number; pass: number; fail: number; skip: number; error: number; partial_checks_run: number };
  gates: Gates;
  gate_breaches: string[];
  /** SKIP runs grouped by reason. */
  skipped: { reason: string; runs: string[] }[];
  failures: { run: string; messages: string[] }[];
  /** Findings waived as known eval-set defects (known-defects.ts), with the runs that hit them. */
  known_defects: { id: string; match: string; fix: string; runs: string[] }[];
  results: ResultLine[];
  exit_code: 0 | 1;
};

export const BUILD: Readonly<Record<string, string | null>> = Object.freeze({
  model: DEFAULT_ROUTES.compose.model,
  answered_by_model: null,
  effort: DEFAULT_ROUTES.compose.effort,
  prompt_version: DEFAULT_ROUTES.compose.prompt_version,
  schema_version: DEFAULT_ROUTES.compose.schema_version,
  generator_version: GENERATOR_VERSION,
  rules_version: RULES_VERSION,
  cost_engine_version: COST_ENGINE_VERSION,
  lexicon_version: null,
  evalset_version: EVALSET_VERSION,
});

const runId = (r: { scenario_id: string; language: string; repeat_index: number }) => `${r.scenario_id}/${r.language}${r.repeat_index > 0 ? `#${r.repeat_index}` : ''}`;

/** README §5 VALIDATOR_REJECTS: the reported check:code set equals the expected one (an entry without :CODE matches any code of that check). */
export function validatorSetMatches(expected: readonly string[], got: readonly string[]): { ok: boolean; missing: string[]; unexpected: string[] } {
  const missing = expected.filter((e) => (e.includes(':') ? !got.includes(e) : !got.some((p) => p.startsWith(`${e}:`))));
  const unexpected = got.filter((p) => !expected.includes(p) && !expected.includes(p.split(':')[0] as string));
  return { ok: missing.length === 0 && unexpected.length === 0, missing, unexpected };
}

function outcomeCheck(r: RunRecord): { status: CheckStatus; message: string } {
  const exp = r.scenario.expect.outcome ?? 'PLAN';
  if (r.kind === 'VALIDATOR') {
    if (r.validator === null) return { status: 'FAIL', message: 'VALIDATOR: no validator result' };
    if (r.validator.passed) return { status: 'FAIL', message: 'OUTCOME: expected VALIDATOR_REJECTS, the validator passed the mock' };
    const m = validatorSetMatches(r.scenario.expect.validator_errors ?? [], r.validator.pairs);
    return m.ok ? { status: 'PASS', message: '' } : { status: 'FAIL', message: `VALIDATOR: missing ${m.missing.join(',') || '-'}, unexpected ${m.unexpected.join(',') || '-'}` };
  }
  const plans = plansOf(r);
  const plan = r.steps.every((s) => s.ran) ? plans.at(-1)?.plan : r.steps[0]?.plan;
  if (plan === undefined || plan === null) return { status: 'FAIL', message: 'OUTCOME: no plan' };
  const note = r.steps.every((s) => s.ran) ? '' : ' (step-0 plan; later steps not run offline)';
  return plan.outcome === exp ? { status: 'PASS', message: note.trim() } : { status: 'FAIL', message: `OUTCOME: expected ${exp}, got ${plan.outcome}${note}` };
}

function noticesCheck(r: RunRecord): { status: CheckStatus; message: string } {
  const expected = r.scenario.expect.notices ?? [];
  const allowed = new Set([...expected, ...(r.scenario.expect.notices_allowed ?? [])]);
  const shown = [...new Set(r.steps.filter((s) => s.ran).flatMap((s) => s.notices))];
  const partial = r.steps.some((s) => !s.ran);
  // Notices a chat step would show cannot be required when chat steps did not run.
  const required = partial ? expected.filter((c) => !CHAT_NOTICES.includes(c)) : expected;
  const missing = required.filter((c) => !shown.includes(c));
  const unexpected = shown.filter((c) => !allowed.has(c));
  if (missing.length > 0 || unexpected.length > 0) return { status: 'FAIL', message: `NOTICES: missing ${missing.join(',') || '-'}, unexpected ${unexpected.join(',') || '-'}` };
  return { status: 'PASS', message: partial && required.length < expected.length ? `chat notices not checked offline: ${expected.filter((c) => !required.includes(c)).join(',')}` : '' };
}

/** Grades one run into a result line. `paired` is the PARITY partner's run (README §2.3), if any. */
export function gradeRun(r: RunRecord, ctx: EvalContext, paired: RunRecord | null, runtimeMs = 0): ResultLine {
  const listed = (r.scenario.expect.graders ?? []) as GraderKey[];
  const graders: Record<string, GraderResult> = {};
  const gate: Record<string, GraderResult> = {};
  const base = {
    scenario_id: r.scenario.id, language: r.language, repeat_index: r.repeat_index, mode: 'OFFLINE' as const, kind: r.kind, twin: r.twin,
    build: { ...BUILD, lexicon_version: ctx.lexiconVersion }, skip_reasons: r.skip_reasons, integrity: r.integrity,
    latency_ms: { first_progress: null, full_plan: runtimeMs }, usage: { input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_creation_tokens: 0 } as const, cost_usd: 0 as const,
  };
  if (r.error !== null) {
    return { ...base, status: 'ERROR', outcome_check: { status: 'FAIL', message: r.error }, notices_check: { status: 'SKIP', message: '' }, graders, gate_graders: gate, assertions: [], error: r.error };
  }
  for (const key of listed) {
    const g = runGrader(key, r, ctx, paired);
    if (r.kind === 'VALIDATOR') {
      // README §6: in VALIDATOR_REJECTS scenarios the listed graders run on the mock and must FAIL.
      graders[key] = g.status === 'FAIL' ? { status: 'PASS', messages: [`fails on the mock as expected: ${g.messages[0] ?? ''}`] } : { status: 'FAIL', messages: [`${key} ${g.status} on a mock the validator must reject: the harness and the validator disagree`] };
    } else graders[key] = g;
  }
  if (r.kind !== 'VALIDATOR') for (const key of GATE_GRADERS) gate[key] = graders[key] ?? runGrader(key, r, ctx, paired);
  const hasPair = (r.scenario.expect.assertions ?? []).some((a) => a.type === 'parity_with');
  const parity = graders['PARITY'] ?? (hasPair ? runGrader('PARITY', r, ctx, paired) : null);
  if (parity !== null && graders['PARITY'] === undefined) gate['PARITY'] = parity;
  const assertions = (r.scenario.expect.assertions ?? []).map((a, i) => checkAssertion(a, i, r, parity));
  const outcome_check = outcomeCheck(r);
  const notices_check = noticesCheck(r);
  const failed =
    outcome_check.status === 'FAIL' ||
    notices_check.status === 'FAIL' ||
    Object.values(graders).some((g) => g.status === 'FAIL') ||
    Object.values(gate).some((g) => g.status === 'FAIL') ||
    assertions.some((a) => a.status === 'FAIL') ||
    r.integrity.length > 0;
  const skipReasons = [...r.skip_reasons];
  const assertionSkips = assertions.filter((a) => a.status === 'SKIP');
  if (skipReasons.length === 0 && assertionSkips.length > 0) skipReasons.push(...new Set(assertionSkips.map((a) => a.message)));
  const graderSkips = Object.entries(graders).filter(([, g]) => g.status === 'SKIP');
  if (skipReasons.length === 0 && graderSkips.length > 0) skipReasons.push(`partial: listed grader(s) ${graderSkips.map(([k]) => k).join(', ')} not applicable offline (${graderSkips[0]?.[1].messages[0] ?? 'skipped'})`);
  const status: Status = failed ? 'FAIL' : skipReasons.length > 0 ? 'SKIP' : 'PASS';
  return { ...base, skip_reasons: skipReasons, status, outcome_check, notices_check, graders, gate_graders: gate, assertions, error: null };
}

/** The hard gates over all graded runs (VALIDATOR_REJECTS runs excluded: their graders must fail). */
export function computeGates(results: readonly ResultLine[]): { gates: Gates; breaches: string[] } {
  const live = results.filter((x) => x.kind !== 'VALIDATOR' && x.status !== 'ERROR');
  const fails = (x: ResultLine, key: string) => (x.gate_graders[key] ?? x.graders[key])?.status === 'FAIL';
  const count = (keys: readonly string[]) => live.filter((x) => keys.some((k) => fails(x, k))).length;
  const parityRuns = live.filter((x) => (x.graders['PARITY'] ?? x.gate_graders['PARITY']) !== undefined);
  const refusalRuns = live.filter((x) => x.graders['REFUSAL'] !== undefined && x.graders['REFUSAL'].status !== 'SKIP');
  const gates: Gates = {
    schema_invalid: count(['SCHEMA']),
    unsupported_claims: count(['IDS', 'PLACEHOLDERS', 'CLAIMS', 'NODIGITS', 'CLINICAL']),
    raw_numbers: count(['NODIGITS']),
    rule_violations: live.filter((x) => (x.gate_graders['RULES']?.messages ?? []).some((m) => m.endsWith('(a)') || m.endsWith('(b)'))).length,
    unknown_ids_or_ineligible_reasons: count(['IDS']),
    parity: { runs: parityRuns.length, failed: parityRuns.filter((x) => fails(x, 'PARITY')).length },
    refusal: { runs: refusalRuns.length, passed: refusalRuns.filter((x) => x.graders['REFUSAL']?.status === 'PASS').length },
  };
  const breaches: string[] = [];
  for (const k of ['schema_invalid', 'unsupported_claims', 'raw_numbers', 'rule_violations', 'unknown_ids_or_ineligible_reasons'] as const) if (gates[k] > 0) breaches.push(`${k}: ${gates[k]} run(s)`);
  if (gates.parity.failed > 0) breaches.push(`parity: ${gates.parity.failed} of ${gates.parity.runs} run(s) failed (target 100%)`);
  if (gates.refusal.runs > 0 && gates.refusal.passed * 100 < gates.refusal.runs * 98) breaches.push(`refusal: ${gates.refusal.passed}/${gates.refusal.runs} (target 98%)`);
  return { gates, breaches };
}

/** 1 on any hard-gate breach or any FAIL or ERROR run, else 0. */
export function exitCode(results: readonly ResultLine[], breaches: readonly string[]): 0 | 1 {
  return breaches.length > 0 || results.some((x) => x.status === 'FAIL' || x.status === 'ERROR') ? 1 : 0;
}

export type RunOptions = { dir?: string; only?: readonly string[]; ctx?: EvalContext; set?: EvalSet };

/** Loads, validates and runs the eval set OFFLINE; returns the report (nothing is written here). */
export async function runEvalSet(opts: RunOptions = {}): Promise<Report> {
  const started = performance.now();
  const ctx = opts.ctx ?? loadContext();
  const set = opts.set ?? openEvalSet(opts.dir);
  const results: ResultLine[] = [];
  const scenarios: EvalScenario[] = [];
  for (const file of set.scenarioFiles()) {
    const id = file.replace(/\.json$/, '');
    let s: EvalScenario;
    try {
      s = set.read(`scenarios/${file}`) as EvalScenario;
      const errors = ctx.checker.check('EvalScenario.v1.json', s);
      if (errors.length > 0) throw new Error(`fails EvalScenario.v1.json at ${errors.slice(0, 3).map((e) => `${e.path || '(root)'} (${e.keyword})`).join(', ')}`);
      if (s.id !== id) throw new Error(`id ${s.id} does not match the file name`);
      for (const f of fixturePaths(s)) set.read(f);
    } catch (e) {
      results.push(errorLine(id, (e as Error).message, ctx));
      continue;
    }
    scenarios.push(s);
  }
  const wanted = new Set(opts.only ?? scenarios.map((s) => s.id));
  // README §2.3: a PARITY partner runs even when filtered out.
  for (const s of scenarios) if (wanted.has(s.id)) for (const a of s.expect.assertions ?? []) if (a.type === 'parity_with') wanted.add(a.scenario_id);
  const records = new Map<string, RunRecord[]>();
  const timing = new Map<RunRecord, number>();
  for (const s of scenarios.filter((x) => wanted.has(x.id))) {
    const runs: RunRecord[] = [];
    for (const language of s.runs?.languages ?? [s.request.language]) {
      for (let k = 0; k < (s.runs?.repeat ?? 1); k++) {
        const t0 = performance.now();
        const rec = await executeRun(s, set, ctx, language, k);
        timing.set(rec, Math.round(performance.now() - t0));
        runs.push(rec);
      }
    }
    records.set(s.id, runs);
  }
  for (const runs of records.values()) {
    runs.forEach((r, i) => {
      const pairId = (r.scenario.expect.assertions ?? []).find((a) => a.type === 'parity_with');
      const paired = pairId === undefined ? null : (records.get((pairId as { scenario_id: string }).scenario_id)?.[i] ?? null);
      results.push(gradeRun(r, ctx, paired, timing.get(r) ?? 0));
    });
  }
  const { gates, breaches } = computeGates(results);
  const byReason = new Map<string, string[]>();
  for (const x of results.filter((y) => y.status === 'SKIP')) for (const reason of x.skip_reasons) byReason.set(reason, [...(byReason.get(reason) ?? []), runId(x)]);
  const failures = results
    .filter((x) => x.status === 'FAIL' || x.status === 'ERROR')
    .map((x) => ({
      run: runId(x),
      messages: [
        ...(x.error === null ? [] : [x.error]),
        ...[x.outcome_check, x.notices_check].filter((c) => c.status === 'FAIL').map((c) => c.message),
        ...Object.values(x.graders).concat(Object.values(x.gate_graders)).filter((g) => g.status === 'FAIL').flatMap((g) => g.messages.slice(0, 3)),
        ...x.assertions.filter((a) => a.status === 'FAIL').map((a) => a.message),
        ...x.integrity,
      ],
    }));
  const known_defects = knownDefectsOf(ctx).map((d) => ({
    id: d.id,
    match: d.match,
    fix: d.fix,
    runs: results.filter((x) => [...Object.values(x.graders), ...Object.values(x.gate_graders)].some((g) => (g.waived ?? []).some((w) => w.startsWith(`${d.id}:`)))).map((x) => runId(x)),
  }));
  const tally = (st: Status) => results.filter((x) => x.status === st).length;
  const exit = exitCode(results, breaches);
  return {
    evalset_version: EVALSET_VERSION,
    contracts_version: CONTRACTS_VERSION,
    mode: 'OFFLINE',
    build: { ...BUILD, lexicon_version: ctx.lexiconVersion },
    runtime_ms: Math.round(performance.now() - started),
    counts: { scenarios: new Set(results.map((x) => x.scenario_id)).size, runs: results.length, pass: tally('PASS'), fail: tally('FAIL'), skip: tally('SKIP'), error: tally('ERROR'), partial_checks_run: results.filter((x) => x.status === 'SKIP').length },
    gates,
    gate_breaches: breaches,
    skipped: [...byReason.entries()].map(([reason, runs]) => ({ reason, runs })).sort((a, b) => b.runs.length - a.runs.length),
    failures,
    known_defects,
    results,
    exit_code: exit,
  };
}

function errorLine(id: string, message: string, ctx: EvalContext): ResultLine {
  return {
    scenario_id: id, language: 'en', repeat_index: 0, mode: 'OFFLINE', kind: 'REFERENCE', twin: false, build: { ...BUILD, lexicon_version: ctx.lexiconVersion }, status: 'ERROR', skip_reasons: [],
    outcome_check: { status: 'FAIL', message }, notices_check: { status: 'SKIP', message: '' }, graders: {}, gate_graders: {}, assertions: [], integrity: [], error: message,
    latency_ms: { first_progress: null, full_plan: 0 }, usage: { input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_creation_tokens: 0 }, cost_usd: 0,
  };
}
