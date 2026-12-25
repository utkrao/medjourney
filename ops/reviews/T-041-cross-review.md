# Cross-review of T-041 (contracts v1.5 + eval set v1.4, adopted in `app/`; K-1 in the validator)

**Reviewer:** mj-tech-lead (T-042a Part 0; I own the API contract and the packages T-041 touched, and WP-16 part 2 builds on it) · **For:** mj-ceo; mj-ai-engineer for the items routed to them · **Date:** Thu 24 Dec 2026
**Under review:** `main` at **126b418** (the T-041 merge; branch `T-041` final SHA aebd450), read-only on mj-ai-engineer's files. Probes ran against a `git archive` export of 126b418 in the session scratchpad, so no review command touched the repository's working trees.
**Baseline at 126b418, re-run by me in my worktree:** `sh scripts/check.sh` **10/10**; `node scripts/run-tests.ts` **1,594/1,594**; evals 207 runs, 50 PASS, 157 SKIP (8 partial), 0 FAIL, 0 ERROR. Matches the T-041 report.
**Method:** I read the diff 8a85af3..126b418 in my packages (WP-02 manifest and types, WP-08 catalogue and renderer, WP-16 events, adapter and test support) and `evals/lib/edit.ts` (PC-10), then wrote 11 probes of my own (`scratchpad/T-042a/probes/xr_probes.ts`, `xr_edit.ts`) before reading T-041's own verification section.

## Verdict: ACCEPT

**0 Blockers, 0 Majors, 1 Minor (X-1, mine, fixed), 3 Nits (X-2 mine, fixed; X-3 mj-ai-engineer; X-7 mine, fixed by API v1.2), 3 notes for T-042b (X-4 to X-6).**

T-041's changes in my packages are minimal and correct: the 7 catalogue strings and 5 map entries match catalogue v1.5 byte for byte (the existing catalogue test plus my XR4); NOTICE_PRIORITY equals the catalogue's priority line and Q17 is INFO (XR4, XR4b); every frozen-copy reader moved to v1.5; E01's numbers are unchanged. The PC-10 harness editor does what contracts §7.4 says (XR3, XR8–XR10), so P9 (T-042b) can match it. The one real defect is the stale `MJ-Contract` header (X-1).

## Probes (mine, before reading T-041's verification)

| # | Probe | Result |
|---|---|---|
| XR1 | A PREFERRED_HOSPITAL_NOT_PLACED notice with another template, a promise text, BLOCK, TURN, CHAT_REPLY against API v1.1.1 | **Accepted** (unpinned) → X-7; pinned in API v1.2, and the v1.2 test refuses 6 variants |
| XR2 | K-1 against look-alike brackets: `［REPLY_TIME］`, `｛a｝`, `⟦EMERGENCY NUMBER⟧`; controls `[REPLY_TIME]`, `{a}`, `(a frame)` | Look-alikes pass V4 and PlanView's ASCII pattern → X-3. Controls behave (`[…]`, `{…}` → V4:BARE_BRACKET; round brackets pass) |
| XR3 | Every item key (18) is removable or has a refusal reason in `edit.ts`; none is both | OK |
| XR4 | Catalogue v1.5 priority line vs `NOTICE_PRIORITY`; Q17 severity | OK (18 codes, same order; INFO in both) |
| XR5 | `DEFAULT_API_CONFIG.contract` | `api-v1.1; contracts-v1.4` while contracts v1.5 are adopted → **X-1** |
| XR6 | Each `CONTRACTS_V15_EXAMPLE_TEXT` entry occurs in the API examples | OK (4, 8, 4, 4, 3, 6, 5 occurrences; no dead entry). The table is now deleted (API v1.2) |
| XR7 | `chatHistory` / `clarifyingQuestionsTurn` on E01 and on a question with a placeholder plus a blank line | OK: questions first, earlier turns copied, placeholder kept unresolved, blank line dropped |
| XR8 | REMOVE_ITEM `transfer` on E01 option A | OK: removed; BALANCED → CUSTOM; excl. hospital low 162,000 → 154,000; changes = transfer `provider_ref` and `cost` → null, contingency `cost` |
| XR8b | Those change entries as PlanDiff.v1 `change` objects | Valid; PlanDiff also has field `item` for added/removed, which the harness doesn't write → X-4 |
| XR9 | REMOVE then ADD the transfer | Totals return exactly; the option stays CUSTOM; the TRANSFER selection loses `LOWEST_RANGE` → X-6 (as §7.4 states) |
| XR10 | Refusals: locked → ITEM_LOCKED; `hospital_consult` → HOSPITAL_DECIDES; present → ALREADY_PRESENT; unknown candidate → CANDIDATE_NOT_LISTED | OK |
| XR11 | MOVE_ITEM_DATE on six movable fields: any USER_EDIT BLOCK? | None reachable on E01; two moves throw `EvalHarnessError` (negative nights; no interpreter in option A) → X-5 |

