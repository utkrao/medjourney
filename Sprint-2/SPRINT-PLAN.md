# Sprint 2 (AI team): plan

**Status: approved scope (F-20), executing.** *Re-sequenced 24 Dec (C-29): WP-10 moves to T-026; T-028 dropped; T-005's QA fixes go with contracts v1.4 in Sprint 3 (C-28).* Prepared by mj-ceo, Wed 23 Dec 2026. Briefs: `ops/briefs/`. Reports: `ops/reports/`. Reviews: `ops/reviews/`.

> **One line.** Build the planner's deterministic core (WP-01 to WP-11) in `app/` on Node built-ins, after one spec fix pass that closes QA re-check 1, and finish the four side tasks (T-017, T-003b, T-005, T-016).

## 1. Goals and dates

| # | Goal | Done when |
|---|---|---|
| G-a | **Specs closed for the build.** QA re-check 1 items 1–3 and 5 fixed before code copies the contracts | Contracts **v1.3** and eval set **v1.2** accepted by the CEO; QA re-check 2 finds no open Major against the build (T02-M4 closed for headlines and assumptions; the lexicon breadth stays a G1 item) |
| G-b | **Phase A built.** WP-01 to WP-11 in `app/`, local git only, no packages | Each WP meets its `05-build-plan.md` definition of done (as amended in §7), passes its cross-review and QA gate, and is accepted by the CEO. `scripts/check.sh` green on `main` |
| G-c | **Offline planner proven.** Spike-runbook step 2 with no API spend | WP-08 pipeline deep-equals `RenderedPlan.E01` (v1.3); the WP-09 eval runner passes every hard gate on frozen fixtures |
| G-d | **Side tasks done.** T-017 (re-plan and wording), T-003b (screen copy), T-005 (API contract incl. X-M9), T-016 (service-partner long-list) | Accepted; T-005 and the user-facing wording QA-reviewed |

**Dates [E].** Start Wed 23 Dec 2026. Target close Tue 5 Jan 2027; sprint review Thu 7 Jan 2027. Agent runs take hours, so most waves finish faster than the calendar below; the dates are the latest I'd accept without telling you.

## 2. How Sprint 2 is organised

- **One spec fix pass first (C-17).** All QA re-check 1 items that change `Sprint-1/planner/` go into one pass (T-019 contracts v1.3, then T-020 eval set v1.2), finished before WP-02 copies the contracts. That satisfies every "before WP-xx" deadline QA set (items 1–3, 5) with one copy into `app/`, instead of three. No scope change: v1.3 is v1.2 plus the folded-in fixes, as F-20 anticipated.
- **WPs batched into 7 builder runs** (same owner, cohesive inputs), to stay inside the budget.
- **Cross-review by the consumer (C-16).** The engineer who builds on a package reviews it first, in the same run, before building: they must read it anyway. The reviewer is always the *other* engineering agent. Reviews go to `ops/reviews/T-<id>-cross-review.md`.
- **Parallel builders use git worktrees (C-16).** One builder at a time works on `main`. Parallel builders each get `app/.worktrees/<task>` on a branch (gitignored). The CEO merges with `--no-ff` after acceptance and removes the worktree. Reviewers check a commit SHA in a detached worktree. Everything stays inside `app/`.
- **QA gates** (mj-qa-engineer): T-029 (spec re-check 2 + rules vectors + E01 in code), T-030 (WP-05–11, eval runner), T-031 (T-005, T-017, T-003b wording).
- **Specialists** run as `general-purpose` agents told to read and follow `.claude/agents/mj-<role>.md`, then the brief.

## 3. Tasks

