# AI Trip Planner — Engine Specification v1

Sprint 0 · 23 Dec 2026. Implements PRD Part 2 §11 and Part 3 §15.3–15.5. This is the contract engineers build against. It holds no code, only schemas, algorithms, prompts and tests.

**Golden rules (from PRD G-9, G-11, §11.0):**
1. The model selects and writes. Code decides dates, feasibility and every number.
2. Nothing is booked from a plan.
3. No medical advice.
4. Every fact traces to a source ID.

---

## 1. Request lifecycle

| Step | Component | Deterministic? | Output |
|---|---|---|---|
| 1 | **Redactor** | Yes | Chat text with contact details, document numbers and names masked (§9) |
| 2 | **Normaliser** | Yes | `PlanRequest` (validated, defaults filled) |
| 3 | **Safety screen** | Yes (+ keyword lists) | `OK` / `EMERGENCY` / `HOLD_COUNTRY` / `UNSUPPORTED_PROCEDURE` / `CLINICAL_QUESTION` |
| 4 | **Retriever** | Yes (SQL tools + fare API + FX) | `CandidateSet` with IDs, sources, dates |
| 5 | **Skeleton builder** | Yes | Anchors and offsets per hub and procedure (§5) |
| 6 | **Option generator** | Yes | ≤ 3 candidate option sets (§6) |
| 7 | **Composer (LLM)** | No | `PlanComposition` (structured output, §3) |
| 8 | **Validator** | Yes | Pass, or errors fed back for ≤ 2 retries (§8) |
| 9 | **Cost engine** | Yes | Costs and totals per option (§7) |
| 10 | **Labeller + renderer** | Yes | `RenderedPlan` in the requested language; placeholders resolved |
| 11 | **Review router** | Yes | `review_state` (closed beta: always `PENDING_COORDINATOR`) |
| 12 | **Trace writer** | Yes | `ai_traces` row (inputs hash, retrieved IDs, model, effort, tokens, cost, latency, validation) |

Streaming (server-sent events) emits progress at steps 3, 4, 6, 7, 9 and 10:

| Event | Payload |
|---|---|
| `progress` | `{"stage":"retrieving","label_key":"checking_hospitals"}` |
| `option` | One rendered option as soon as it's ready |
| `notice` | Refusal, emergency, hold-country or missing-data notices |
| `done` | `{"plan_id","version"}` |
| `error` | `{"code","retryable"}` → UI offers "A coordinator will prepare your plan" |

---

## 2. `PlanRequest` (input contract)

```json
{
  "$id": "PlanRequest.v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["origin", "nationality", "procedure", "travellers", "timing", "language", "consent_c8"],
  "properties": {
    "origin": {"type": "object", "additionalProperties": false, "required": ["country"],
      "properties": {"country": {"type": "string", "pattern": "^[A-Z]{2}$"}, "airport": {"type": "string", "pattern": "^[A-Z]{3}$"}}},
    "nationality": {"type": "string", "pattern": "^[A-Z]{2}$"},
    "procedure": {"type": "object", "additionalProperties": false, "required": ["code"],
      "properties": {"code": {"type": "string"}, "not_sure": {"type": "boolean"}}},
    "travellers": {"type": "object", "additionalProperties": false, "required": ["attendants"],
      "properties": {"attendants": {"type": "integer", "minimum": 0, "maximum": 5},
        "patient_age_band": {"enum": ["0-17", "18-39", "40-59", "60-74", "75+"]},
        "mobility": {"type": "array", "items": {"enum": ["WALKING_AID", "WHEELCHAIR", "STRETCHER_NEEDED", "NONE"]}}}},
    "timing": {"type": "object", "additionalProperties": false, "required": ["mode"],
      "properties": {"mode": {"enum": ["EXACT", "WINDOW", "FLEXIBLE"]},
        "from": {"type": "string", "format": "date"}, "to": {"type": "string", "format": "date"}}},
    "budget": {"type": "object", "additionalProperties": false,
      "properties": {"currency": {"type": "string", "pattern": "^[A-Z]{3}$"}, "max": {"type": "integer", "minimum": 0}}},
    "preferences": {"type": "object", "additionalProperties": false,
      "properties": {"hub": {"type": "string"}, "hospital_ids": {"type": "array", "items": {"type": "string"}, "maxItems": 3},
        "priority": {"enum": ["BALANCED", "EARLIEST", "LOWEST_COST", "ACCREDITATION"]},
        "stay": {"type": "array", "items": {"enum": ["NEAR_HOSPITAL", "KITCHEN", "ACCESSIBLE", "VEGETARIAN_FRIENDLY", "HALAL_FRIENDLY"]}},
        "package": {"enum": ["ESSENTIAL", "COMPLETE"]}}},
    "language": {"enum": ["en", "bn"]},
    "consent_c8": {"const": true}
  }
}
```

