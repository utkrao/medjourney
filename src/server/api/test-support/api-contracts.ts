// Test support (WP-16, T-038): the frozen API contract copy (contracts/api-v1.2, manifest-checked by
// `node scripts/check-manifest.ts --api`) and one WP-02 checker over contracts v1.5 plus the API schemas,
// so tests check every event against PlanEvent.v1 and every view against PlanView.v1 (API §9).
// Also a stream checker for the §2.8 rules, with T-035's H-4 rule (envelope IDs constant per run).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createChecker, type Checker } from '../../../core/contracts/checker.ts';
import { loadSchemas } from '../../../core/test-support/contracts.ts';
import { API_SPEC } from '../../../../scripts/lib/manifest.ts';

/** Absolute path of the API contract copy (API_SPEC.dir, contracts/api-v1.2) in this repository (or in the pre-commit snapshot). */
export const API_CONTRACTS_DIR = join(import.meta.dirname, '..', '..', '..', '..', API_SPEC.dir);

/**
 * Parsed JSON of a file in the API copy, e.g. readApiContract('examples/PlanEvent.E01-create-stream.json'). API v1.2
 * (T-042a) regenerated the examples to contracts v1.5 text, so they are read exactly as frozen: the test-side overlay
 * T-041 kept until then (CONTRACTS_V15_EXAMPLE_TEXT) is gone.
 */
export function readApiContract(rel: string): unknown {
  return JSON.parse(readFileSync(join(API_CONTRACTS_DIR, rel), 'utf8'));
}

/** Sorted file names of a folder of the API copy. */
export function apiContractFiles(folder: string): string[] {
  return readdirSync(join(API_CONTRACTS_DIR, folder)).filter((f) => f.endsWith('.json')).sort();
}

/** One checker over contracts v1.5 and the API schemas (PlanEvent, PlanDiff and PlanView refer to RenderedPlan and Common). */
export const apiChecker: Checker = createChecker([...loadSchemas(), ...apiContractFiles('schemas').map((f) => readApiContract(`schemas/${f}`))]);

/** The parts of an event the stream rules read. */
export type StreamEvent = { plan_id: string; run_id: string; run_kind: string; seq: number; type: string; data: Record<string, unknown> };

const LABEL_ORDER = ['checking_hospitals', 'visa_timing', 'pricing', 'composing'];

/**
 * Problems with one run's events (API §2.8). Every run: the envelope IDs and run kind never change (H-4), seq runs
 * 1, 2, 3 …, exactly one terminal event (`done` or `error`), last. COMPOSE runs also follow
 * `progress`* → `notice`* → (`option`+ → `warning`*)? → terminal, each progress label at most once and in order, and
 * option events numbered 1…count of one version. An empty list means the stream follows the rules.
 */
export function streamProblems(events: readonly StreamEvent[]): string[] {
  const problems: string[] = [];
  const first = events[0];
  if (first === undefined) return ['no events'];
  events.forEach((e, i) => {
    for (const key of ['plan_id', 'run_id', 'run_kind'] as const) if (e[key] !== first[key]) problems.push(`${key} differs at seq ${e.seq} (H-4: envelope IDs are constant per run)`);
    if (e.seq !== i + 1) problems.push(`seq ${e.seq} at position ${i + 1}`);
  });
  const terminals = events.filter((e) => e.type === 'done' || e.type === 'error');
  if (terminals.length !== 1 || terminals[0] !== events[events.length - 1]) problems.push('exactly one terminal event, last');
  if (first.run_kind === 'COMPOSE') {
    const rank: Record<string, number> = { progress: 0, notice: 1, option: 2, warning: 3, done: 4, error: 4 };
    let last = -1;
    let label = -1;
    for (const e of events) {
      const r = rank[e.type];
      if (r === undefined) problems.push(`${e.type} is not a COMPOSE event`);
      else if (r < last) problems.push(`${e.type} at seq ${e.seq} comes after a later kind`);
      else last = r;
      if (e.type === 'warning' && !events.some((o) => o.type === 'option')) problems.push(`warning at seq ${e.seq} with no option`);
      if (e.type === 'progress') {
        const k = LABEL_ORDER.indexOf(String(e.data['label_key']));
        if (k <= label) problems.push(`progress ${String(e.data['label_key'])} at seq ${e.seq} repeats or goes back`);
        label = Math.max(label, k);
      }
    }
    const options = events.filter((e) => e.type === 'option');
    options.forEach((o, i) => {
      if (o.data['index'] !== i + 1 || o.data['count'] !== options.length) problems.push(`option ${i + 1}: index ${String(o.data['index'])} of ${String(o.data['count'])}`);
      if (o.data['version'] !== options[0]?.data['version']) problems.push(`option ${i + 1} is of another version`);
    });
  }
  return problems;
}

/** Events grouped by run_id, in file order (an example file may hold several short runs). */
export function byRun<T extends StreamEvent>(events: readonly T[]): T[][] {
  const runs = new Map<string, T[]>();
  for (const e of events) runs.set(e.run_id, [...(runs.get(e.run_id) ?? []), e]);
  return [...runs.values()];
}
