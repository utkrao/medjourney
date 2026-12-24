// Q13 (contracts v1.5 README §6.4a): the missing-information allow-list from the request.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { clone, readContract } from '../test-support/contracts.ts';
import { missingInfoFields } from './missing-info.ts';

const E01 = readContract('examples/PlanRequest.E01.json') as PlanRequest;

describe('missingInfoFields (Q13)', () => {
  test('E01: no hospital chosen, no budget, no stay preferences → those three, in Common order', () => {
    assert.deepEqual(missingInfoFields(E01), ['hospital_choice', 'budget', 'stay_preferences']);
  });

  test('every field opens exactly when the request leaves it unanswered', () => {
    const r = clone(E01);
    r.timing = { mode: 'FLEXIBLE' };
    r.procedure = { code: r.procedure.code, not_sure: true };
    delete r.origin.airport;
    r.travellers.mobility = [];
    delete r.travellers.languages;
    delete r.preferences?.package;
    assert.deepEqual(missingInfoFields(r), ['hospital_choice', 'travel_dates', 'budget', 'package_tier', 'mobility_needs', 'procedure', 'origin_airport', 'stay_preferences', 'spoken_languages']);
    const full = clone(E01);
    full.budget = { currency: 'USD', max: 9000 };
    full.preferences = { ...full.preferences, hospital_ids: ['hosp_ccu_T01'], stay: ['KITCHEN'] };
    assert.deepEqual(missingInfoFields(full), [], 'a fully answered request allows no missing-information line');
  });

  test('attendant_count is never allowed: PlanRequest.v1 requires travellers.attendants', () => {
    const r = clone(E01);
    r.travellers.attendants = 0;
    assert.ok(!missingInfoFields(r).includes('attendant_count'));
  });
});
