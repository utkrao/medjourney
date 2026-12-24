// Test support (WP-16): a startable API configuration with synthetic values only.

import { DEFAULT_PIPELINE_CONFIG } from '../../planner/pipeline.ts';
import { DEFAULT_API_CONFIG, type ApiConfig } from '../config.ts';

/** The test origin (a reserved .invalid name). */
export const ORIGIN = 'https://app.medjourney.invalid';

/**
 * Startable: a zero-filled synthetic emergency number (contracts README §3) in the dialable shape review J-3 requires,
 * allowed only because this test configuration sets the test-only allow_synthetic_emergency_number (review K-2), and
 * the example's C8 version.
 */
export const SYNTHETIC_EMERGENCY_NUMBER = '0000-0000';

export const SYNTHETIC_CONFIG: ApiConfig = Object.freeze({
  ...DEFAULT_API_CONFIG,
  allow_synthetic_emergency_number: true,
  c8_text_version: 'c8.en.v1',
  consent_text_versions: { c1: 'c1.en.v1', c2: 'c2.en.v1', c3: 'c3.en.v1', c7: 'c7.en.v1' }, // synthetic versions, as the API examples
  allowed_origins: [ORIGIN],
  pipeline: { ...DEFAULT_PIPELINE_CONFIG, render: { ...DEFAULT_PIPELINE_CONFIG.render, emergency_number: SYNTHETIC_EMERGENCY_NUMBER } },
});

/** SYNTHETIC_CONFIG with some settings changed (render settings merged). */
export function configWith(over: Partial<Omit<ApiConfig, 'pipeline'>> & { render?: Partial<ApiConfig['pipeline']['render']>; pipeline?: Partial<ApiConfig['pipeline']> } = {}): ApiConfig {
  const { render, pipeline, ...rest } = over;
  return { ...SYNTHETIC_CONFIG, ...rest, pipeline: { ...SYNTHETIC_CONFIG.pipeline, ...pipeline, render: { ...SYNTHETIC_CONFIG.pipeline.render, ...render } } };
}