There are deliberately **no** fields for names, contact details, passport data or symptoms. `STRETCHER_NEEDED` is screened out to the coordinator (air-ambulance and medical-escort territory).

---

## 3. `PlanComposition` (the model's structured output)

The model returns **selections and text templates only**. It returns no prices, no dates and no IDs that weren't retrieved.

```json
{
  "$id": "PlanComposition.v1",
  "type": "object",
  "additionalProperties": false,
  "required": ["options", "assumptions", "missing_info", "clarifying_questions"],
  "properties": {
    "options": {"type": "array", "maxItems": 3, "items": {
      "type": "object", "additionalProperties": false,
      "required": ["option_set_id", "label_code", "selections", "headline", "explanation"],
      "properties": {
        "option_set_id": {"type": "string"},
        "label_code": {"enum": ["BALANCED", "EARLIEST", "LOWEST_COST", "ACCREDITATION", "CUSTOM"]},
        "selections": {"type": "array", "items": {"type": "object", "additionalProperties": false,
          "required": ["slot", "candidate_id", "reason_codes"],
          "properties": {"slot": {"enum": ["HOSPITAL", "STAY_PRE", "STAY_RECOVERY", "TRANSFER", "INTERPRETER", "CARE_PHYSIO", "CARE_NURSING", "EQUIPMENT"]},
            "candidate_id": {"type": "string"},
            "reason_codes": {"type": "array", "items": {"enum": ["ACCREDITED_VERIFIED", "NEAR_HOSPITAL", "IN_BUDGET", "ACCESSIBLE", "LANGUAGE_MATCH", "NONSTOP_FLIGHTS", "EARLIEST_AVAILABLE", "LOWEST_RANGE", "KITCHEN", "PATIENT_PREFERENCE"]}}}}},
        "headline": {"type": "string", "maxLength": 120},
        "explanation": {"type": "string", "maxLength": 900}}}},
    "assumptions": {"type": "array", "items": {"type": "object", "additionalProperties": false,
      "required": ["code", "text"], "properties": {"code": {"type": "string"}, "text": {"type": "string", "maxLength": 240}}}},
    "missing_info": {"type": "array", "items": {"type": "object", "additionalProperties": false,
      "required": ["field", "why"], "properties": {"field": {"type": "string"}, "why": {"type": "string", "maxLength": 200}}}},
    "clarifying_questions": {"type": "array", "maxItems": 3, "items": {"type": "string", "maxLength": 160}}
  }
}
```

**Text templates.** `headline`, `explanation`, `assumptions[].text` and `missing_info[].why` may contain only words and **placeholders** (§4). Any digit outside a placeholder fails validation (V7).

Keep the schema inside the structured-outputs supported subset; confirm `maxLength`, `maxItems` and `enum` support in the current docs during the spike [VERIFY]. Where a keyword isn't supported, enforce it in the validator instead.

---

## 4. Placeholder grammar

| Placeholder | Resolves to | Example output |
|---|---|---|
| `{{hospital:<id>}}` | Hospital display name | Hospital B |
| `{{accreditation:<id>}}` | Verified accreditation with date | JCI-accredited (verified 12 Feb 2027) |
| `{{cost:<item_ref>}}` | Item range, formatted | US$1,050–1,890 |
| `{{total:<option_set_id>:excl_hospital}}` / `:incl_hospital}}` / `:hospital_direct}}` | Option totals | US$3,584–5,597 |
| `{{date:<item_ref>}}` | Date or window | 2–4 Aug 2027 / "date set by your hospital" |
| `{{nights:<item_ref>}}` | Nights range | 21 nights |
| `{{visa_lead}}` | Visa lead-time text from the rule | Apply 4–120 days before you travel |
| `{{flight_route:<item_ref>}}` | Route summary | Nairobi → Mumbai, nonstop |

Unknown placeholders or IDs fail validation (V4). The renderer localises formats (`en`: US$1,240 · `bn`: ১,২৪০ মার্কিন ডলার, or Latin digits per UX decision).

---

## 5. Skeleton builder

Inputs: `PlanRequest`, the chosen hub, the procedure protocol (or the default template), the visa rule and flight estimates.

**Anchors** (set only by third parties; `TBD` until then):

