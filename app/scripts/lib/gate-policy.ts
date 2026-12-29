// Gate policy (T-055 S-3): scripts/check.sh runs every step in every mode. The hook tests use a stub
// check.sh (so a test commit never runs the real suite), so without this nothing would notice a real
// check.sh that skips a step in the pre-commit snapshot. Pure: text in, problems out. It reads the
// plain shell check.sh is written in, line by line.
//
// The rule: only the secret scan differs between the modes (the export's `--dir` scan in the
// snapshot; the hooks step and the `--tree` scan in the working tree), inside the one
// `if [ "$snapshot" = 1 ]` block. Every other step runs unconditionally, at the top level, on a line
// of its own; `step` records every failure; no early exit; the run ends by failing if any step failed.

export const SNAPSHOT_STEPS: readonly string[] = ['node scripts/scan-secrets.ts --dir'];
export const WORKING_TREE_STEPS: readonly string[] = ['sh scripts/check-hooks.sh', 'node scripts/scan-secrets.ts --tree'];

/** Steps that must run in every mode (never delete a step to make the gate pass). */
export const ALWAYS_STEPS: readonly string[] = [
  'check_node',
  'node scripts/check-imports.ts',
  'node scripts/run-tests.ts --test-reporter=dot',
  'node scripts/check-manifest.ts',
  'node scripts/check-manifest.ts --api',
  'node scripts/check-synthetic.ts',
  'node scripts/check-manifest.ts --evals',
  'node evals/run.ts',
];

const SNAPSHOT_IF = 'if [ "$snapshot" = 1 ]; then';
const SNAPSHOT_SET = 'snapshot=${MJ_CHECK_SNAPSHOT:-0}';

/** The line without a trailing `# comment` (a `#` at the start or after a space, outside quotes). */
function stripComment(raw: string): string {
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(raw[i - 1] ?? ''))) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

/** Command segments of a line (quoted text blanked, split on ; && ||), each as its words. */
function segments(code: string): string[][] {
  const blanked = code.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, 'Q');
  return blanked
    .split(/;|&&|\|\|/)
    .map((s) => s.trim().split(/\s+/).filter((w) => w !== ''))
    .map((words) => {
      while (['then', 'do', 'else', '!'].includes(words[0] ?? '')) words.shift();
      return words;
    })
    .filter((words) => words.length > 0);
}

type StepCall = { n: number; depth: number; block: 'none' | 'then' | 'else'; command: string; alone: boolean };

/** Every problem with check.sh; an empty list means every step runs in every mode. */
export function gateProblems(text: string): string[] {
  const problems: string[] = [];
  const steps: StepCall[] = [];
  let depth = 0;
  let block: 'none' | 'then' | 'else' = 'none';
  let blockDepth = -1;
  let snapshotIfs = 0;
  let stepBody = '';
  let inStepFn = false;
  let lastStepLine = 0;
  let failExit = 0;

  text.split('\n').forEach((raw, i) => {
    const n = i + 1;
    const code = stripComment(raw).trim();
    if (code === '') return;

    // The snapshot switch: set once, tested once.
    if (/\$\{?snapshot\b|MJ_CHECK_SNAPSHOT/.test(code) && code !== SNAPSHOT_SET && code !== SNAPSHOT_IF) {
      problems.push(`line ${n}: only the secret-scan block may depend on the snapshot mode: ${code}`);
    }
    if (code === SNAPSHOT_IF) {
      snapshotIfs++;
      if (depth !== 0) problems.push(`line ${n}: the snapshot block must be at the top level`);
      block = 'then';
      blockDepth = depth;
    }
    if (inStepFn) stepBody += `${code}\n`;
    if (/^step\(\)\s*\{/.test(code)) inStepFn = true;

    // A step call anywhere on the line (after a case pattern, &&, || or ;) counts; only a line of its own is "alone".
    const call = /(?:^|[\s;&|()])step\s+"[^"]*"\s+(.*)$/.exec(code);
    if (call !== null) {
      steps.push({ n, depth, block, command: (call[1] ?? '').replace(/\s*;;\s*$/, '').trim(), alone: code.startsWith('step "') });
      lastStepLine = n;
    }
    for (const words of segments(code)) {
      const first = words[0] ?? '';
      if (first === 'exit' && (words[1] === undefined || words[1] === '0')) problems.push(`line ${n}: no "exit 0": the run ends with the failure summary`);
      if (first === 'exit' && words[1] === '1' && depth > 0 && n > lastStepLine) failExit = n;
      if (first === 'return' && depth === 0) problems.push(`line ${n}: "return" at the top level ends the gate early`);
      if (['if', 'case', 'for', 'while', 'until'].includes(first)) depth++;
      if (['fi', 'esac', 'done', '}'].includes(first)) {
        depth--;
        if (first === '}' && inStepFn && depth === 0) inStepFn = false;
        if (first === 'fi' && block !== 'none' && depth === blockDepth) block = 'none';
      }
      if (first === 'else' && block === 'then' && depth === blockDepth + 1) block = 'else';
      if (words[words.length - 1] === '{') depth++;
    }
    if (/^else\b/.test(code) && block === 'then' && depth === blockDepth + 1) block = 'else';
  });

  if (snapshotIfs !== 1) problems.push(`expected one "${SNAPSHOT_IF}" block, found ${snapshotIfs}`);
  if (!/if "\$@"; then/.test(stepBody) || !/failed="\$failed/.test(stepBody)) problems.push('step() must run its command and record a failure (if "$@"; then … failed="$failed …)');
  if (failExit === 0) problems.push('the run must end with the failure summary: if [ -n "$failed" ]; then … exit 1');

  const matches = (call: StepCall, cmd: string): boolean => call.command === cmd || call.command.startsWith(`${cmd} `);
  for (const call of steps) {
    if (!call.alone) problems.push(`line ${call.n}: a step runs on a line of its own, never after && or || or inside another command`);
    if (call.block === 'then' && !SNAPSHOT_STEPS.some((c) => matches(call, c))) problems.push(`line ${call.n}: only the export's secret scan runs only in the snapshot: ${call.command}`);
    if (call.block === 'else' && !WORKING_TREE_STEPS.some((c) => matches(call, c))) problems.push(`line ${call.n}: only the hooks step and the --tree scan run only in the working tree: ${call.command}`);
    if (call.block === 'none' && call.depth !== 0) problems.push(`line ${call.n}: steps run unconditionally, at the top level: ${call.command}`);
  }
  for (const cmd of SNAPSHOT_STEPS) if (!steps.some((s) => s.block === 'then' && matches(s, cmd))) problems.push(`the snapshot block has no step running "${cmd}"`);
  for (const cmd of WORKING_TREE_STEPS) if (!steps.some((s) => s.block === 'else' && matches(s, cmd))) problems.push(`the working-tree branch has no step running "${cmd}"`);
  for (const cmd of ALWAYS_STEPS) {
    if (!steps.some((s) => s.block === 'none' && s.depth === 0 && s.alone && s.command === cmd)) problems.push(`no unconditional step runs "${cmd}"`);
  }
  return problems;
}
