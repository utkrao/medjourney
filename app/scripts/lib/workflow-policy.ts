// CI workflow policy (T-049; F-36(2), C-52): the rules .github/workflows/check.yml keeps. Pure:
// workflow text in, problems out. It reads the small YAML subset the workflow uses line by line
// (no YAML package before WP-12), so it is strict about layout: two-space indents, one key per line.

export const WORKFLOW_PATH = '.github/workflows/check.yml';

/** The only actions the workflow may use, each pinned to a full commit SHA. */
export const ALLOWED_ACTIONS: readonly string[] = ['actions/checkout', 'actions/setup-node'];

/** The run steps the workflow must have: the trailer check (C-52), the commit secret scan (T-055 S-5) and the gate. */
export const REQUIRED_RUNS: readonly string[] = ['node app/scripts/check-trailers.ts', 'node app/scripts/scan-commits.ts', 'sh app/scripts/check.sh'];

type Line = { n: number; indent: number; text: string };

/** The line without a trailing `# comment` (a `#` at the start or after a space, outside quotes). */
function stripComment(raw: string): string {
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === '#' && (i === 0 || raw[i - 1] === ' ')) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

function codeLines(text: string): Line[] {
  const out: Line[] = [];
  text.split('\n').forEach((raw, i) => {
    const code = stripComment(raw).replace(/\s+$/, '');
    if (code.trim() === '') return;
    out.push({ n: i + 1, indent: code.length - code.trimStart().length, text: code.trim() });
  });
  return out;
}

