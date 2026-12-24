// Record strings the plan shows (contracts v1.5.2 §5.2 rule 4; CandidateSet.v1: the six `display_name` fields,
// `hub.city` and the visa rule's `in_person_location`) hold none of the 30 bracket characters, nor an NFKC form of one
// (review X-5, T-045; pre-existing). The renderer copies them into code-rendered fields and into resolved model text,
// so one bracket in a stay's name ended every plan using it in a schema error (PR-03d) or made a chat reply invalid.
//
// Records are refused where they enter: the seed converter (scripts/seed/convert.ts), WP-14's loader and WP-19's
// data-admin (WP-19 acceptance list, C-47), and, for whatever still reaches a run, this screen at the planner's
// retrieval step (src/server/planner/pipeline.ts), so a run never ends in a stream error because of one:
// - a hospital, stay, transfer operator, interpreter or care provider whose name holds one is left out, as an
//   unverified record would be (a chosen hospital left out becomes unplaced: the Q17 notice);
// - a visa rule whose in-person location holds one is left out, so the route reads as not known (a coordinator);
// - a bad hub city or travel agent name can't be left out (every option needs them): the run takes the coordinator
//   hand-off (as a ProjectionError, API §2.6).
// Pure: no clock, no I/O.

import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import { hasK1Bracket } from '../validator/text-checks.ts';

/** The record fields the plan shows, by the CandidateSet.v1 rule (contracts v1.5.2). */
export const RECORD_TEXT_FIELDS: readonly string[] = Object.freeze(['display_name', 'city', 'in_person_location']);

export type RefusedRecord = { kind: 'hospitals' | 'stays' | 'transfer_operators' | 'interpreters' | 'care_providers' | 'visa_rule' | 'travel_agents' | 'hub'; id: string };

export type RecordTextScreen = {
  /** The candidate set with the refused optional records left out (the same object when nothing is refused). */
  candidateSet: CandidateSet;
  /** Records left out of the run. */
  dropped: RefusedRecord[];
  /** Records the run can't do without (the hub, a travel agent): the run takes the coordinator hand-off. */
  blocking: RefusedRecord[];
};

const DROPPABLE = ['hospitals', 'stays', 'transfer_operators', 'interpreters', 'care_providers'] as const;

/** True when a string the plan would show breaks the rule. */
export function badRecordText(value: unknown): boolean {
  return typeof value === 'string' && hasK1Bracket(value);
}

/** Screens a candidate set by the record-text rule (above). */
export function screenRecordText(cs: CandidateSet): RecordTextScreen {
  const dropped: RefusedRecord[] = [];
  const blocking: RefusedRecord[] = [];
  const next = { ...cs } as CandidateSet;
  let changed = false;
  for (const kind of DROPPABLE) {
    const list = cs[kind] as readonly { id: string; display_name: string }[];
    const bad = list.filter((r) => badRecordText(r.display_name));
    if (bad.length === 0) continue;
    for (const r of bad) dropped.push({ kind, id: r.id });
    (next as Record<string, unknown>)[kind] = list.filter((r) => !badRecordText(r.display_name));
    changed = true;
  }
  if (cs.visa_rule !== null && badRecordText(cs.visa_rule.in_person_location)) {
    dropped.push({ kind: 'visa_rule', id: cs.visa_rule.id });
    next.visa_rule = null; // the route reads as not known: a coordinator checks it (MISSING_DATA_VISA_ROUTE)
    changed = true;
  }
  for (const a of cs.travel_agents) if (badRecordText(a.display_name)) blocking.push({ kind: 'travel_agents', id: a.id });
  if (cs.hub !== null && badRecordText(cs.hub.city)) blocking.push({ kind: 'hub', id: cs.hub.code });
  return { candidateSet: changed ? next : cs, dropped, blocking };
}