## Findings

| ID | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| **X-1** | Minor (mine) | `src/server/api/config.ts:43` | The `MJ-Contract` header still said `contracts-v1.4` after T-041 adopted v1.5, so every response mis-stated the planner contracts the server implements. The tests pinned the stale string in four places | **Fixed** in 5546d92: one constant `MJ_CONTRACT`, a test that ties its contracts part to `CONTRACTS_VERSION` and its API part to the frozen copy (fails on the old value). Now `api-v1.2; contracts-v1.5` (f0944cf) |
| **X-2** | Nit (mine) | `catalogue.ts:209` ("all 25 codes"), `test-support/api-contracts.ts` ("contracts v1.4" ×2), `contract-copy.test.ts`, `node-adapter.ts` (×2), `events.ts:82` | Stale version words in comments and a test title | **Fixed** in 5546d92 |
| **X-3** | Nit (mj-ai-engineer: validator; mine: schemas) | `src/core/validator/text-checks.ts:53` (`hasBareBracket`); PlanView/PlanEvent `^[^\[\]{}]*$` | Fullwidth `［ ］ ｛ ｝` and `⟦ ⟧` pass V4's K-1 rule and the API patterns. A model writing "Should we reply ［REPLY_TIME］?" would show what looks like an unfilled slot. Low likelihood (the model writes ASCII brackets), not a schema break | Route to the T-043 fix pass or contracts v1.6: check brackets on the NFKC form (maps the fullwidth set) plus `⟦⟧〔〕【】`; the API patterns follow in the next API version. Not changed here: the validator is mj-ai-engineer's and the API copy is frozen |
| X-4 | Note (T-042b) | `evals/lib/edit.ts:244–262` vs PlanDiff `field: item` | For a removed or added item the harness writes `provider_ref` and `cost` to/from null; PlanDiff also has `item` | **Decided in API v1.2 §4 P9:** P9 writes `item`, then `provider_ref` and `cost`. That is a superset of the harness's entries, so `changes[k]` and `cost_diff_shown` read the same values. Agree with the harness |
| X-5 | Note (T-042b) | `edit.ts` `moveItemDate` vs `finishItemEdit` | PC-10 refuses on a USER_EDIT BLOCK on any option (EDIT_BLOCKED); MOVE_ITEM_DATE never checks. No eval depends on it (XR11 found no reachable BLOCK). The harness throws on negative nights | P9 refuses on any BLOCK for all three kinds (API §4 P9), and answers 422 INVALID_RANGE where the harness throws |
| X-6 | Note | `edit.ts` `addItem` | A REMOVE then ADD round trip restores the totals but the option stays CUSTOM and the re-added item has no reason codes | As contracts §7.4 says (no reason code without the model). Undo (P11) is the way back to the labels. Agree |
| **X-7** | Nit (mine) | `Sprint-2/api/schemas/PlanEvent.v1.json` (v1.1.1) | PREFERRED_HOSPITAL_NOT_PLACED had no pin, so `events.test.ts`'s "17 PLAN codes validate" passed vacuously for Q17's text | **Fixed** by API v1.2 (pin) and e55f897 (a test that passes the real notice and refuses 6 variants) |

## Items for the CEO

1. X-3 goes to mj-ai-engineer (T-043 fix pass or contracts v1.6). Low risk; no exposure before WP-13.
2. Nothing in T-041 blocks WP-16 part 2. The P9 reading of the harness (X-4, X-5) is written into API v1.2, so T-042b builds P9 to match `evals/lib/edit.ts` plus the API's refusals.
