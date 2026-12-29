// WP-16 part 1: the planner API fails closed at start-up (review H-3, decided in C-34; C-20).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEFAULT_PIPELINE_CONFIG } from '../planner/pipeline.ts';
import { API_SPEC, CONTRACTS_VERSION } from '../../../scripts/lib/manifest.ts';
import { ApiStartupError, assertStartable, DEFAULT_API_CONFIG, MJ_CONTRACT, RUN_BUDGET_MAX_S, type ApiConfig } from './config.ts';
import { configWith, SYNTHETIC_CONFIG } from './test-support/config.ts';

const withRender = (render: Partial<ApiConfig['pipeline']['render']>): ApiConfig => configWith({ render });

describe('assertStartable', () => {
  test('a synthetic emergency number, C8 version and origin start the server', () => {
    assert.doesNotThrow(() => assertStartable(SYNTHETIC_CONFIG));
  });

  test("review H-3: with emergency_number empty (the default until FA-13) the server doesn't start", () => {
    assert.equal(DEFAULT_PIPELINE_CONFIG.render.emergency_number, null, 'the shipped default is empty');
    for (const emergency_number of [null, '', '   ']) {
      assert.throws(() => assertStartable(withRender({ emergency_number })), (e: unknown) => e instanceof ApiStartupError && /emergency_number is empty/.test((e as Error).message) && /H-3/.test((e as Error).message));
    }
  });

  test('review J-3: emergency_number must be dialable (digits, optional +, single spaces or hyphens, 2–15 digits)', () => {
    for (const ok of ['112', '+91 112', '0000-0000', '1-0-8', '12', '1 1 2', '+123456789012345']) assert.doesNotThrow(() => assertStartable(withRender({ emergency_number: ok })), ok);
    const refused: [string, string][] = [
      ['112 [VERIFY]', 'API §2.7 pasted with its marker'],
      ['TBD', 'letters'],
      ['112\u200b', 'a zero-width space'],
      ['\u2060112', 'a word joiner'],
      ['112\u00a0', 'a no-break space'],
      ['112\t', 'a tab'],
      [' 112', 'a leading space'],
      ['112 ', 'a trailing space'],
      ['000-TEST', "the contract examples' synthetic value (letters)"],
      ['(112)', 'brackets'],
      ['112--1', 'two hyphens'],
      ['112  1', 'two spaces'],
      ['1', 'one digit'],
      ['1234567890123456', '16 digits'],
      ['+', 'no digit'],
      ['+-112', 'a separator after +'],
      ['١١٢', 'non-ASCII digits'],
      ['112.1', 'a dot'],
    ];
    for (const [value, why] of refused) {
      assert.throws(
        () => assertStartable(withRender({ emergency_number: value })),
        // The message is one fixed sentence: it never repeats the value.
        (e: unknown) => e instanceof ApiStartupError && (e as Error).message === "the planner API can't start: emergency_number is not a dialable number: digits only, an optional leading +, single spaces or hyphens between digit groups, 2 to 15 digits (review J-3)",
        why,
      );
    }
  });

  test('C-20: explanation_shown true is refused (PlanView.v1 and PlanEvent.v1 pin it false)', () => {
    assert.throws(() => assertStartable(withRender({ explanation_shown: true })), /explanation_shown must be false/);
  });

  test('the C8 version, the origin list and the limits must be set; the message names settings, never values', () => {
    assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, c8_text_version: ' ' }), /c8_text_version is empty/);
    assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, allowed_origins: [] }), /allowed_origins/);
    assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, allowed_origins: ['https://app.medjourney.invalid/path'] }), /allowed_origins/);
    assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, max_concurrent_generations: 0 }), /max_concurrent_generations must be a positive integer/);
    try {
      assertStartable({ ...withRender({ emergency_number: null }), c8_text_version: '' });
      assert.fail('expected a refusal');
    } catch (e) {
      assert.doesNotMatch((e as Error).message, /0000-0000|c8\.en\.v1/);
    }
  });

  test('review K-2: a zero-filled emergency number (or hotline) starts only under the test-only setting', () => {
    const real = (render: Partial<ApiConfig['pipeline']['render']>): ApiConfig => configWith({ allow_synthetic_emergency_number: false, render });
    assert.equal(DEFAULT_API_CONFIG.allow_synthetic_emergency_number, false, 'off by default: a deployed configuration never sets it');
    for (const zeros of ['0000-0000', '00', '000 000', '+00 0000']) {
      assert.throws(() => assertStartable(real({ emergency_number: zeros })), (e: unknown) => e instanceof ApiStartupError && /zero-filled synthetic value/.test((e as Error).message) && /K-2/.test((e as Error).message) && !(e as Error).message.includes(zeros), zeros);
      assert.doesNotThrow(() => assertStartable(configWith({ allow_synthetic_emergency_number: true, render: { emergency_number: zeros } })), `${zeros} with the test-only setting`);
    }
    for (const ok of ['112', '+91 112', '1-0-8', '100']) assert.doesNotThrow(() => assertStartable(real({ emergency_number: ok })), ok);
    assert.throws(() => assertStartable(real({ emergency_number: '112', hotline: 'TBD' })), /hotline, when set, must be a dialable number/);
    assert.throws(() => assertStartable(real({ emergency_number: '112', hotline: '0000 0000' })), /hotline/);
    assert.doesNotThrow(() => assertStartable(real({ emergency_number: '112', hotline: '+91 33 1234 5678' })));
    assert.equal(SYNTHETIC_CONFIG.allow_synthetic_emergency_number, true, 'the test configuration sets it on purpose');
  });

  test('the contract defaults (API §2.7)', () => {
    assert.deepEqual(
      [DEFAULT_API_CONFIG.anon_plans_per_device_per_day, DEFAULT_API_CONFIG.chat_turns_per_plan_per_day, DEFAULT_API_CONFIG.max_concurrent_generations, DEFAULT_API_CONFIG.run_buffer_ttl_s, DEFAULT_API_CONFIG.sse_heartbeat_s, DEFAULT_API_CONFIG.anon_session_days, DEFAULT_API_CONFIG.kill_switch, DEFAULT_API_CONFIG.contract],
      [3, 30, 50, 600, 15, 30, false, MJ_CONTRACT],
    );
    assert.ok(Object.isFrozen(DEFAULT_API_CONFIG));
  });

  test('T-053 and review U-4 (T-057; API v1.2.4 §2.7): planner.run.budget_s defaults to 60 [E], whole seconds from 1 to 600; grace and flag-read timeout have ranges too', () => {
    assert.deepEqual([DEFAULT_API_CONFIG.run_budget_s, DEFAULT_API_CONFIG.run_grace_s, DEFAULT_API_CONFIG.kill_switch_read_timeout_s, RUN_BUDGET_MAX_S], [60, 2, 2, 600]);
    // 3,000,000 s would overflow Node's timer (2^31 - 1 ms) and fire at once (the reviewer's PH3).
    for (const run_budget_s of [0, -60, 1.5, Number.NaN, 601, 3_000_000, Number.POSITIVE_INFINITY]) assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, run_budget_s }), /run_budget_s must be a whole number of seconds from 1 to 600/, String(run_budget_s));
    for (const run_budget_s of [1, 60, 600]) assert.doesNotThrow(() => assertStartable({ ...SYNTHETIC_CONFIG, run_budget_s }), String(run_budget_s));
    for (const run_grace_s of [0, 61, 0.5]) assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, run_grace_s }), /run_grace_s must be a whole number of seconds from 1 to 60/);
    for (const kill_switch_read_timeout_s of [0, 31, 2.5]) assert.throws(() => assertStartable({ ...SYNTHETIC_CONFIG, kill_switch_read_timeout_s }), /kill_switch_read_timeout_s must be a whole number of seconds from 1 to 30/);
  });

  test('T-042a cross-review X-1: MJ-Contract names the planner contracts the app adopted and the frozen API contract (no docs-only patch)', () => {
    const [api, contracts] = MJ_CONTRACT.split('; ');
    assert.equal(contracts, `contracts-${CONTRACTS_VERSION}`);
    assert.ok(API_SPEC.version.startsWith(api as string), `${API_SPEC.version} vs ${api}`);
  });
});
