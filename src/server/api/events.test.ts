// WP-16 part 1: PlanEvent payload builders. T05-m3: every notice, chip and progress text equals the catalogue render
// with today's configuration, and each code's template and severity pass PlanEvent.v1's pins.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { NOTICE_CODES, type NoticeCode } from '../../core/contracts/types/common.ts';
import type { RenderedPlan } from '../../core/contracts/types/rendered-plan.ts';
import { noticeTemplate } from '../../core/render/catalogue.ts';
import { noticeText } from '../../core/render/render.ts';
import { clone, CONTRACTS_DIR, readContract } from '../../core/test-support/contracts.ts';
import { repoRoot } from '../../../scripts/lib/repo.ts';
import { configSlots, createProgressTracker, HUB_CITIES, NOTICE_PRIORITY, NOTICE_SEVERITY, planNoticeData, STAGE_LABELS, warningData } from './events.ts';
import { apiChecker } from './test-support/api-contracts.ts';
import { configWith, SYNTHETIC_CONFIG } from './test-support/config.ts';

const render = SYNTHETIC_CONFIG.pipeline.render;
const envelope = (type: string, data: unknown) => ({ schema_version: 'PlanEvent.v1', type, plan_id: 'pln_SYN_a', run_id: 'run_SYN_a', run_kind: 'COMPOSE', seq: 1, at: '2027-07-01T04:30:06Z', data });
/** Codes only a chat or change turn shows (scope TURN by PlanEvent.v1); a stored plan never carries them. */
const TURN_ONLY: readonly NoticeCode[] = ['EMERGENCY', 'CLINICAL_QUESTION', 'GUARANTEE_REQUEST', 'TOURISM_NOT_AVAILABLE', 'OUT_OF_SCOPE', 'OTHER_PERSON_DATA_REQUEST', 'HEALTH_DETAIL_REMINDER', 'NO_ALTERNATIVE', 'CHANGE_FAILED'];

function planWith(codes: readonly NoticeCode[], config = render): RenderedPlan {
  const p = clone(readContract('examples/RenderedPlan.E19.json')) as RenderedPlan;
  p.notices = codes.map((code) => ({ code, template_id: noticeTemplate(code, 'PLAN') }));
  p.rendered.notices = codes.map((code) => ({ code, text: noticeText(code, config) }));
  return p;
}