| ID | Task | Owner | Pri | Deliverable | Depends on | Review gate |
|---|---|---|---|---|---|---|
| **T-019** | Contracts v1.3: QA re-check 1 fixes (zero-fill; T02-M4 decision C-18; `bx-0000000`; "X here"; CR-EN-006; T-001 gaps G-17–G-20; §6.4 trigger; tie rule C-19; D15-F3 title) | mj-ai-engineer | P0 | `Sprint-1/planner/` v1.3 | — | CEO; QA in T-029 |
| **T-020** | Eval set v1.2: re-baseline to v1.3 (mocks, tie rule), new scenarios (R1-N6, MOVE_ITEM_DATE D1/D4/D11, redaction, CR-EN-006), new assertions | mj-ai-engineer | P0 | `Sprint-1/planner/evals/` v1.2 | T-019 | CEO; QA in T-029 |
| **T-021** | WP-01 repo bootstrap; then WP-02 contracts copy, primitives, closed-list checker, synthetic-data check | mj-tech-lead | P0 | `app/` | WP-01: —. WP-02: T-019 | WP-01: CEO. WP-02: cross-review in T-023 + QA T-029 |
| **T-022** | WP-03 rules D1–D20 + WP-04 cost engine | mj-tech-lead | P0 | `app/src/core/{rules,cost}` | WP-02 | Cross-review in T-025 + QA T-029 |
| **T-023** | Cross-review WP-02; WP-06 safety + projections; WP-07 validator | mj-ai-engineer | P0 | `app/src/core/{safety,projections,validator}` | WP-02 | Cross-review in T-026 + QA T-030 |
| **T-005** | API contract v1: planner endpoints, SSE event payloads and plan-diff payload first (X-M9) | mj-tech-lead (2nd instance) | P1 | `Sprint-2/api/` | T-019 | QA T-031 |
| **T-024** | WP-11 SQL migrations + synthetic seed converter (written, not run) | mj-tech-lead (same run as T-005) | P1 | `app/db/`, `app/scripts/seed/` | WP-02 | Cross-review in T-027 |
| **T-025** | Cross-review WP-03/04; WP-05 skeleton builder + option generator | mj-ai-engineer | P0 | `app/src/core/generator` | WP-03, WP-04 | Cross-review in T-026 + QA T-030 |
| **T-026** | Cross-review WP-05, WP-06/07; WP-08 renderer + offline pipeline | mj-tech-lead | P0 | `app/src/core/render`, pipeline | WP-05, WP-06, WP-07 | Cross-review in T-027 + QA T-030 |
| **T-027** | Cross-review WP-08, WP-11; WP-09 eval harness; WP-10 LLM interface + record/replay | mj-ai-engineer | P0 | `app/evals/`, `app/src/llm/` | WP-08, T-020 | WP-09: QA T-030. WP-10: cross-review in T-028 |
| **T-028** | Cross-review WP-09/10; Phase A close-out fixes from all reviews | mj-tech-lead | P1 | `app/` | T-027 | CEO |
| **T-029** | QA gate A: re-check 2 of contracts v1.3 + eval set v1.2; WP-02 checker; WP-03 vectors (76/76); WP-04 E01 recomputed | mj-qa-engineer | P0 | `ops/reviews/T-029-review.md` | T-020, T-022 | — |
| **T-030** | QA gate B: WP-05–WP-11; eval runner; E01 end to end | mj-qa-engineer | P0 | `ops/reviews/T-030-review.md` | T-027 | — |
| **T-031** | QA: T-005 (closes X-M9?), T-017 wording, T-003b copy | mj-qa-engineer | P1 | `ops/reviews/T-031-review.md` | T-005, T-017, T-003b | — |
| **T-003b** | Planner copy pass: final C8, catalogue v1.3 copy, privacy line (F-13), [REPLY_TIME] = "within 2 business days" (F-15), missing states | mj-product-designer | P1 | Canvas boards + `Sprint-1/design/planner-ux-notes.md` | T-019; T-017's C8 fix | QA T-031 (copy deck); CEO reads the boards |
| **T-016** | Service-partner long-list: IATA-accredited agents, licensed care providers, accessible stays (Kolkata, Mumbai) | mj-partnerships-lead | P1 | `Phase-0/09-Service-Partner-Long-List.md` | — | CEO (source spot-checks) |
| **T-017** | Re-plan README, PRD-4 §23–24, PRD-5 §D for agent-built delivery; PRD chat-privacy wording (F-13); reply promises (F-15); Counsel Brief line 40; C8 "try to" | mj-ceo | P1 | Listed edits | — | QA T-031 |

