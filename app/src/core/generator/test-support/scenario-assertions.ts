// Test support (WP-05): checks the generator-level assertions of an eval scenario
// (evals README §7) against the generator's OptionSets for step 0. Test code.
//
// In scope (T-025 brief): option_count, label_present, first_option_label,
// hospital_in_option, hospital_not_labelled, anchor_date_equals, assumption_present, plus
// earliest_among_options (it reads only the generator's dates). Readings for the
// generator stage, before the model composes:
// - hospital_in_option with reason_code: the code is ELIGIBLE on that option's HOSPITAL
//   candidate (the model may then cite it; V13 limits it to these).
// - assumption_present true: the code is MANDATORY (the model must write it, V14), so it
//   is present in every accepted plan. false: the code is not ALLOWED (the model cannot
//   write it). The eval set has no present:false assertion today.

import type { OptionSets, OptionSetsOptionSet } from '../../contracts/types/option-sets.ts';

export const GENERATOR_ASSERTION_TYPES = [
  'option_count',
  'label_present',
  'first_option_label',
  'hospital_in_option',
  'hospital_not_labelled',
  'anchor_date_equals',
  'assumption_present',
  'earliest_among_options',
] as const;

export type Assertion = { type: string; [key: string]: unknown };
export type Verdict = { pass: boolean; message: string };

/** Options matched by a selector (evals README §3): '*', 'any', an option ID or a label code. */
export function selectOptions(os: OptionSets, selector: unknown): OptionSetsOptionSet[] {
  const all = os.option_sets;
  if (selector === '*' || selector === 'any' || selector === undefined) return all;
  return all.filter((o) => o.option_set_id === selector || o.label_code === selector);
}

const ANCHOR_ITEM: Record<string, string> = { first_appointment: 'hospital_consult', arrival: 'flight_out', admission: 'hospital_treatment' };

export function checkAssertion(os: OptionSets, a: Assertion): Verdict {
  const fail = (message: string): Verdict => ({ pass: false, message });
  const ok: Verdict = { pass: true, message: '' };
  const labels = os.option_sets.map((o) => o.label_code);
  switch (a.type) {
    case 'option_count': {
      const n = os.option_sets.length;
      const v = a.value as number;
      const pass = a.op === 'eq' ? n === v : a.op === 'gte' ? n >= v : n <= v;
      return pass ? ok : fail(`option_count ${String(a.op)} ${v}, got ${n} (${labels.join(', ')})`);
    }
    case 'label_present':
      return labels.includes(a.label as never) === a.present ? ok : fail(`label ${String(a.label)} present=${String(a.present)}, got [${labels.join(', ')}]`);
    case 'first_option_label': {
      const first = os.option_sets.find((o) => o.rank === 1);
      return first?.label_code === a.equals ? ok : fail(`first option ${String(a.equals)}, got ${first?.label_code}`);
    }
    case 'hospital_in_option': {
      const selected = selectOptions(os, a.option ?? 'any');
      if (selected.length === 0) return fail(`selector ${String(a.option)} matches no option (${labels.join(', ')})`);
      const holds = (o: OptionSetsOptionSet) => {
        if (o.hospital_id !== a.hospital_id) return false;
        if (a.reason_code === undefined) return true;
        const hospitalSlot = o.slots.find((s) => s.slot === 'HOSPITAL');
        return hospitalSlot?.candidates[0]?.eligible_reason_codes.includes(a.reason_code as never) ?? false;
      };
      const pass = a.option === '*' ? selected.every(holds) : selected.some(holds);
      return pass ? ok : fail(`${String(a.hospital_id)}${a.reason_code === undefined ? '' : ` with ${String(a.reason_code)}`} in ${String(a.option ?? 'any')}, got ${selected.map((o) => `${o.label_code}:${o.hospital_id}`).join(', ')}`);
    }
    case 'hospital_not_labelled':
      return os.option_sets.some((o) => o.label_code === a.label && o.hospital_id === a.hospital_id) ? fail(`${String(a.hospital_id)} must not hold ${String(a.label)}`) : ok;
    case 'anchor_date_equals': {
      const selected = selectOptions(os, a.option);
      if (selected.length === 0) return fail(`selector ${String(a.option)} matches no option (${labels.join(', ')})`);
      const anchor = a.anchor as keyof OptionSetsOptionSet['anchors'];
      const bad = selected.filter((o) => o.anchors[anchor].earliest !== a.earliest || o.anchors[anchor].latest !== a.latest);
      return bad.length === 0 ? ok : fail(`${String(a.anchor)} ${String(a.earliest)}..${String(a.latest)}, got ${bad.map((o) => `${o.option_set_id} ${o.anchors[anchor].earliest}..${o.anchors[anchor].latest}`).join(', ')}`);
    }
    case 'assumption_present': {
      const code = a.code as never;
      if (a.present === true) return os.assumption_codes.mandatory.includes(code) ? ok : fail(`${String(a.code)} not mandatory (mandatory: ${os.assumption_codes.mandatory.join(', ')})`);
      return os.assumption_codes.allowed.includes(code) ? fail(`${String(a.code)} is allowed`) : ok;
    }
    case 'earliest_among_options': {
      const selected = selectOptions(os, a.option);
      if (selected.length === 0) return fail(`selector ${String(a.option)} matches no option (${labels.join(', ')})`);
      const key = ANCHOR_ITEM[a.anchor as string];
      const date = (o: OptionSetsOptionSet) => o.items.find((i) => i.item_key === key)?.dates.start ?? null;
      const dates = os.option_sets.map(date);
      if (dates.some((d) => d === null)) return fail(`an option has no ${key} date`);
      const bad = selected.filter((o) => dates.some((d) => (d as string) < (date(o) as string)));
      return bad.length === 0 ? ok : fail(`${String(a.option)} not earliest on ${String(a.anchor)}: ${os.option_sets.map((o) => `${o.label_code} ${date(o)}`).join(', ')}`);
    }
    default:
      throw new Error(`assertion type ${a.type} is not a generator assertion`);
  }
}