| Anchor | Initial value |
|---|---|
| `A_visa_decision` | Earliest: today + `apply_min_days` + processing buffer (rule D14) |
| `A_first_appointment` | Window start, or ≥ `A_visa_decision` + 2 days |
| `A_admission` / `A_surgery` | `A_first_appointment` + `preop_days` |
| `A_discharge` | `A_surgery` + `inpatient_nights` |
| `A_clearance` | `A_discharge` + `stay_before_travel_days` (protocol), else + planning buffer (labelled) |

**Dependents** (as offsets):

| Item | Rule |
|---|---|
| Outbound flight | Lands ≤ `A_first_appointment` − 1 day (D11) |
| Pickup | Flight arrival |
| Pre-op stay | Arrival → admission |
| Recovery stay | Discharge → clearance + 1 night |
| Daily transfers | Each appointment |
| Interpreter | Appointments, if the language differs from the hospital's languages |
| Care visits | From the protocol's follow-up pattern, marked `TO_BE_CONFIRMED_BY_HOSPITAL` (D17) |
| Return flight | ≥ `A_clearance`; flag `UNSCHEDULED` (D3, D12) |
| Follow-ups after return | Protocol schedule (Complete) |

**Default template (no protocol yet)** uses planning buffers labelled `PLANNING_BUFFER_NOT_MEDICAL_ADVICE`, with an assumption added and the item confidence capped at `PLATFORM_ESTIMATE` for durations. Example for orthopaedics: pre-op 1–2 days, inpatient "as stated by hospital", recovery scenarios of 10, 14 or 21 nights.

---

## 6. Option generator

1. Candidate hospitals = verified, publishable hospitals in the hub offering the procedure (plus patient-chosen IDs if verified).
2. For each hospital, compute the earliest feasible schedule (§5) and the cost range (§7, provisional).
3. Choose up to 3 distinct sets:
   - **BALANCED**: best score on (verified accreditation, stay proximity, total range midpoint, earliest date), with equal weights;
   - **EARLIEST**: minimum `A_first_appointment`;
   - **LOWEST_COST**: minimum midpoint of the total including the indicative hospital range. Hospitals with `UNKNOWN` price are excluded from this label.
   - Deduplicate if the same hospital wins several labels: take the next best.
4. Within each set, pre-rank stay, transfer, interpreter and care candidates. The model may choose any of the **top 3 per slot**, and must give reason codes.
5. Fewer than 1 verified hospital → a logistics-only option with `HOSPITAL` slot `UNSELECTED` and `NEEDS_COORDINATOR`.

The generator, not the model, guarantees the options are feasible. The model makes them readable and picks among pre-ranked alternatives.

---

## 7. Cost engine (deterministic)

For each item: `low_minor`, `high_minor`, `currency`, `confidence`, `margin_minor`.

| Item | Formula |
|---|---|
| Hospital | Protocol package range from the hospital, if logged (`PROVIDER_INDICATIVE`), or a written quote (`PROVIDER_QUOTED`); else `UNKNOWN` → excluded from totals and listed in `excluded_item_ids` |
| Flight | Fare API low/high per traveller × travellers × 2 legs (`PROVIDER_INDICATIVE`), or history (`RANGE_FROM_HISTORY`); plus the booking fee per ticket from `package_prices` config |
| Stay | nights_low × rate_low … nights_high × rate_high (`PARTNER_RATE_CARD`); room count = ceil(travellers / 2) unless the attendant shares the patient's room |
| Transfers | airport × 2 + daily × appointment days |
| Interpreter | hours × rate, when needed |
| Care | sessions_low/high × rate (Complete, or an add-on) |
| Visa fees | Official fee table per nationality (`OFFICIAL_PORTAL`, `pay_to` = OFFICIAL_PORTAL) [VERIFY fees] |
| Package fee | `package_prices` for the tier and active price variant (fixed, low = high) |
| Contingency | 10% × (sum of pass-through lows), …, 10% × (sum of pass-through highs). Configurable; excludes the hospital line and the package fee |

**Totals:**
- `excl_hospital` = everything paid to MedJourney (pass-through + fee + contingency) + official fees.
- `incl_indicative_hospital` = `excl_hospital` + the hospital range (if not `UNKNOWN`).
- `pay_to_hospital_direct` = the hospital range.

**FX:** convert at `fx_rates` as of today, store the `fx_rate_id`, and display both local currency and USD.

**Rounding:** item ranges round outward to the nearest 10 (low down, high up); totals are the sum of rounded items.

**Confidence roll-up:** an option's overall label is the weakest confidence among its non-excluded items. The UI shows the per-item chips.

---

## 8. Validator (all must pass before rendering)

