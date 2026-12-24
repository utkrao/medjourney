// PC-7 (contracts README §7.3; C-45; T-042c): generateOptionSets with locked items, on variations of the E01 contract
// fixtures. Every result is checked against OptionSets.v1. Expected values were worked out by hand from OptionSets.E01
// and CandidateSet.E01 before running (stays T01 45–60, T04 50–70 a night; E01 option A = hosp_ccu_T01).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { OptionSetsItemDates, OptionSetsOptionSet } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import { createChecker, formatErrors } from '../contracts/checker.ts';
import { buildOptionRuleFacts } from '../rules/facts.ts';
import { runRules } from '../rules/run.ts';
import { clone, loadSchemas, readContract } from '../test-support/contracts.ts';
import { DEFAULT_PLANNER_CONFIG } from './config.ts';
import { generateOptionSets, type GenerateResult } from './generate.ts';
import { LockedItemBlockError, runRulesWithPins, type LockedOption } from './pins.ts';

const REQUEST = readContract('examples/PlanRequest.E01.json') as PlanRequest;
const CS = readContract('examples/CandidateSet.E01.json') as CandidateSet;
const checker = createChecker(loadSchemas());

function gen(locked?: readonly LockedOption[], edit: (r: PlanRequest, cs: CandidateSet) => void = () => {}): GenerateResult {
  const request = clone(REQUEST);
  const cs = clone(CS);
  edit(request, cs);
  const result = generateOptionSets({ request, candidateSet: cs, optionSetsId: 'os_unit_test', ...(locked === undefined ? {} : { locked }) });
  const errors = checker.check('OptionSets.v1.json', result.optionSets);
  assert.equal(errors.length, 0, formatErrors(errors));
  return result;
}
const base = gen();
const opt = (r: GenerateResult, id: string) => r.optionSets.option_sets.find((o) => o.option_set_id === id) as OptionSetsOptionSet;
const item = (o: OptionSetsOptionSet, key: string) => o.items.find((i) => i.item_key === key);
const slot = (o: OptionSetsOptionSet, name: string) => o.slots.find((s) => s.slot === name);
const dates = (o: OptionSetsOptionSet, key: string): OptionSetsItemDates => structuredClone(item(o, key)?.dates as OptionSetsItemDates);
const lockA = (items: LockedOption['items'], warns: LockedOption['warns'] = []): LockedOption[] => [{ hospital_id: 'hosp_ccu_T01', items, warns }];

describe('PC-7: nothing locked changes nothing', () => {
  it('E01 is unchanged with no `locked` and with an empty one; the pin audit is empty', () => {
    const empty = gen([]);
    assert.deepEqual(empty.optionSets, base.optionSets);
    assert.deepEqual(empty.costs, base.costs);
    assert.deepEqual(empty.labels, base.labels);
    assert.deepEqual(base.pins, { options: [], unpinned: [] });
    assert.ok(base.optionSets.option_sets.every((o) => o.items.every((i) => i.fixed_by !== 'LOCKED_BY_USER')));
  });

  it('runRulesWithPins without pins is runRules in AI_DRAFT', () => {
    for (const o of base.optionSets.option_sets) {
      const facts = buildOptionRuleFacts({ optionSets: base.optionSets, option: o, candidateSet: CS, request: REQUEST, activeHubs: DEFAULT_PLANNER_CONFIG.active_hubs, config: DEFAULT_PLANNER_CONFIG.rules });
      assert.deepEqual(runRulesWithPins(facts, DEFAULT_PLANNER_CONFIG.rules, undefined), runRules(facts, 'AI_DRAFT', DEFAULT_PLANNER_CONFIG.rules));
    }
  });
});