Not in Sprint 2: WP-12 onward (needs FA-9; WP-13 also FA-10), T-007, T-009, T-011, T-015, T-018.

## 4. Sequence

| Wave (target) | Runs | Gate to the next wave |
|---|---|---|
| **A** · Wed 23 Dec | T-019 ∥ T-021 stage 1 (WP-01) ∥ T-016; T-017 (me) | T-019 accepted; WP-01 accepted (tree and hooks) |
| **B** · Thu 24 Dec | T-021 stage 2 (WP-02, on `main`) ∥ T-020 ∥ T-005 ∥ T-003b | WP-02 accepted on my review (cross-review follows in T-023) |
| **C** · Thu 24 – Sat 26 Dec | T-022 (worktree) ∥ T-023 (worktree) ∥ T-024 (worktree; continues the T-005 run) ∥ T-031 when its inputs are in | I merge each branch after its review |
| **D** · Sun 27 – Mon 28 Dec | T-025 ∥ T-029 | WP-03/04 accepted once T-025's cross-review and T-029 pass |
| **E** · Tue 29 – Wed 30 Dec | T-026 | WP-05, WP-06/07 accepted |
| **F** · Thu 31 Dec – Fri 1 Jan | T-027 | WP-08, WP-11 accepted |
| **G** · Sat 2 – Mon 4 Jan | T-030 ∥ T-028; one focused fix pass | All Phase A accepted |
| **Close** · Tue 5 Jan | STATUS, DECISIONS, `ops/reports/SPRINT-2-REPORT.md` | Sprint review Thu 7 Jan |

**Critical path:** T-019 → WP-02 → WP-03/04 → WP-05 → WP-08 → WP-09 → T-030.
**Fix passes:** at most one per package, sent back to the original builder with a specific list. If it still falls short, I fix it or flag it.

## 5. Where QA re-check 1 items land

| # | Item | Lands in | Before |
|---|---|---|---|
| 1 | Zero-fill `screen-test-vectors.json` and lexicon examples | T-019; the check that keeps test values synthetic is `app/scripts/check-synthetic` in WP-02 (run by `check.sh`) | WP-02/06 ✔ |
| 2 | T02-M4 decision (C-18); `bx-0000000`; "X here"; CR-EN-006 | T-019 (+ scenarios in T-020) | WP-07/08 ✔ |
| 3 | G-17 in-person location string; G-18 rendered `user_arranged`; G-19 MOVE_ITEM_DATE; G-20 `model_called`, `validation_attempts_equals`; §6.4 VISA_ATTENDANT_LIMIT (C-22) | T-019 (+ T-020; T-005 gets the matching edit endpoint) | WP-08/09 ✔ |
| 4 | EARLIEST tie rule (C-19); the five T-002 v1.2 calls (C-20); §6.1 supersedes the brief wording (C-21) | DECISIONS (CEO) → T-019, T-020 | — |
| 5 | WP-07 DoD (me, §7 below); D15-F3 title (T-019); scenario where §6.1 and the brief differ (T-020) | — | — |
| 6 | PRD chat privacy; landing call-back line; Counsel Brief l.40; C8 "try to" | T-017 | — |
| 7 | [REPLY_TIME] = "within 2 business days" | T-003b | WP-17 |
| 8 | X-M9 streaming and plan-diff payloads | T-005 | WP-16/17 |

## 6. Codebase rules applied (F-12, handbook §4)