/** `key: value` → [key, value]; list items (`- key: value`) lose the dash. */
function keyValue(text: string): [string, string] | null {
  const m = /^(?:-\s+)?([A-Za-z0-9_-]+|'[^']*'|"[^"]*")\s*:(?:\s+(.*))?$/.exec(text);
  if (m === null) return null;
  return [(m[1] ?? '').replace(/^['"]|['"]$/g, ''), (m[2] ?? '').trim()];
}

/** The lines inside the top-level `key:` block, or null when the key is missing. */
function topBlock(lines: readonly Line[], key: string): Line[] | null {
  const start = lines.findIndex((l) => l.indent === 0 && keyValue(l.text)?.[0] === key);
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.indent === 0);
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

/** Keys at the block's own (smallest) indent. */
function childKeys(block: readonly Line[]): string[] {
  if (block.length === 0) return [];
  const indent = Math.min(...block.map((l) => l.indent));
  return block.filter((l) => l.indent === indent).flatMap((l) => keyValue(l.text)?.[0] ?? []);
}

/** The lines under `block[i]` (more indented), up to the next line at its indent or less. */
function childrenOf(block: readonly Line[], i: number): Line[] {
  const head = block[i];
  const out: Line[] = [];
  if (head === undefined) return out;
  for (const l of block.slice(i + 1)) {
    if (l.indent <= head.indent) break;
    out.push(l);
  }
  return out;
}

type Step = { n: number; keys: Map<string, string> };

/** The job's steps: each list item under `steps:` with its own keys (not those of nested `with:` blocks). */
function stepsOf(lines: readonly Line[]): Step[] {
  const at = lines.findIndex((l) => keyValue(l.text)?.[0] === 'steps');
  const block = at < 0 ? [] : childrenOf(lines, at);
  const itemIndent = Math.min(...block.filter((l) => l.text.startsWith('- ')).map((l) => l.indent));
  const steps: Step[] = [];
  for (const l of block) {
    if (l.indent === itemIndent && l.text.startsWith('- ')) steps.push({ n: l.n, keys: new Map() });
    const step = steps[steps.length - 1];
    if (step === undefined) continue;
    const own = l.indent === itemIndent || l.indent === itemIndent + 2;
    const kv = keyValue(l.text);
    if (own && kv !== null) step.keys.set(kv[0], kv[1]);
  }
  return steps;
}

/** The only `if:` a check step after the trailer check may carry, so it still runs when an earlier check failed. */
export const ALLOWED_IF = 'success() || failure()';

/** Every problem with the workflow; an empty list means it keeps the policy. */
export function workflowProblems(text: string): string[] {
  const problems: string[] = [];
  const lines = codeLines(text);
  const values = (key: string): Line[] => lines.filter((l) => keyValue(l.text)?.[0] === key);

  // Triggers: every push to a branch and every pull request; never pull_request_target.
  const on = topBlock(lines, 'on');
  if (on === null) problems.push('no top-level "on:" block');
  else {
    const triggers = childKeys(on);
    for (const t of ['push', 'pull_request']) if (!triggers.includes(t)) problems.push(`"on:" has no ${t} trigger`);
    for (const t of triggers) if (t !== 'push' && t !== 'pull_request') problems.push(`"on:" has a ${t} trigger: only push and pull_request run the workflow`);
    // T-055 S-2: no filter may narrow the runs (paths, paths-ignore, branches-ignore, tags, types).
    on.forEach((l, i) => {
      const kv = keyValue(l.text);
      if (kv === null || l.indent !== Math.min(...on.map((x) => x.indent))) return;
      const children = childrenOf(on, i).map((c) => keyValue(c.text)?.[0] ?? c.text);
      if (kv[0] === 'push' && (kv[1] !== '' || children.join() !== 'branches')) problems.push(`push takes only branches: ['**'] (no other filter)`);
      if (kv[0] === 'pull_request' && (kv[1] !== '' || children.length > 0)) problems.push('pull_request takes no filter (no paths, branches, tags or types)');
    });
    const push = on.findIndex((l) => keyValue(l.text)?.[0] === 'push');
    const pushBlock: Line[] = [];
    for (const l of push < 0 ? [] : on.slice(push + 1)) {
      if (l.indent <= (on[push]?.indent ?? 0)) break;
      pushBlock.push(l);
    }
    const branches = pushBlock.find((l) => keyValue(l.text)?.[0] === 'branches');
    if (push >= 0 && (branches === undefined || !/^\[\s*['"]\*\*['"]\s*\]$/.test(keyValue(branches.text)?.[1] ?? ''))) {
      problems.push(`push must run on every branch: branches: ['**']`);
    }
  }
  if (lines.some((l) => /pull_request_target|workflow_run/.test(l.text))) problems.push('pull_request_target and workflow_run are not allowed');

  // Permissions: read-only at the top, nowhere else.
  const permissions = topBlock(lines, 'permissions');
  if (permissions === null || permissions.length !== 1 || permissions[0]?.text !== 'contents: read') {
    problems.push('top-level permissions must be exactly "contents: read"');
  }
  for (const l of values('permissions')) if (l.indent > 0) problems.push(`line ${l.n}: permissions are set once, at the top`);
  for (const l of lines) if (/:\s*write(-all)?\b|read-all/.test(l.text)) problems.push(`line ${l.n}: write permission`);

  // No stored credentials and no environment values.
  for (const l of lines) if (/\bsecrets\b/.test(l.text)) problems.push(`line ${l.n}: references stored credentials (secrets)`);
  for (const l of values('env')) problems.push(`line ${l.n}: env: is not allowed (no environment values)`);

  // Actions: GitHub's checkout and setup-node only, each pinned to a full commit SHA with its version.
  const raw = text.split('\n');
  const used = new Set<string>();
  for (const l of values('uses')) {
    const value = keyValue(l.text)?.[1] ?? '';
    const m = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)@([0-9a-f]{40})$/.exec(value);
    if (m === null) {
      problems.push(`line ${l.n}: uses ${value || '(empty)'} is not pinned to a 40-character commit SHA`);
      continue;
    }
    used.add(m[1] ?? '');
    if (!ALLOWED_ACTIONS.includes(m[1] ?? '')) problems.push(`line ${l.n}: ${m[1]} is not one of ${ALLOWED_ACTIONS.join(', ')}`);
    if (!/#\s*v\d+(\.\d+){0,2}\s*$/.test(raw[l.n - 1] ?? '')) problems.push(`line ${l.n}: the pinned SHA needs its version in a comment (# vX.Y.Z)`);
  }
  for (const a of ALLOWED_ACTIONS) if (!used.has(a)) problems.push(`${a} is not used`);

  // Run steps: single commands, no expressions; the trailer check and the gate are both there.
  const runs = values('run').map((l) => ({ n: l.n, value: keyValue(l.text)?.[1] ?? '' }));
  for (const r of runs) {
    if (r.value === '' || r.value.startsWith('|') || r.value.startsWith('>')) problems.push(`line ${r.n}: run steps are single commands`);
    if (r.value.includes('${{')) problems.push(`line ${r.n}: no expressions in run steps`);
  }
  for (const want of REQUIRED_RUNS) if (!runs.some((r) => r.value === want)) problems.push(`no step runs "${want}"`);
  // T-055 S-2: the checks decide the run. Only the required run steps, in order (another step could
  // change check.sh before the gate runs); `if:` only on the checks after the trailer check, and only
  // ALLOWED_IF; no continue-on-error, shell, working-directory or defaults anywhere; no `if:` on the job.
  const order = runs.map((r) => r.value);
  if (order.join('\n') !== REQUIRED_RUNS.join('\n')) problems.push(`run steps must be exactly, in order: ${REQUIRED_RUNS.join('; ')}`);
  for (const step of stepsOf(lines)) {
    const cond = step.keys.get('if');
    if (cond === undefined) continue;
    const run = step.keys.get('run') ?? '';
    const later = REQUIRED_RUNS.indexOf(run) > 0;
    if (!later || cond !== ALLOWED_IF) problems.push(`line ${step.n}: if: ${cond}: only the checks after the trailer check may have an if:, and only "${ALLOWED_IF}"`);
  }
  for (const key of ['continue-on-error', 'shell', 'working-directory', 'defaults']) {
    for (const l of values(key)) problems.push(`line ${l.n}: ${key} is not allowed (the checks must decide the run as written)`);
  }

  // Checkout and Node set-up.
  const option = (key: string, want: string): void => {
    if (!values(key).some((l) => keyValue(l.text)?.[1] === want)) problems.push(`${key}: ${want} is missing`);
  };
  option('persist-credentials', 'false');
  option('fetch-depth', '0');
  option('node-version-file', 'app/.nvmrc');

  // One job on a GitHub-hosted Linux runner, with a timeout; superseded runs are cancelled.
  const jobs = topBlock(lines, 'jobs');
  const jobNames = jobs === null ? [] : childKeys(jobs);
  if (jobNames.length !== 1) problems.push(`expected one job, found ${jobNames.length}`);
  if (jobs !== null) {
    const jobIndent = Math.min(...jobs.map((l) => l.indent));
    jobs.forEach((l, i) => {
      if (l.indent !== jobIndent) return;
      const own = childrenOf(jobs, i);
      const keyIndent = Math.min(...own.map((c) => c.indent));
      for (const c of own) if (c.indent === keyIndent && keyValue(c.text)?.[0] === 'if') problems.push(`line ${c.n}: if: on the job is not allowed`);
    });
  }
  if (!values('runs-on').some((l) => /^ubuntu-[\w.]+$/.test(keyValue(l.text)?.[1] ?? ''))) problems.push('runs-on must be a GitHub-hosted Ubuntu runner');
  const timeout = Number(keyValue(values('timeout-minutes')[0]?.text ?? '')?.[1]);
  if (!(timeout > 0 && timeout <= 60)) problems.push('timeout-minutes must be set (1 to 60)');
  const concurrency = topBlock(lines, 'concurrency');
  const concurrencyKeys = concurrency === null ? [] : childKeys(concurrency);
  if (!concurrencyKeys.includes('group') || !concurrencyKeys.includes('cancel-in-progress')) {
    problems.push('concurrency needs a group and cancel-in-progress');
  }
  return problems;
}
