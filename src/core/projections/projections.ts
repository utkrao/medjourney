// Model projections P0–P3 (WP-06; contracts README §4; schemas/ModelView.v1.json).
//
// The model never sees a PlanRequest, CandidateSet, OptionSets or RenderedPlan. It
// sees only these projections, and each one is built from an ALLOW-LIST: every field
// below is copied by name; nothing is spread or passed through. Then:
// - inputs are checked against their own schemas first, so a request carrying a
//   passport number or a name (additionalProperties) is refused, never projected;
// - every projection is checked against ModelView.v1.json with the WP-02 checker
//   before it is returned. ModelView closes every object and limits every free string
//   to letters and punctuation, so a price, date, count, name, URL or partner text that
//   slipped in fails here, before any model call.
// A ProjectionError lists JSON Pointer paths and schema keywords only, never the
// offending values (they may be personal data).
//
// Config (README §6.2 planner_config; ops set the real values): near_hospital_km
// decides a stay's near_hospital_ids; default_package applies when the request names
// none (C-05, provisional).

import type { Checker } from '../contracts/checker.ts';
import type { CandidateSet } from '../contracts/types/candidate-set.ts';
import type { ModelView, ModelViewP0, ModelViewP1, ModelViewP2, ModelViewP3 } from '../contracts/types/model-view.ts';
import type { OptionSets } from '../contracts/types/option-sets.ts';
import type { PlanRequest } from '../contracts/types/plan-request.ts';
import type { RenderedPlan } from '../contracts/types/rendered-plan.ts';
import { deepFreeze } from '../freeze.ts';

export type ProjectionConfig = {
  /** planner_config `near_hospital_km` (README §6.2, [E]). */
  near_hospital_km: number;
  /** Package when the request names none (C-05: ESSENTIAL, provisional). */
  default_package: 'ESSENTIAL' | 'COMPLETE';
};

export const DEFAULT_PROJECTION_CONFIG: Readonly<ProjectionConfig> = deepFreeze({ near_hospital_km: 1.5, default_package: 'ESSENTIAL' });

export type ProjectionIssue = { path: string; keyword: string };

/** An input or a projection that failed its schema. Carries paths and keywords, never values. */
export class ProjectionError extends Error {
  override name = 'ProjectionError';
  readonly schema: string;
  readonly issues: readonly ProjectionIssue[];
  constructor(stage: string, schema: string, issues: readonly ProjectionIssue[]) {
    super(`${stage}: ${schema} rejected it at ${issues.map((i) => `${i.path || '(root)'} (${i.keyword})`).join(', ')}`);
    this.schema = schema;
    this.issues = issues;
  }
}

function assertValid(checker: Checker, stage: string, schemaRef: string, data: unknown): void {
  const errors = checker.check(schemaRef, data);
  if (errors.length > 0) throw new ProjectionError(stage, schemaRef, errors.map((e) => ({ path: e.path, keyword: e.keyword })));
}

function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

/** P0 from a PlanRequest: no counts, dates, budget amount or age band (README §4). */
export function projectP0(request: PlanRequest, config: ProjectionConfig = DEFAULT_PROJECTION_CONFIG): ModelViewP0 {
  const prefs = request.preferences ?? {};
  return {
    origin_country: request.origin.country,
    nationality: request.nationality,
    procedure_code: request.procedure.code,
    procedure_not_sure: request.procedure.not_sure === true,
    has_attendants: request.travellers.attendants > 0,
    mobility: [...(request.travellers.mobility ?? [])],
    languages: [...(request.travellers.languages ?? [request.language])],
    timing_mode: request.timing.mode,
    budget_given: request.budget !== undefined,
    priority: prefs.priority ?? null,
    stay_preferences: [...(prefs.stay ?? [])],
    package: prefs.package ?? config.default_package,
    preferred_hospital_ids: [...(prefs.hospital_ids ?? [])],
  };
}

/**
 * P1 from a CandidateSet: attributes only (README §4). `residence` is the request's
 * origin country: D20 (Wave-4) depends on the residence row's wave4_no_flight_packages.
 */