- `app/` only; `git init` in WP-01 with hooks, `.gitignore`, convention and ADR drafts in the first commit. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (enforced by the commit-msg hook). No remote, push, PR, deploy or account.
- No npm packages in WP-01–11. Anything that needs one stops and goes to the main session (FA-9).
- No model or API calls (FA-10 not in place). Synthetic data only; no secrets; never bypass the sandbox or TLS checks (C-08).
- **`.env.example` is blocked by the sandbox** (its read-deny rule covers `**/.env.*`, so git can't add the file). WP-01 lists the variable names in `app/docs/configuration.md` instead and does not create the file or work around the rule. Raised with the main session as a founder decision.
- Files are never named `.env*`, `secrets` or `credentials*` (sandbox read-deny paths).

## 7. Amendments to `05-build-plan.md` for this sprint

- Contracts are copied to `app/contracts/v1.3/` (the plan says `v1.1/`).
- WP-03: **76/76 vectors** (the plan says 68; v1.3 adds D11-F2 and D14-F5, C-24), read from the contracts copy.
- WP-07: invalid E27 fails on **exactly the set stated in contracts v1.3 README §5** (v1.2's set was V3, V4, V6, V7, V8, V10, V11, V13, V14; T02-M4 changes the composition shape, so T-019 restates it). Closes R1-N8.
- WP-07 implements V5 and V16 as pure checks over injected rule outcomes and costed totals, so it doesn't wait for WP-03/04; WP-08 wires them.
- WP-08 deep-equals `RenderedPlan.E01` **v1.3**.

I've recorded these in the build plan's header as a dated note.

## 8. Spend forecast

| Run type | Runs | Each [E] | Subtotal [E] |
|---|---|---|---|
| Heavy (T-019, T-020, T-022, T-023, T-025, T-026, T-027, T-029, T-030, T-003b) | 10 | US$8–15 | US$80–150 |
| Medium (T-021 ×2 stages, T-005+T-024, T-016, T-028, T-031) | 6 | US$4–8 | US$24–48 |
| Fix passes (capped at one per package) | ~4 | US$2–5 | US$8–20 |
| CEO orchestration and reviews | — | — | US$15–25 |
| **Total** | | | **US$127–243; central ≈ US$165** |

- Rates as in Sprint 1 [F, Anthropic price table]: Opus 5.5 US$4 / M input, US$20 / M output, US$0.20 / M cache read. Run sizes are my estimates [E].
- **Guardrail:** I track every run in `ops/STATUS.md`. If the forecast passes US$200, I message the main session first. Cut order: T-028 folds into T-030; T-003b drops to the copy deck only (boards later); T-031 merges into T-030.

## 9. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| No type-checking until FA-9 | Type errors slip through | Tests on every module; erasable syntax only; WP-12 runs `tsc` over Phase A |
| Spec churn after WP-02 copies v1.3 | Rework | One fix pass before the copy; the manifest check fails on drift; changes go to `Sprint-1/planner/` first with a version bump |
| Parallel builders collide in git | Broken `main` | Worktrees per parallel builder; only the CEO merges |
| Consumer-reviewer goes easy on code it depends on | Weak review | Checklists in each brief; QA gates recompute independently |
| T02-M4 residual (free-text questions and chat) | Clinical claims in chat | C-18 limits free model text to questions and chat; V6–V8 still apply; 100% coordinator review in beta; lexicon breadth + clinical review before G1 (FA-8, paused) |
| Agent-written code mistaken for production-ready | Use with real people too early | The founder reviews and tests all code before any real use (handbook §4); the human-only gates in `05-build-plan.md` §7 stand |

## 10. Founder items

- **Decision needed:** how to provide `.env.example` (§6). My recommendation is in the message to the main session.
- **FA-9** (allow `registry.npmjs.org`) is needed for WP-12, the first task of Sprint 3. Nothing in Sprint 2 waits for it.