describe('PC-7: a locked slot item is pinned', () => {
  it('a locked recovery stay keeps its provider and dates, fixed_by LOCKED_BY_USER, its slot OPEN with that one candidate at rank 1', () => {
    const r = gen(lockA([{ item_key: 'stay_recovery', provider_ref: 'stay_ccu_T04', dates: dates(opt(base, 'opt_A'), 'stay_recovery') }]));
    const a = opt(r, 'opt_A');
    const it = item(a, 'stay_recovery');
    assert.deepEqual([it?.fixed_by, it?.provider_ref, it?.dates, it?.quantities.nights_low, it?.quantities.nights_high], ['LOCKED_BY_USER', 'stay_ccu_T04', dates(opt(base, 'opt_A'), 'stay_recovery'), 11, 15]);
    // T04's own codes for option A (1.2 km to T01, kitchen, Bengali); no comparative code on a single pinned candidate.
    assert.deepEqual(slot(a, 'STAY_RECOVERY'), { slot: 'STAY_RECOVERY', item_id: 'it_A_stay_recovery', required: true, state: 'OPEN', candidates: [{ candidate_id: 'stay_ccu_T04', rank: 1, eligible_reason_codes: ['NEAR_HOSPITAL', 'KITCHEN', 'LANGUAGE_MATCH'] }] });
    assert.deepEqual(slot(a, 'STAY_PRE'), slot(opt(base, 'opt_A'), 'STAY_PRE'), 'the pre-op stay is not locked');
    assert.deepEqual(opt(r, 'opt_B'), opt(base, 'opt_B'));
    assert.deepEqual(opt(r, 'opt_C'), opt(base, 'opt_C'));
    // T04 is dearer than T01 (US$50–70 vs 45–60 a night): the option's cost follows the pinned provider.
    assert.ok(a.provisional_totals.excl_hospital.low_minor > opt(base, 'opt_A').provisional_totals.excl_hospital.low_minor);
    assert.deepEqual(r.pins, { options: [{ option_id: 'opt_A', item_ids: ['it_A_stay_recovery'], rule_refs: ['D2'], warns: [] }], unpinned: [] });
  });

  it('a lock follows its hospital to the new option, whatever its letter (reading 1)', () => {
    const r = gen([{ hospital_id: 'hosp_ccu_T03', items: [{ item_key: 'transfer', provider_ref: 'cab_ccu_T02', dates: dates(opt(base, 'opt_C'), 'transfer') }], warns: [] }]);
    const c = opt(r, 'opt_C');
    assert.deepEqual([c.hospital_id, item(c, 'transfer')?.fixed_by, slot(c, 'TRANSFER')?.candidates], ['hosp_ccu_T03', 'LOCKED_BY_USER', [{ candidate_id: 'cab_ccu_T02', rank: 1, eligible_reason_codes: ['ACCESSIBLE'] }]]);
    assert.deepEqual(opt(r, 'opt_A'), opt(base, 'opt_A'));
  });

  it('a provider no longer retrievable is unpinned and flagged NEEDS_COORDINATOR; the slot keeps the generator\'s candidates', () => {
    const r = gen(lockA([{ item_key: 'stay_recovery', provider_ref: 'stay_ccu_T99', dates: dates(opt(base, 'opt_A'), 'stay_recovery') }]));
    const a = opt(r, 'opt_A');
    assert.deepEqual([item(a, 'stay_recovery')?.fixed_by, item(a, 'stay_recovery')?.flags], ['SLOT_SELECTION', ['NEEDS_COORDINATOR']]);
    assert.deepEqual(slot(a, 'STAY_RECOVERY'), slot(opt(base, 'opt_A'), 'STAY_RECOVERY'));
    assert.deepEqual(r.pins, { options: [], unpinned: [{ hospital_id: 'hosp_ccu_T01', item_key: 'stay_recovery', reason: 'NOT_RETRIEVABLE' }] });
  });

  it('a stay that no longer passes D10 for the travellers is not retrievable (reading 3)', () => {
    // A wheelchair user: T04 has no accessible room, so it leaves the pool.
    const r = gen(lockA([{ item_key: 'stay_recovery', provider_ref: 'stay_ccu_T04', dates: dates(opt(base, 'opt_A'), 'stay_recovery') }]), (req) => { req.travellers.mobility = ['WHEELCHAIR']; });
    assert.deepEqual(r.pins.unpinned, [{ hospital_id: 'hosp_ccu_T01', item_key: 'stay_recovery', reason: 'NOT_RETRIEVABLE' }]);
    assert.ok(item(opt(r, 'opt_A'), 'stay_recovery')?.flags.includes('NEEDS_COORDINATOR'));
  });

  it('a locked item the new option has no item for, and a lock whose hospital gets no option, are reported', () => {
    const r = gen([
      { hospital_id: 'hosp_ccu_T01', items: [{ item_key: 'interpreter', provider_ref: 'int_ccu_T01', dates: dates(opt(base, 'opt_A'), 'hospital_consult') }], warns: [] },
      { hospital_id: 'hosp_ccu_T09', items: [{ item_key: 'stay_pre', provider_ref: 'stay_ccu_T01', dates: dates(opt(base, 'opt_A'), 'stay_pre') }], warns: [] },
    ]);
    assert.deepEqual(r.optionSets.option_sets, base.optionSets.option_sets);
    assert.deepEqual(r.pins.unpinned, [
      { hospital_id: 'hosp_ccu_T01', item_key: 'interpreter', reason: 'NOT_IN_OPTION' },
      { hospital_id: 'hosp_ccu_T09', item_key: 'stay_pre', reason: 'HOSPITAL_NOT_IN_PLAN' },
    ]);
  });
});

