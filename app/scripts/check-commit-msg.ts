// commit-msg gate (WP-01): the attribution trailer is the last non-empty line.
//   node scripts/check-commit-msg.ts <message-file>
// Rule lives in scripts/lib/commit-msg.ts. Exit code 1 if the message fails.

import { readFileSync } from 'node:fs';
import { checkCommitMessage } from './lib/commit-msg.ts';

export function main(argv: readonly string[]): number {
  const file = argv[0];
  if (file === undefined) {
    console.error('usage: node scripts/check-commit-msg.ts <message-file>');
    return 2;
  }
  const verdict = checkCommitMessage(readFileSync(file, 'utf8'));
  if (verdict.ok) return 0;
  console.error(`BLOCKED (commit-msg): ${verdict.reason}`);
  console.error('Convention: docs/git-workflow.md');
  return 1;
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2));
