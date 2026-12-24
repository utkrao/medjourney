// Test support (WP-16): a startable API configuration with synthetic values only.

import { DEFAULT_PIPELINE_CONFIG } from '../../planner/pipeline.ts';
import { DEFAULT_API_CONFIG, type ApiConfig } from '../config.ts';

/** The test origin (a reserved .invalid name). */
export const ORIGIN = 'https://app.medjourney.invalid';

/** Startable: the emergency number is the contract's synthetic 000-TEST (API §2.7), the C8 version the example's. */
export const SYNTHETIC_CONFIG: ApiConfig = Object.freeze({
  ...DEFAULT_API_CONFIG,
  c8_text_version: 'c8.en.v1',
  allowed_origins: [ORIGIN],
  pipeline: { ...DEFAULT_PIPELINE_CONFIG, render: { ...DEFAULT_PIPELINE_CONFIG.render, emergency_number: '000-TEST' } },
});

/** SYNTHETIC_CONFIG with some settings changed (render settings merged). */
export function configWith(over: Partial<Omit<ApiConfig, 'pipeline'>> & { render?: Partial<ApiConfig['pipeline']['render']>; pipeline?: Partial<ApiConfig['pipeline']> } = {}): ApiConfig {
  const { render, pipeline, ...rest } = over;
  return { ...SYNTHETIC_CONFIG, ...rest, pipeline: { ...SYNTHETIC_CONFIG.pipeline, ...pipeline, render: { ...SYNTHETIC_CONFIG.pipeline.render, ...render } } };
}