describe('PC-7: dates, followers and the rule-context exception', () => {
  // E01 option A: the flight lands 15 Jul, the first appointment is 16 Jul (contracts §7.1's first example: +1 day).
  const movedFlight = (): OptionSetsItemDates => ({ ...dates(opt(base, 'opt_A'), 'flight_out'), start: '2027-07-16', start_latest: '2027-07-16', end: '2027-07-16', end_latest: '2027-07-16' });
  const parentWarns: LockedOption['warns'] = [{ rule_ref: 'D1', code: 'ARRIVAL_TOO_LATE' }, { rule_ref: 'D11', code: 'FLIGHT_LANDS_TOO_LATE' }];

  it('a locked flight the user moved keeps its date; the pre-op stay and the pickup follow it one level; the parent\'s USER_EDIT WARNs stay WARN, with CONFLICT on the flight', () => {
    const r = gen(lockA([{ item_key: 'flight_out', provider_ref: 'agent_T01', dates: movedFlight() }], parentWarns));
    const a = opt(r, 'opt_A');
    assert.deepEqual([item(a, 'flight_out')?.fixed_by, item(a, 'flight_out')?.dates.start, item(a, 'flight_out')?.flags], ['LOCKED_BY_USER', '2027-07-16', ['CONFLICT']]);
    assert.deepEqual([item(a, 'stay_pre')?.dates.start, item(a, 'stay_pre')?.quantities.nights_low, item(a, 'stay_pre')?.quantities.nights_high], ['2027-07-16', 1, 2], 'stay before admission: 2–3 nights become 1–2 (§4 P9 worked example)');
    assert.equal(item(a, 'transfer')?.dates.start, '2027-07-16');
    assert.deepEqual(item(a, 'hospital_consult')?.dates, dates(opt(base, 'opt_A'), 'hospital_consult'), 'the hospital decides its own dates');
    const shown = r.optionSets.warnings.filter((w) => w.option_id === 'opt_A' && (w.rule_ref === 'D1' || w.rule_ref === 'D11')).map((w) => `${w.rule_ref}:${w.code}:${w.severity}`);
    assert.deepEqual(shown, ['D1:ARRIVAL_TOO_LATE:WARN', 'D11:FLIGHT_LANDS_TOO_LATE:WARN']);
    assert.deepEqual(r.rules[0]?.blocked, []);
  });

  it('the same lock without those parent WARNs is a BLOCK the generator refuses (LockedItemBlockError, the caller answers 409)', () => {
    assert.throws(
      () => gen(lockA([{ item_key: 'flight_out', provider_ref: 'agent_T01', dates: movedFlight() }])),
      (e: unknown) => e instanceof LockedItemBlockError && JSON.stringify(e.blocked.map((b) => `${b.option_id}:${b.rule}`)) === JSON.stringify(['opt_A:D1', 'opt_A:D11']),
    );
  });

  it('a parent WARN with another code does not cover a new BLOCK (reading 5)', () => {
    assert.throws(() => gen(lockA([{ item_key: 'flight_out', provider_ref: 'agent_T01', dates: movedFlight() }], [{ rule_ref: 'D1', code: 'ARRIVAL_TOO_LATE' }])), (e: unknown) => e instanceof LockedItemBlockError && e.blocked.length === 1 && e.blocked[0]?.rule === 'D11');
  });

  it('a WARN that doesn\'t rest on a locked item stays AI_DRAFT: a locked recovery stay can\'t cover a moved, unlocked flight', () => {
    // The parent's D1/D11 WARNs came from an unlocked flight; only the recovery stay is locked, so the generator plans
    // the flight afresh (15 Jul) and nothing blocks.
    const r = gen(lockA([{ item_key: 'stay_recovery', provider_ref: 'stay_ccu_T01', dates: dates(opt(base, 'opt_A'), 'stay_recovery') }], parentWarns));
    assert.equal(item(opt(r, 'opt_A'), 'flight_out')?.dates.start, '2027-07-15');
    assert.equal(r.optionSets.warnings.some((w) => w.rule_ref === 'D1'), false);
  });

  it('a locked recovery stay the user shortened: nights follow its dates; its D2 night gap stays WARN only if the parent showed it', () => {
    const shortened = { ...dates(opt(base, 'opt_A'), 'stay_recovery'), end: '2027-07-31', end_latest: '2027-08-06' };
    const lock = [{ item_key: 'stay_recovery' as const, provider_ref: 'stay_ccu_T01', dates: shortened }];
    const r = gen(lockA(lock, [{ rule_ref: 'D2', code: 'NIGHT_GAP' }]));
    const it = item(opt(r, 'opt_A'), 'stay_recovery');
    assert.deepEqual([it?.quantities.nights_low, it?.quantities.nights_high, it?.flags], [10, 14, ['CONFLICT']]);
    assert.ok(r.optionSets.warnings.some((w) => w.option_id === 'opt_A' && w.rule_ref === 'D2' && w.code === 'NIGHT_GAP' && w.severity === 'WARN'));
    assert.throws(() => gen(lockA(lock)), (e: unknown) => e instanceof LockedItemBlockError && e.blocked.some((b) => b.rule === 'D2'));
  });
});

