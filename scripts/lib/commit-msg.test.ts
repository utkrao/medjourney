import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkCommitMessage, messageLines, TRAILER } from './commit-msg.ts';

const ok = (text: string): boolean => checkCommitMessage(text).ok;

test('accepts a summary, a body and the trailer last', () => {
  assert.ok(ok(`feat(money): add outward rounding\n\nDeviations: none.\n\n${TRAILER}\n`));
  assert.ok(ok(`fix(gate): one line\n\n${TRAILER}`));
});

test('ignores trailing blank lines, git comments, CRLF and the scissors section', () => {
  assert.ok(ok(`docs(adr): x\r\n\r\n${TRAILER}\r\n\r\n`));
  assert.ok(ok(`docs(adr): x\n\n${TRAILER}\n\n# Please enter the commit message.\n#\n`));
  assert.ok(ok(`docs(adr): x\n\n${TRAILER}\n# ------------------------ >8 ------------------------\ndiff --git a/x b/x\n+added\n`));
});

test('blocks a message without the trailer', () => {
  const v = checkCommitMessage('feat(x): no trailer\n');
  assert.equal(v.ok, false);
  assert.match(v.ok ? '' : v.reason, /last non-empty line must be exactly/);
});

test('blocks a trailer that is not the last non-empty line', () => {
  assert.equal(ok(`feat(x): y\n\n${TRAILER}\nSigned-off-by: someone\n`), false);
});

test('blocks a trailer that is not exact', () => {
  assert.equal(ok(`feat(x): y\n\n${TRAILER.replace('Co-Authored-By', 'Co-authored-by')}\n`), false);
  assert.equal(ok(`feat(x): y\n\n  ${TRAILER}\n`), false);
  assert.equal(ok(`feat(x): y\n\n${TRAILER.replace('5.5', '5.6')}\n`), false);
});

test('blocks an empty message and a trailer-only message', () => {
  assert.equal(ok(''), false);
  assert.equal(ok('# only comments\n'), false);
  const v = checkCommitMessage(`${TRAILER}\n`);
  assert.equal(v.ok, false);
  assert.match(v.ok ? '' : v.reason, /summary line/);
});

test('messageLines drops comments and blank lines and keeps order', () => {
  assert.deepEqual(messageLines('a\n\n# c\nb  \n'), ['a', 'b']);
});
