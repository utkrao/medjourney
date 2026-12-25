# Sprint 0 — Foundations (spec-first)

**Status: done as a spec-first sprint, 23 Dec 2026.** There are no engineers yet and, by decision, no code repository. So Sprint 0 produced everything the team needs on its first day, with no code. The repo, CI and cloud environments move to the engineers' first week.

## Deliverables

| # | Deliverable | PRD backlog item | Status |
|---|---|---|---|
| 1 | [Hiring pack](01-Hiring-Pack.md): roles, take-homes, interview loop, pay ranges, ready-to-post ad | — (no team yet) | ✅ Ready |
| 2 | [Design System v1 "Clinical Calm"](02-Design-System-v1.md): colour (contrast-checked), type, spacing, components, voice, homepage copy, tokens JSON | DES-1 brand direction | ✅ v1 (name-independent; logo waits for the trademark check) |
| 3 | **[Design preview canvas](https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU)** (private to you): homepage, planner results, planner on a phone, design-system board | S0 demo "clickable brand + design-system preview" | ✅ Created |
| 4 | [Data Model v1](03-Data-Model-v1.md): conventions, enums, tables, status transitions, JSONB shapes, retention, indexes | SET-3 data model | ✅ Spec (migrations in engineers' week 1) |
| 5 | [Planner Engine Spec v1](04-Planner-Engine-Spec-v1.md): request lifecycle, input/output schemas, placeholders, skeleton and option algorithms, cost engine, validator, redaction, tools, model config, system prompt v0, eval harness, week-1 spike | AI-0 + core of S3 | ✅ Spec |
| 6 | [Planner Eval Set v0](05-Planner-Eval-Set-v0.md): 30 scenarios incl. safety and adversarial | AI-8 seed | ✅ v0 |
| 7 | [Planner data templates](planner-data-templates/README.md): CSVs for hubs, countries, visa rules (seeded with sources), hospitals (Kolkata candidates), protocols, partners, rate cards, package prices | DATA-1…5 seed | ✅ Ready for the partnerships track |
| 8 | [Landing page copy](06-Landing-Page-Copy.md): homepage sections, search snippets, FAQ, microcopy, claims register, country variants, translation notes | Module M content | ✅ v1 (English; Bengali by a native translator) |
| 9 | [Take-home kits](take-home-kits/README.md): AI engineer (data, schema, 5 tests, mock outputs) and designer (brief, tokens, sample data), with zips to send and internal scoring guides | Hiring | ✅ Ready (fill in fee and email) |

**Deferred to engineers' week 1:**
- SET-1: repo, CI.
- SET-2: India-region environments.
- DES-2: Storybook from the tokens.
- The AI-0 spike (Engine Spec §14) to validate structured outputs, latency and cost.

## Decisions recorded (architecture, lightweight)

| ID | Decision | Where |
|---|---|---|
| ADR-001 | One TypeScript monolith (Next.js + API); no microservices | PRD-3 §15.1 |
| ADR-002 | PostgreSQL with structured retrieval for the planner; no vector database at MVP | Data Model §3, Engine Spec §10 |
| ADR-003 | **The model never writes numbers.** Placeholders are resolved by the cost and rules engines; any digit in model text fails validation | Engine Spec §4, §8 (V7) |
| ADR-004 | Claude Opus 5.5; structured outputs for composition; effort per route; prompt caching; refusal fallback | Engine Spec §11 |
| ADR-005 | The orchestrator retrieves candidates; the model gets them in one request; model tool use only for chat refinement | Engine Spec §10 |
| ADR-006 | India-region hosting; the model gets pseudonymised, non-clinical inputs only (no India inference region on the first-party API) | PRD-3 §15.4 |
| ADR-007 | Money as integer minor units with currency; ranges as low/high; FX stored per conversion | Data Model §1 |
| ADR-008 | One itinerary model shared by AI, step-by-step mode and coordinators | Data Model §4 |
| ADR-009 | Inter + Noto Sans Bengali; Lucide icons; WCAG 2.2 AA tokens | Design System §2–5 |
| ADR-010 | Payload CMS (self-hosted) for marketing content | PRD-3 §15.1 |

## What only you can do now (critical path)

1. **Hire.** Use the [hiring pack](01-Hiring-Pack.md). Start with the AI engineer and the designer, on contract-to-hire so they can start in January.
2. **Trademark quick search** (Counsel Brief §8). The logo and any public use of the name wait for it.
3. **Incorporate, and use IP-assignment contracts** before anyone writes code or designs for MedJourney.
4. **Start filling the [planner data templates](planner-data-templates/README.md)** through hospital outreach. Verified data is what the launch date depends on.
5. **Send the counsel brief** (Phase-0/03-Counsel-Brief.md).

**Timeline:** PRD Part 4 §23 assumed the team starts 4 Jan. The specs here should save each engineer about a week of ramp-up [E]. But **every week the team starts after mid-January moves the June launch by about a week**.
