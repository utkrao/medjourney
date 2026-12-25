# Sprint plans 5–16: planning note (F-41)

For the founder and the first mj-ceo session in the new setup. Written 25 Dec 2026 by mj-ceo, before the move, from the files in this folder only. **Documents only:** no code, no packages, no model calls, no outside service, and nothing in `app/` changed.

> **Status of the pack.** Sprint 5 is **approved** (F-40); mj-ceo re-checks its plan and briefs in the new setup before starting, and work within F-40's scope and budget needs no second approval. **Sprints 6–16 are drafts:** each needs the founder's approval before it starts, after mj-ceo re-checks it against the latest results (F-41).

## 1. What I wrote

| File | Lines | What it is |
|---|---|---|
| `Sprint-5/SPRINT-PLAN.md` | 171 | Approved sprint (F-40): set-up check, WP-12, WP-14, run-budget gate, WP-13 spike |
| `ops/briefs/T-048.md` | 53 | Set-up check part 1: hooks, gate and policy tests in the whole-folder repo (first task) |
| `ops/briefs/T-049.md` | 46 | Set-up check part 2a: GitHub Actions workflow; old-environment rules out of `app/` docs |
| `ops/briefs/T-050.md` | 42 | Set-up check part 2b (mj-ceo): handbook and role files; first-week cost and pace |
| `ops/briefs/T-051.md` | 49 | WP-12 toolchain (from T-037 Part 1, as the handover §3 says) |
| `ops/briefs/T-052.md` | 53 | WP-14 database runtime and Postgres `PlanStore` (T-037 Part 2 plus the handover additions) |
| `ops/briefs/T-053.md` | 51 | Run budget and abort signal (C-39; J-1(b); API §12) |
| `ops/briefs/T-054.md` | 76 | WP-13 adapter (part 1) and live spike (part 2), ≤ US$25 |
| `ops/briefs/T-055.md` | 31 | QA gate: set-up check |
| `ops/briefs/T-056.md` | 29 | QA gate: WP-12 |
| `ops/briefs/T-057.md` | 40 | Cross-review: WP-14 and the gate (mj-ai-engineer) |
| `ops/briefs/T-058.md` | 39 | QA gate: WP-14 and the gate, a verdict per area |
| `ops/briefs/T-059.md` | 31 | Cross-review: WP-13 adapter before any live call (mj-tech-lead) |
| `ops/briefs/T-060.md` | 34 | QA gate: WP-13 code and the spike write-up |
| `Sprint-6/SPRINT-PLAN.md` | 146 | Web foundation, model decision applied, journey screens (S6-01 … S6-09) |
| `Sprint-7/SPRINT-PLAN.md` | 132 | Planner UI and internal alpha (S7-01 … S7-08) |
| `Sprint-8/SPRINT-PLAN.md` | 145 | Data admin, accounts and consent, website and CMS, first AWS preview (S8-01 … S8-08) |
| `Sprint-9/SPRINT-PLAN.md` | 136 | Journey request and hub, review queue, eval set v2, SOPs, ops role descriptions (S9-01 … S9-08) |
| `Sprint-10/SPRINT-PLAN.md` | 128 | Quotes and payments (test mode), travel desk, dashboard, reviewer pack (S10-01 … S10-07) |
| `Sprint-11/SPRINT-PLAN.md` | 119 | Reviewer fix pass, care plan, notifications, DPDP tooling (S11-01 … S11-06) |
| `Sprint-12/SPRINT-PLAN.md` | 146 | G1 readiness (S12-01 … S12-09) |
| `Sprint-13/SPRINT-PLAN.md` | 128 | Closed beta, ops staff start, G2 preparation (S13-01 … S13-06) |
| `Sprint-14/SPRINT-PLAN.md` | 120 | First real journey (G2) and hardening (S14-01 … S14-06) |
| `Sprint-15/SPRINT-PLAN.md` | 114 | Public launch (G3) (S15-01 … S15-05) |
| `Sprint-16/SPRINT-PLAN.md` | 108 | Hypercare (S16-01 … S16-06) |
| `ops/reports/SPRINT-PLANS-5-16-NOTE.md` | 153 | This note |
| `ops/DECISIONS.md` | +1 row | C-51 |
| `ops/STATUS.md` | +1 line | Under the Sprint 4 section's "Next" |