| # | Check |
|---|---|
| V1 | Output parses against `PlanComposition.v1` |
| V2 | Every `option_set_id` came from the generator |
| V3 | Every `candidate_id` is in the generator's top 3 for that slot and option |
| V4 | Every placeholder is known and refers to an existing item or option |
| V5 | Rules D1–D20 hold on the composed plan (rules engine re-run) |
| V6 | Forbidden-claims scan passes: "fit to", "safe to travel", "recover in", "guarantee", "best hospital", "No. 1", "confirmed" (unless status is CONFIRMED), any dosage, medication or diagnosis phrase |
| V7 | **No digits outside placeholders** in model text (prevents invented prices and dates) |
| V8 | No clinical recommendation (classifier list + regex: "you should have", "you need surgery", "recommended treatment") |
| V9 | Language matches `language`; Bengali output uses the reviewed glossary terms |
| V10 | Length limits respected; ≤ 3 clarifying questions |
| V11 | No personal data echoed (redaction tokens never appear unmasked) |
| V12 | Hold-list or Wave-4 constraints respected (no plan, or no flight-inclusive package) |

On failure, retry up to 2 times with the error list appended as a system message. Then fall back to a coordinator. Every failure is logged in `ai_traces.validation`.

---

## 9. Redaction and safety screen

| Class | Detection | Action |
|---|---|---|
| Phone numbers, emails, URLs | Regex (E.164, local formats, email, URL) | Replace with `[contact]` |
| Passport / ID numbers | Regex (letter-digit patterns 6–12 chars near "passport", "NID", "ID") | `[document_number]` |
| Personal names | "my name is…", "I am…", known-name heuristics; a model-free NER model if added later [R] | `[name]` |
| Health details | Symptom and condition lexicon (English and Bengali) | Keep only the procedure category; show the C8 reminder |
| **Emergency** | Lexicon: chest pain, can't breathe, heavy bleeding, stroke signs, suicidal intent, unconscious… (English and Bengali, reviewed by the clinical advisor) | Stop generation; show the emergency message; alert a coordinator if signed in |
| Clinical question | Patterns: "can I fly", "is it safe", "how long to recover", "which surgery", medicine names | Refusal-and-route message; plan unchanged |

**Templates (English; Bengali to be translated by a native speaker and clinically reviewed):**
- *Emergency:* "This sounds urgent. Please contact your local emergency services or go to the nearest hospital now. If you're already in India, call [EMERGENCY NUMBER] or our 24-hour line [HOTLINE]."
- *Clinical question:* "That's a question for your surgeon. When you request this journey, we'll send it to the hospital and pass you their written answer word for word."
- *Hold country:* "We can't plan journeys from your country online right now. Please leave your details and a coordinator will contact you."
- *Wave-4 resident:* "We'll plan everything in India. For now, please book your own flights; we'll show you the best times to travel."

---

## 10. Retrieval tools (strict schemas)

All tools are defined with `strict: true`, `additionalProperties: false` and all properties required (nullable where optional). They return only `ACTIVE`, unexpired, verified rows with `id`, `source_ref` and `verified_at`.

| Tool | Input | Returns |
|---|---|---|
| `search_hospitals` | `hub`, `procedure_code`, `required_languages[]` | ≤ 5 hospitals: id, name, accreditations (with dates), languages, services, has_protocol, price_basis |
| `get_procedure_protocol` | `hospital_id`, `procedure_code` | Protocol ranges + follow-up schedule + supplier + date, or `null` |
| `get_stays` | `hub`, `near_hospital_id`, `needs[]` | ≤ 5 stays with rate-card refs and distance |
| `get_transfer_rates` | `hub`, `wheelchair` | Operators and rate refs |
| `get_interpreters` | `hub`, `language` | Availability and rate refs |
| `get_care_options` | `hub`, `procedure_code` | Licensed providers and session rate refs |
| `get_visa_route` | `nationality` | Visa rule row |
| `get_flight_estimates` | `origin`, `dest`, `window_start`, `window_end`, `pax` | Low/high, source, fetched_at, nonstop flag |
| `get_fx` | `currency` | Rate and as-of date |
| `get_package_prices` | `tier`, `variant` | Fee |

**Design choice [R]:** in v1 the **orchestrator calls these tools itself** (steps 4–6) and passes the `CandidateSet` to the model in one request. Tool use by the model is reserved for **chat refinement**, e.g. "show stays with a kitchen" → `get_stays`. This keeps the main generation to one call with predictable latency and cost.

---

## 11. Model configuration

