// WP-16 part 1: the planner API fails closed at start-up (review H-3, decided in C-34; C-20).

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DEFAULT_PIPELINE_CONFIG } from '../planner/pipeline.ts';
import { ApiStartupError, assertStartable, DEFAULT_API_CONFIG, type ApiConfig } from './config.ts';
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
      assert.doesNotMatch((e as Error).message, /000-TEST|c8\.en\.v1/);
    }
  });

  test('the contract defaults (API §2.7)', () => {
    assert.deepEqual(
      [DEFAULT_API_CONFIG.anon_plans_per_device_per_day, DEFAULT_API_CONFIG.chat_turns_per_plan_per_day, DEFAULT_API_CONFIG.max_concurrent_generations, DEFAULT_API_CONFIG.run_buffer_ttl_s, DEFAULT_API_CONFIG.sse_heartbeat_s, DEFAULT_API_CONFIG.anon_session_days, DEFAULT_API_CONFIG.kill_switch, DEFAULT_API_CONFIG.contract],
      [3, 30, 50, 600, 15, 30, false, 'api-v1.1; contracts-v1.4'],
    );
    assert.ok(Object.isFrozen(DEFAULT_API_CONFIG));
  });
});