describe('notice payloads (PLAN scope, API §4 P1, §5)', () => {
  test('NOTICE_PRIORITY is the catalogue §1 "Priority" line, in order', () => {
    const line = readFileSync(join(CONTRACTS_DIR, 'safety', 'notice-templates.md'), 'utf8').split('\n').find((l) => l.startsWith('**Priority**')) ?? '';
    const listed = line.slice(line.indexOf(':') + 1, line.indexOf('. CLINICAL_QUESTION')).split(/·|\//).map((c) => c.trim());
    assert.deepEqual([...NOTICE_PRIORITY], listed);
  });

  test('T05-m3: every notice code a version can carry validates as a PLAN notice with its pinned template, severity and catalogue text', () => {
    const planCodes = NOTICE_CODES.filter((c) => !TURN_ONLY.includes(c));
    assert.equal(planCodes.length, 17); // v1.5 (Q17) adds PREFERRED_HOSPITAL_NOT_PLACED; API v1.1.1 does not pin it yet (T-042a pins it in v1.2)
    for (const code of planCodes) {
      const [data] = planNoticeData(planWith([code]), render);
      assert.deepEqual(apiChecker.check('PlanEvent.v1.json', envelope('notice', data)), [], code);
      assert.equal(data?.text, noticeText(code, render), code);
      assert.equal(data?.severity, NOTICE_SEVERITY[code]);
    }
    assert.equal(Object.keys(NOTICE_SEVERITY).length, NOTICE_CODES.length);
  });

  test('sent in priority order; the stored order is untouched; configuration slots follow what was filled', () => {
    const plan = planWith(['STALE_DATA', 'MISSING_DATA_VISA_ROUTE', 'HOLD_COUNTRY']);
    assert.deepEqual(planNoticeData(plan, render).map((n) => n.code), ['HOLD_COUNTRY', 'MISSING_DATA_VISA_ROUTE', 'STALE_DATA']);
    assert.deepEqual(plan.notices.map((n) => n.code), ['STALE_DATA', 'MISSING_DATA_VISA_ROUTE', 'HOLD_COUNTRY']);
    assert.deepEqual(configSlots('ntc_hold_country.v2', render), ['REPLY_TIME']);
    assert.deepEqual(configSlots('ntc_hold_country.v2', { reply_time: null, hotline: null }), [], 'a dropped slot is not listed');
    assert.deepEqual(configSlots('ntc_emergency.v2', { reply_time: null, hotline: null }), ['EMERGENCY_NUMBER']);
    assert.deepEqual(configSlots('ntc_emergency.v2', { reply_time: null, hotline: '000-TEST-LINE' }), ['HOTLINE', 'EMERGENCY_NUMBER']);
    const noReply = configWith({ render: { reply_time: null } }).pipeline.render;
    const [hold] = planNoticeData(planWith(['HOLD_COUNTRY'], noReply), noReply);
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', envelope('notice', hold)), []);
  });

  test('a stored version whose rendered notices disagree with its notices is refused, not sent', () => {
    const plan = planWith(['HOLD_COUNTRY']);
    plan.rendered.notices = [{ code: 'STALE_DATA', text: 'x' }];
    assert.throws(() => planNoticeData(plan, render), /does not match/);
  });
});

describe('progress payloads (API §5.1)', () => {
  test('each label once, in order; checking_hospitals waits until retrieval starts (J-7) and names its first stage; [HUB_CITY] filled', () => {
    const t = createProgressTracker();
    const out = (['screening', 'retrieving', 'scheduling', 'generating_options', 'composing', 'validating', 'composing', 'costing', 'rendering'] as const).map((s) => t.next(s, 'BOM'));
    assert.deepEqual(out.map((d) => d?.label_key ?? null), [null, 'checking_hospitals', 'visa_timing', 'pricing', 'composing', null, null, null, null]);
    assert.deepEqual([out[1]?.stage, out[1]?.done_text], ['screening', 'Checked verified hospitals in Mumbai']);
    for (const d of out) if (d !== null) assert.deepEqual(apiChecker.check('PlanEvent.v1.json', envelope('progress', d)), [], d.label_key);
    assert.equal(STAGE_LABELS.rendering, 'composing');
  });

  test('review J-7: a run stopped at the screen gets no progress, even with a hub; with no hub (or no city) the hub label is skipped', () => {
    const stopped = createProgressTracker();
    assert.equal(stopped.next('screening', 'BOM'), null, 'a hold by nationality (E59: residence KE) has a hub but checks no hospital');
    const t = createProgressTracker();
    assert.equal(t.next('screening', null), null);
    assert.equal(t.next('retrieving', 'DEL'), null);
    assert.equal(t.next('scheduling', null)?.label_key, 'visa_timing');
    assert.equal(t.next('retrieving', 'CCU'), null, 'never goes back');
  });

  test('HUB_CITIES are the seed’s ACTIVE hubs (decision D2) and the contracts’ hub record', () => {
    const hubs = JSON.parse(readFileSync(join(repoRoot, 'fixtures', 'seed', 'hubs.json'), 'utf8')) as { rows: { code: string; city: string; status: string }[] };
    assert.deepEqual(HUB_CITIES, Object.fromEntries(hubs.rows.filter((r) => r.status === 'ACTIVE').map((r) => [r.code, r.city])));
    assert.equal(HUB_CITIES[(readContract('examples/CandidateSet.E01.json') as { hub: { code: string; city: string } }).hub.code], 'Kolkata');
  });
});

describe('warning payloads (PC-2)', () => {
  test('the chip as rendered.warnings stores it; a BLOCK warning is never sent', () => {
    const plan = clone(readContract('examples/RenderedPlan.E01.json')) as RenderedPlan;
    const data = warningData(plan, 0, true);
    assert.deepEqual(apiChecker.check('PlanEvent.v1.json', envelope('warning', data)), []);
    assert.deepEqual([data.code, data.shown, data.text, data.template_id], ['RETURN_UNSCHEDULED', true, 'Return flight: date not set until your hospital says you can travel', 'chip_return_unscheduled.v1']);
    assert.throws(() => warningData(readContract('examples/RenderedPlan.E19.json') as RenderedPlan, 0, true), /BLOCK/);
  });
});