describe('PC-7: a locked hospital keeps an option (reading 1)', () => {
  // E01 plus T06, a copy of T03 with no accreditation, which wins no label (generator.test.ts, review G-3).
  const withT06 = (_r: PlanRequest, cs: CandidateSet) => {
    const t03 = cs.hospitals.find((h) => h.id === 'hosp_ccu_T03') as CandidateSet['hospitals'][number];
    cs.hospitals.push({ ...structuredClone(t03), id: 'hosp_ccu_T06', display_name: 'Test Hospital T06 (synthetic)', accreditations: [] });
  };
  const lockT06 = (): LockedOption[] => {
    const c = opt(base, 'opt_C');
    return [{ hospital_id: 'hosp_ccu_T06', items: [{ item_key: 'hospital_consult', provider_ref: 'hosp_ccu_T06', dates: dates(c, 'hospital_consult') }, { item_key: 'hospital_treatment', provider_ref: 'hosp_ccu_T06', dates: dates(c, 'hospital_treatment') }], warns: [] }];
  };

  it('placed as PATIENT_CHOICE like a chosen hospital, without PATIENT_PREFERENCE; its hospital items are LOCKED_BY_USER; no Q17 notice', () => {
    const plain = gen(undefined, withT06);
    assert.deepEqual(plain.optionSets.option_sets.map((o) => o.hospital_id), ['hosp_ccu_T01', 'hosp_ccu_T02', 'hosp_ccu_T03']);
    const r = gen(lockT06(), withT06);
    const t06 = r.optionSets.option_sets.find((o) => o.hospital_id === 'hosp_ccu_T06') as OptionSetsOptionSet;
    assert.equal(t06.label_code, 'PATIENT_CHOICE');
    assert.equal(slot(t06, 'HOSPITAL')?.candidates[0]?.eligible_reason_codes.includes('PATIENT_PREFERENCE'), false);
    assert.deepEqual([item(t06, 'hospital_consult')?.fixed_by, item(t06, 'hospital_treatment')?.fixed_by], ['LOCKED_BY_USER', 'LOCKED_BY_USER']);
    assert.equal(r.optionSets.option_sets[0]?.hospital_id, 'hosp_ccu_T01', 'the priority option is never replaced');
    assert.deepEqual([r.labels.unplacedPreferred, r.optionSets.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED')], [[], false]);
  });

  it('a locked hospital no longer considered is unplaced: the Q17 notice tells the user, the audit says why', () => {
    const r = gen(lockT06());
    assert.deepEqual(r.labels.unplacedPreferred, ['hosp_ccu_T06']);
    assert.ok(r.optionSets.screen.notices.includes('PREFERRED_HOSPITAL_NOT_PLACED'));
    assert.deepEqual(r.pins.unpinned.map((u) => `${u.item_key}:${u.reason}`), ['hospital_consult:NOT_RETRIEVABLE', 'hospital_treatment:NOT_RETRIEVABLE']);
  });
});