**Task IDs.** Sprint 5 uses real IDs **T-048 to T-060** (T-047 was the highest used; nothing in `ops/` mentions T-048 or later). T-018 keeps its existing brief. Sprints 6–16 use provisional IDs (`S6-01` …); mj-ceo assigns real T-numbers when each sprint is approved.

**Format.** Each plan follows `Sprint-4/SPRINT-PLAN.md`'s style, extended to stand alone: banner, goal, task table, order and parallel work, founder actions with dates from MASTER-PLAN §6.7.5, exit criteria (the §6.7.1 common set plus sprint-specific, with PRD acceptance IDs), gates touched, risks and cut order, budget [E] with agents and API kept apart, rules for every run, and "Re-check before starting". Sprints 6–16 add a brief outline per task (goal, inputs, deliverables, acceptance, owner, reviews, rules).

## 2. How the Sprint 5 briefs were checked

mj-tech-lead read the Sprint 5 briefs against the code in `app/` (read-only; no edits, no git writes) and returned 2 Majors, 17 Minors and 4 Nits, with no blockers. **I applied all 23.** The two Majors:
- T-049's red-CI proof can't be committed with a plainly failing test, because the hook runs the tests; it now uses a test that fails only in GitHub Actions.
- T-053 pointed at `untilCancelled` for every route. P1 and the P10 recompose call the model through the pipeline, and **only compose runs hold a generation slot**, so the abort is threaded both ways.

Other fixes included:
- "nothing stored after the deadline" corrected: P1 and P10 must store a COORDINATOR_FALLBACK version;
- `git push -u` removed, because it writes `.git/config`;
- the hook tests isolated from inherited `GIT_CONFIG_PARAMETERS`;
- the CI secret scan widened to the whole repository, so it matches the hook;
- every `api-v1.2.3` reference repointed in one commit;
- the SDK import rule made repository-wide;
- the test run strips the API key during the spike;
- the licence rules for `OR`/`AND` and PostgreSQL;
- a 2-minute cap on the slower two-store test run.

mj-tech-lead's read-only scan of the whole folder with today's secret-scan rules found **0 hits in 1,286 files**.

## 3. Assumptions