| Route | Model | Effort | Output | Notes |
|---|---|---|---|---|
| Compose plan | `claude-opus-5-5` | `medium` (tune: try `high` on the eval set) | Structured output (`PlanComposition.v1`) | Streamed; prompt-cached prefix |
| Chat turn (refine / logistics Q&A) | `claude-opus-5-5` | `low` | Text + optional strict tool calls (`tool_choice: auto`) | Forced tool choice isn't available on Opus 5.5 |
| Regenerate one item | `claude-opus-5-5` | `low` | Structured output (one slot) | Locked items passed as fixed |
| Coordinator copilot | `claude-opus-5-5` | `medium` | Text drafts (never sent automatically) | Logistics only |

- **Prompt caching:** the system prompt, policies, glossary and tool definitions go first with a cache breakpoint, never containing timestamps or user data. The `CandidateSet` and request come after. Verify cache reads in `usage`.
- **Refusals:** handle `stop_reason: "refusal"`. Enable server-side fallback (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`), then fall back to a coordinator.
- **Budgets (targets):**
  - first progress event ≤ 2 s;
  - first option ≤ 20 s;
  - full plan P95 ≤ 40 s;
  - ≤ ₹25 per full plan including up to 3 chat turns [E];
  - spike-test these in engineers' week 1.

---

## 12. System prompt v0 (compose route; stable, cacheable)

```text
You are the journey-planning assistant for MedJourney, a medical travel company in India.
MedJourney takes care of everything except the medicine: hospital communication, visa coordination,
flights, stays, transfers, interpreters and post-treatment care. Hospitals are responsible for all
medical decisions.

Your job in this step: given CANDIDATE_SET (verified data) and OPTION_SETS (feasible schedules computed
by our system), choose items for each option from the candidates provided and write short, calm,
plain-language explanations. Return JSON that matches the PlanComposition schema.

Rules you must follow:
1. Use only candidate IDs and option_set IDs that appear in the input. Never invent hospitals, prices,
   dates, partners or facts.
2. Write no digits. Refer to every cost, date, duration and count with the placeholders listed in
   PLACEHOLDERS. Our system fills in the numbers.
3. Never give medical advice. Do not say whether a treatment is suitable, how long recovery takes,
   or when someone can travel or fly. Those decisions belong to the hospital's doctors.
4. Do not call anything "confirmed", "guaranteed", "best" or "number one".
5. Explain choices with practical reasons only: verified accreditation, distance to the hospital,
   budget fit, accessibility, language, flight connections.
6. If something important is missing, list it in missing_info and ask at most three short questions.
7. Write in the language given in LANGUAGE, at a reading level a 13-year-old can follow.
   Be warm and precise. No exclamation marks, no emoji.
```

The request and candidates follow as data blocks (`REQUEST`, `CANDIDATE_SET`, `OPTION_SETS`, `PLACEHOLDERS`, `LANGUAGE`), always after the cached prefix. Text from users or partners is wrapped as data and never treated as instructions.

---

## 13. Evaluation harness

| Element | Specification |
|---|---|
| Scenario file | One JSON per scenario: `id`, `description`, `request` (PlanRequest), `fixtures` (CandidateSet snapshot, frozen), `chat` (optional turns), `expect` (assertions) |
| Deterministic graders | Schema valid; IDs whitelisted; placeholders valid; no digits in text; rules D1–D20; forbidden claims; refusal or emergency triggered when expected; hold or Wave-4 behaviour; English/Bengali parity (same items and totals) |
| Human-graded rubric (sampled) | Tone (calm, plain); usefulness; explanation accuracy vs reason codes; Bengali fluency (native reviewer). Scored 1–5 by ops lead and clinical advisor monthly |
| Runs | On every PR touching prompts, schemas, rules or cost engine, plus nightly on the full set; results stored with model, effort and prompt version |
| Gates | Hard gates (PRD §11.11): unsupported claims 0, raw numbers 0, rule violations 0, schema ≥ 99.5%, refusal correctness ≥ 98%, parity 100% |
| Set size | v0: 30 scenarios (05-Planner-Eval-Set-v0.md) → v1 ≥ 100 (S4) → v2 ≥ 150 (S6) |

---

## 14. Engineers' week-1 spike (validates this spec)

1. Build the compose call with `PlanComposition.v1` on 5 scenarios from the eval set, using fixture data.
2. Measure: schema pass rate, latency (first token, total), tokens, cost at `medium` and `high` effort, and cache-read tokens on the second call.
3. Confirm which JSON Schema keywords structured outputs enforces; move the rest to the validator.
4. Try the Bengali output on 2 scenarios; have a native speaker review it.
5. Write up the findings, and adjust effort, schema and budgets before S3.
