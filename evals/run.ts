// Planner evals on frozen fixtures, OFFLINE (WP-09; evals README §2; check.sh WP-09 step).
//
//   node evals/run.ts                       run the frozen eval set (EVALS_SPEC) OFFLINE; JSON report to the OS temp folder
//   node evals/run.ts --report <path>       write the JSON report there instead
//   node evals/run.ts --only E01,E19        run some scenarios (their PARITY partners run too)
//   node evals/run.ts --verbose             also list every SKIP run
//
// No model, network, key or environment access: mocks and the §9.1 reference composition
// are replayed through WP-10's transport. Exit code 1 on any hard-gate breach or any FAIL
// or ERROR run; LIVE-only parts are listed as SKIP with their reasons, never as passed.
// Run outputs are never committed: the default report path is outside the repository.

import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { EVALSET_VERSION } from '../scripts/lib/manifest.ts';
import { runEvalSet, type Report } from './lib/runner.ts';

export const DEFAULT_REPORT: string = join(tmpdir(), 'medjourney-evals', `report-${EVALSET_VERSION}.json`);

/** The human summary printed by the CLI. */
export function summary(r: Report, verbose = false): string[] {
  const c = r.counts;
  const g = r.gates;
  const lines = [
    `planner evals ${r.evalset_version} (contracts ${r.contracts_version}), mode ${r.mode}: ${c.scenarios} scenarios, ${c.runs} runs in ${r.runtime_ms} ms`,
    `  PASS ${c.pass} (fully run offline) · SKIP ${c.skip} (need a live model or Bengali text, or partial: §2.4; their offline checks ran and passed) · FAIL ${c.fail} · ERROR ${c.error}`,
    `  hard gates: schema-invalid ${g.schema_invalid} · unsupported claims ${g.unsupported_claims} · raw numbers ${g.raw_numbers} · rule BLOCKs ${g.rule_violations} · unknown IDs / ineligible reasons ${g.unknown_ids_or_ineligible_reasons} · parity ${g.parity.runs - g.parity.failed}/${g.parity.runs} · refusal ${g.refusal.runs === 0 ? 'not exercised offline (chat steps need a live model)' : `${g.refusal.passed}/${g.refusal.runs}`}`,
  ];
  if (r.skipped.length > 0) {
    lines.push('  skipped, by reason:');
    for (const s of r.skipped) lines.push(`    ${s.runs.length} × ${s.reason}${verbose ? `: ${s.runs.join(' ')}` : ''}`);
  }
  for (const d of r.known_defects.filter((x) => x.runs.length > 0)) lines.push(`  WAIVED ${d.id} (known eval-set defect, evals/lib/known-defects.ts): ${d.match}; ${d.runs.length} run(s): ${d.runs.join(' ')}`);
  for (const b of r.gate_breaches) lines.push(`  GATE BREACH: ${b}`);
  for (const f of r.failures) lines.push(`  ${f.run}: ${f.messages.slice(0, 4).join(' | ')}`);
  lines.push(r.exit_code === 0 ? 'planner evals: hard gates 0, no FAIL or ERROR' : 'planner evals: FAILED');
  return lines;
}

export async function main(argv: readonly string[]): Promise<number> {
  const opt = (name: string): string | undefined => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const only = opt('--only')?.split(',').filter((x) => x !== '');
  const reportPath = opt('--report') ?? DEFAULT_REPORT;
  const report = await runEvalSet({ only });
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  for (const line of summary(report, argv.includes('--verbose'))) console.log(line);
  console.log(`report: ${reportPath}`);
  return report.exit_code;
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