1. **The repo is as MASTER-PLAN §13.1 says:** `main` 423925d, `app/` history ending at ee2d808, `check.sh` 10/10, 1,805 tests (C-50). The handover §1 says 1,801. That figure predates fix pass 3, so it is stale.
2. **F-22 stays for Sprint 5 with the path `app/scripts/hooks`** (F-40(2)). Later plans say "while F-22 stands".
3. **Worktrees** move to `<repo root>/.worktrees/<task>`. T-048 recommends this; it is not decided until T-048 reports.
4. **Merges** are local `--no-ff` merges with the hooks flag, then a push of `main`, after the cross-review, QA and a green CI run. Pull requests are optional (F-36(2) doesn't require them).
5. **Package versions** default to F-27's. F-36(1) allows another exact version of a roadmap package if it passes the policy, with the reason recorded.
6. **Reviews.** The set-up check gets a QA gate without a cross-review (tooling, not product behaviour). WP-13 gets a cross-review before any live call and a QA gate after. §6.7.3 names neither; these are my calls.
7. **The budget bands are MASTER-PLAN §6.7.3's.** They are earliest-date plans [E] and are re-based once T-050 has measured the new setup (§6.7.1). Past sprints ran at or above their bands: Sprint 2 ≈ US$185–195 against US$100–200; Sprint 4 ≈ US$135–200 against US$110–170.
8. **Agents never read real personal, patient or hospital data** (handbook §4; F-38(3)). From Sprint 12, agents work from counts and aggregates the founder or ops share.
9. **Hiring.** No hiring is raised beyond F-37(5)'s ops roles (F-11).

## 4. Budget, Sprints 5–16 [E]

Agents and Claude API kept separate. Bands from MASTER-PLAN §6.7.3 unless marked.

| Sprint | AI agents [E] | Claude API | Other costs [E] (source) |
|---|---|---|---|
| 5 | US$120–200 (approved, F-40); my forecast US$118–193, or US$124–203 with T-018 | **≤ US$25** spike (decided, F-37(2)) | — |
| 6 | US$100–180 | To be decided (optional live re-check of the new prompt version) | — |
| 7 | US$120–200 | To be decided (optional live alpha run) | — |
| 8 | US$150–230 | To be decided (live use on the preview) | AWS ≈ ₹25,000 a month from the preview (financial model row 32; checklist B4) |
| 9 | US$150–230 | To be decided (eval set v2 live runs) | AWS as above |
| 10 | US$150–230 | — | AWS as above; Razorpay test mode |
| 11 | US$150–230 | To be decided (eval set v2 on the chosen model, before G1) | AWS as above |
| 12 | US$100–180 | To be decided (live G1 acceptance runs) | Production AWS (estimate from S10-04) |
| 13 | US$80–150 | Planner runtime within **₹20,000 a month** (F-38(8)) | Ops staff ≈ ₹97,500 a month from July (Guardrails §2); 24×7 line ₹64,000 in the model (F-38(7)) |
| 14 | US$120–200 | Runtime within the cap | Pen test ≈ ₹2.5 L and accessibility audit ≈ ₹0.75 L, one-off (checklist B11) |
| 15 | US$80–150 | Runtime within the cap | — |
| 16 | US$60–120 | Runtime within the cap; a model move's live evals to be decided | — |
| **Total** | **US$1,380–2,300** (the sum of the bands; matches §6.7.3) | **≤ US$25 decided**, plus runtime from G1 within the cap; other amounts to be decided | As listed |

For comparison, the financial model's central "AI agent usage" line is ₹33,150 a month [E] (Guardrails §3).

## 5. Founder decisions each sprint needs, and by when

Dates are earliest dates [E] (F-36(4)).

| Sprint | Decisions and founder actions | By when |
|---|---|---|
| 5 | None to start (F-40). **FA-10** (own Claude API organisation, US$25 limit, key in the environment), before T-054 part 2. [R] Optional: protect `main` with the CI check; turn on secret scanning and Dependabot [VERIFY plan]. FA-7 is still open (§10.2 row 4). **At the end:** ADR-004 (the model); review the production AI cap (F-38(8)); F-21/F-22 after CI runs (F-40(2)); the re-based bands; Sprint 6 approval | FA-10 in the first week; end decisions before you travel on 26 Jan |
| 6 | Approve; ADR-004; the cap; an API amount for any live re-check (to be decided); Playwright's browser host if your sandbox needs it | ≈ 18 Jan |
| 7 | Approve. After it: look at the internal alpha; PC-10 limits (F-40(3)) | ≈ 1 Feb (you are travelling 27 Jan – 19 Feb) |
| — | **G1 target review after the visits** (F-37(3); §10.3 row 15) | Late Feb |
| 8 | Approve; **FA-20** AWS account (after incorporation, done by end Feb); how CI authenticates to AWS for previews (to be decided); veto window for the auth and infrastructure ADRs (F-38(5)) | ≈ 1 Mar |
| 9 | Approve; **FA-21** SES domain; an API amount for eval set v2 live runs (to be decided); read the role descriptions (FA-23) | ≈ 22 Mar |
| 10 | Approve; **FA-22** Razorpay (KYC takes weeks); **FA-8** reviewers engaged in April; **margin policy** before any real quote (§10.2 row 1); send the reviewer pack | ≈ 12 Apr |
| 11 | Approve; pass on the reviewers' findings and counsel Part B (B2, B6) and the J-10/DM-17 answer; an API amount for live evals (to be decided) | ≈ 3 May |
| 12 | Approve; default package (§10.2 row 2); **FA-24** production go-ahead; **FA-13** (112); **FA-14** (review and test the code); **FA-25** Claude production workspace and zero data retention (to be decided); the beta invitee list (size decided, F-38(1)); **FA-26** book the pen test and audit; an API amount for G1 acceptance runs. **At the end:** the G1 go | ≈ 1 Jun |
| 13 | The G1 go; **FA-27** insurance; **FA-29** G2 agreements; margin policy and first prices (§10.3 row 2) | July |
| 14 | The G2 go; pen test and audit run; **FA-28** NABH MVTF and grievance officer | August |
| 15 | Approve; FA-28 complete; **the public-launch decision and production go-ahead** | Late Aug – Sep |
| 16 | Approve; who carries the monthly clinical safety review (to be decided); Phase 2 scope | Sep – Oct |

**One more, optional:** F-39 (quality over budget, fix every in-scope Minor now) applied to Sprint 4 only. From Sprint 5 the plans follow §6.7.1's "at most one fix pass" per task. Say if you want F-39's rule for any later sprint, for example the safety-critical Sprints 11 and 12.

## 6. Where I think MASTER-PLAN should change (proposed; I didn't edit it)

1. **§6.7.3 Sprint 8's exit list.** It names AC-B1–B5 and AC-I1–I3, but **AC-B3** (a request needs C2/C3), **AC-B4** (a quote request creates an ops task and a "Requested" email) and **AC-I2** (a secure-link reply sets QUOTED) depend on WP-22's journey request and secure links (Sprint 9), whose exit list already names them (PRD-2 Modules B and I). Sprint 8 should list AC-B1, AC-B2, AC-B5, AC-I1, AC-I3, plus AC-B3's consent side.
2. **§6.7.3 Sprint 5 and the build plan's WP-13 row say "M1–M18".** Runbook v1.2 added M19 and M20, so the table is M1–M20.
3. **§4.5 and §13.3 still give the hooks flag as `scripts/hooks`.** In the whole-folder repo it is `app/scripts/hooks` (F-40(2); T-048). Update at the Sprint 5 close.
4. **§6.7.1, common exit criteria.** Say where the network checks run: `npm audit` and `npm audit signatures` in GitHub Actions, while `check.sh` stays network-free (build plan §3).
5. **§4.5 "code only in `app/`".** Record the exception for `.github/workflows/` at the repository root, which F-36(2) requires.
6. **Claude API lines.** §6.7.3 budgets API spend only for Sprint 5 (≤ US$25) and the runtime from G1. Live re-checks and live eval runs come up in Sprints 6, 9, 11, 12 and 16 (and possibly 7 and 8). Each needs a founder-approved amount, so add an API line per sprint, set at each approval.
7. **Sprint 8's band.** Three size-L packages (WP-19, WP-20, WP-21), plus STEP-1 and the AWS preview, at US$150–230 [E]. Sprint 4's one L-sized package (WP-16 part 2) cost ≈ US$135–200 [E]. Re-base it after T-050, or move STEP-1 (cut-line item 4) to Sprint 9 now.
8. **Sprint 12's verified-data check.** §6.7.3 gives it to mj-partnerships-lead, but F-38(3) keeps real data away from agents. Proposal: the founder runs WP-19's stale-data report in production and shares only counts per hub; the agent writes the checklist.
9. **Sprint 16's "monthly safety review with the clinical advisor".** F-37(8) engages a clinical reviewer in April for G1; an ongoing monthly clinical review after launch isn't decided. Mark it "to be decided by the founder" (no hiring raised, F-11).
10. **§9 founder actions.**
    - Add an FA for checklist B9 (maps API and a daily FX feed, "before real plans"), which no FA covers today.
    - Add an FA for how CI authenticates to AWS for preview deploys (Sprint 8).
11. **§6.7.3 Sprint 5's reviews.** Record the set-up check's QA gate and WP-13's pre-live cross-review and QA gate (my calls in this pack).

## 7. What I could not settle (to be decided)

- **Live Claude API amounts** for Sprints 6, 7, 8, 9, 11, 12 and 16 (each a founder approval).
- **How CI authenticates to AWS** for preview deploys (Sprint 8).
- **Who runs the verified-data check** in production (Sprint 12; see §6 item 8).
- **The beta invitee list** (F-38(1) sets 20–30 from first-wave markets, not who).
- **FA-25:** Claude production workspace and zero data retention, with counsel's B6.
- **Still open in MASTER-PLAN §10:** margin policy; default package; final prices; insurance products.
- **The monthly clinical safety review** after launch.
- **The fare-search provider,** only if FLT-1 is built.
- **The worktree location** (T-048 decides) and **whether the browser checks run on every push** (CI time; mj-ceo decides in Sprint 6).
- **The PDF approach for AI-11** (a package chosen under F-38(5), or the browser's print).
- **Facts marked [VERIFY] in the plans:** Node 26 on `actions/setup-node`; Actions minutes and secret scanning for a private repository on your GitHub plan; SSE through the Next.js mount; the runbook's S1–S17 (re-verified before the spike).

## 8. Spend on this task [E]

- **What ran:** one mj-ceo run (reading, the 12 plans, the 13 briefs and this note) and one mj-tech-lead read-only check of the Sprint 5 briefs.
- **Estimate:** **≈ US$35–60 [E]**, by the house method (bands from run sizes; I can't see per-run cost). That is inside the ≈ US$40–90 [E] estimate for F-41, at its lower end.
- **No other spend:** US$0 on API calls; no packages; no outside service; no BCG connector, skill, data or system (F-33).