export function projectP1(candidates: CandidateSet, residence: string, config: ProjectionConfig = DEFAULT_PROJECTION_CONFIG): ModelViewP1 {
  const hospitalIds = new Set(candidates.hospitals.map((h) => h.id));
  const country = candidates.countries.find((c) => c.iso2 === residence);
  const visa = candidates.visa_rule;
  return {
    hub: candidates.hub === null ? null : { code: candidates.hub.code, city: candidates.hub.city },
    treatment: candidates.treatment === null ? null : { code: candidates.treatment.code, name_en: candidates.treatment.name_en },
    self_booked_flights_only: country?.wave4_no_flight_packages === true,
    visa: visa === null ? null : { route: visa.route, in_person_location: visa.in_person_location ?? null, source_status: visa.status },
    hospitals: candidates.hospitals.map((h) => ({
      id: h.id,
      accreditation_bodies: unique(h.accreditations.filter((a) => a.status === 'ACCREDITED').map((a) => a.body)),
      languages: [...h.languages],
      services: [...h.services],
      price_basis: h.price_basis,
    })),
    stays: candidates.stays.map((s) => ({
      id: s.id,
      near_hospital_ids: unique(s.distances.filter((d) => d.km <= config.near_hospital_km && hospitalIds.has(d.hospital_id)).map((d) => d.hospital_id)),
      step_free: s.accessibility.step_free,
      accessible_room: s.accessibility.accessible_room,
      kitchen: s.features.kitchen,
      languages: [...(s.languages ?? [])],
    })),
    transfer_operators: candidates.transfer_operators.map((t) => ({ id: t.id, wheelchair_vehicle: t.wheelchair_vehicle })),
    interpreters: candidates.interpreters.map((i) => ({ id: i.id, languages: [...i.languages] })),
    care_providers: candidates.care_providers.map((c) => ({ id: c.id, services: [...c.services] })),
    flights: candidates.flight_estimates.map((f) => ({ leg: f.leg, nonstop: f.nonstop, fare_type: f.fare_type, confidence: f.confidence })),
  };
}

/** P2 from OptionSets: no dates, money, scores, ranks or quantities; candidates in rank order (README §4). */
export function projectP2(optionSets: OptionSets): ModelViewP2 {
  const sets = optionSets.option_sets;
  if (sets.length === 0) throw new ProjectionError('P2', 'ModelView.v1.json#/$defs/P2', [{ path: '/option_sets', keyword: 'minItems' }]);
  return {
    hub: optionSets.hub,
    package_tier: optionSets.package_tier,
    interpreter_needed: optionSets.travellers.interpreter_needed,
    visa_route: optionSets.visa.route,
    // The weaker source wins when options differ: any planning buffer is disclosed.
    duration_source: sets.some((o) => o.duration_source === 'PLANNING_BUFFER') ? 'PLANNING_BUFFER' : 'PROTOCOL',
    warning_codes: unique(optionSets.warnings.map((w) => w.code)),
    // v1.5 (Q13): the only missing-information fields the model may name (V14).
    missing_info_fields: [...optionSets.missing_info_fields.allowed],
    option_sets: sets.map((o) => ({
      option_set_id: o.option_set_id,
      label_code: o.label_code,
      hospital_id: o.hospital_id,
      hospital_state: o.hospital_state,
      flags: [...o.flags],
      items: o.items.map((i) => ({
        item_id: i.item_id,
        item_key: i.item_key,
        date_confidence: i.dates.date_confidence,
        flags: [...i.flags],
        required_confirmations: [...i.required_confirmations],
      })),
      milestones: o.milestones.map((m) => ({ milestone_id: m.milestone_id, milestone_key: m.milestone_key })),
      slots: o.slots.map((s) => ({
        slot: s.slot,
        item_id: s.item_id,
        state: s.state,
        candidates: [...s.candidates]
          .sort((a, b) => a.rank - b.rank)
          .map((c) => ({ candidate_id: c.candidate_id, eligible_reason_codes: [...c.eligible_reason_codes] })),
      })),
    })),
  };
}

