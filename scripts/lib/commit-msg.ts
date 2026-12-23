// Commit-message rule (WP-01; handbook §4): the attribution trailer is the
// last non-empty line, exactly. Pure function; used by scripts/check-commit-msg.ts.

export const TRAILER = 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';

/** Git's scissors line: everything below it is dropped from the message. */
const SCISSORS = /^# -+ >8 -+$/;

export type Verdict = { ok: true } | { ok: false; reason: string };

/**
 * The message as git will store it: lines after the scissors line and
 * comment lines (starting with `#`) removed, trailing whitespace trimmed,
 * empty lines dropped.
 */
export function messageLines(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (SCISSORS.test(line)) break;
    if (line.startsWith('#') || line === '') continue;
    out.push(line);
  }
  return out;
}

export function checkCommitMessage(text: string): Verdict {
  const lines = messageLines(text);
  const last = lines[lines.length - 1];
  if (last === undefined) return { ok: false, reason: 'the commit message is empty' };
  if (last !== TRAILER) {
    return { ok: false, reason: `the last non-empty line must be exactly:\n  ${TRAILER}` };
  }
  if (lines.length < 2) {
    return { ok: false, reason: 'add a summary line "<type>(<scope>): <summary>" above the trailer' };
  }
  return { ok: true };
}