/** P3 from a RenderedPlan, for the chat route: chosen candidate per slot, items, milestones, assumption and notice codes (README §4). */
export function projectP3(plan: RenderedPlan): ModelViewP3 {
  return {
    options: plan.options.map((o) => ({
      option_id: o.option_id,
      label_code: o.label_code,
      hospital_id: o.hospital_id,
      selections: o.items
        .filter((i) => i.slot !== null && i.provider_ref !== null)
        .map((i) => ({ slot: i.slot as NonNullable<typeof i.slot>, candidate_id: i.provider_ref as string })),
      items: o.items.map((i) => ({ item_id: i.item_id, item_key: i.item_key, flags: [...i.flags], locked: i.locked })),
      milestones: o.milestones.map((m) => ({ milestone_id: m.milestone_id, milestone_key: m.milestone_key })),
    })),
    assumption_codes: unique(plan.assumptions.map((a) => a.code)),
    notice_codes: unique(plan.notices.map((n) => n.code)),
  };
}

export type ComposeInputs = { request: PlanRequest; candidateSet: CandidateSet; optionSets: OptionSets };

/**
 * The compose route's model view: P0–P2 plus the run's placeholder allow-list and
 * assumption codes (OptionSets). Inputs are schema-checked first; the result is
 * checked against ModelView.v1.json before it is returned.
 */
export function buildComposeView(inputs: ComposeInputs, checker: Checker, config: ProjectionConfig = DEFAULT_PROJECTION_CONFIG): ModelView {
  assertValid(checker, 'P0 input', 'PlanRequest.v1.json', inputs.request);
  assertValid(checker, 'P1 input', 'CandidateSet.v1.json', inputs.candidateSet);
  assertValid(checker, 'P2 input', 'OptionSets.v1.json', inputs.optionSets);
  const view: ModelView = {
    schema_version: 'ModelView.v1',
    compose: {
      P0: projectP0(inputs.request, config),
      P1: projectP1(inputs.candidateSet, inputs.request.origin.country, config),
      P2: projectP2(inputs.optionSets),
      placeholders: [...inputs.optionSets.placeholders],
      assumption_codes: {
        mandatory: [...inputs.optionSets.assumption_codes.mandatory],
        allowed: [...inputs.optionSets.assumption_codes.allowed],
      },
    },
  };
  assertValid(checker, 'compose view', 'ModelView.v1.json', view);
  return view;
}

/** The chat route's projection P3, checked against ModelView.v1.json#/$defs/P3 before it is returned. */
export function buildChatView(plan: RenderedPlan, checker: Checker): ModelViewP3 {
  assertValid(checker, 'P3 input', 'RenderedPlan.v1.json', plan);
  const p3 = projectP3(plan);
  assertValid(checker, 'chat view', 'ModelView.v1.json#/$defs/P3', p3);
  return p3;
}

/** One turn of the chat route's message history: the stored redacted text, never raw text (DM-15). */
export type ChatTurn = { role: 'user' | 'assistant'; text: string };

/**
 * PC-8 (contracts v1.5 §4.1): the version's clarifying questions as one earlier ASSISTANT turn,
 * so the model can follow up on its own questions. The text is the STORED top-level
 * `clarifying_questions` (model text that passed V4 and V6–V11, placeholders unresolved, one
 * question per line), never `rendered.clarifying_questions`: resolving a placeholder writes a
 * display name, and names never reach the model (README §4). Null when the version asked none.
 */
export function clarifyingQuestionsTurn(plan: RenderedPlan): ChatTurn | null {
  const questions = plan.clarifying_questions.filter((q) => q.trim() !== '');
  return questions.length === 0 ? null : { role: 'assistant', text: questions.join('\n') };
}

/**
 * The chat route's history for a turn on `plan` (the base version): the questions turn first
 * (PC-8), then the earlier turns of this chat as the caller rebuilt them from the stored redacted
 * rows, in order. The new turn (block B) follows and is not part of the history.
 */
export function chatHistory(plan: RenderedPlan, earlierTurns: readonly ChatTurn[]): ChatTurn[] {
  const first = clarifyingQuestionsTurn(plan);
  return [...(first === null ? [] : [first]), ...earlierTurns.map((t) => ({ role: t.role, text: t.text }))];
}
