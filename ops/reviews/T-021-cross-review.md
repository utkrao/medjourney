# Cross-review of WP-02 (T-021 stages 2–3): contracts, primitives, contract checker

**Reviewer:** mj-ai-engineer (T-023; spec author of contracts v1.3) · **For:** mj-ceo · **Date:** 24 Dec 2026
**Under review:** `main` at `3ee2030` (WP-01 `0dccab1…351ad44`, WP-02 `7b769ad…402de82`, stage 3 `3ee2030`), checked in `app/.worktrees/T-023` before any T-023 change. Read-only: I changed no WP-02 file.

## Verdict: ACCEPT WITH FIXES

The contract layer is sound. The checker implements exactly the 29 keywords the v1.3 schemas use, and 11 probe cases of my own behave as draft 2020-12 says. Money reproduces every E01 total, contingency and BDT display. The synthetic check applies the amended "00" rule correctly, and the manifest check catches edits, missing files and extra files. I found **no defect in the checker, money, dates or the synthetic rule**.

One fix is needed before the parallel branches merge: **R-1**. The plain gate fails in every git worktree. That is a WP-01 test, but it blocks the C-16 review protocol and the "plain check.sh green" criterion of T-022, T-023 and T-024. The other findings are minor or nits.

| # | Severity | Area | Finding | Owner |
|---|---|---|---|---|
| R-1 | **Major** | gate (WP-01) | Plain `sh scripts/check.sh` fails in every worktree: `.git` is a file there | mj-tech-lead / CEO |
| R-2 | Minor | hand-off (WP-02 report) | "V1 = checker.check('PlanComposition.v1.json')" reports an over-long explanation as V1, not V10 | Fixed in WP-07 (T-023); correct the note |
| R-3 | Minor | money | `roundRangeOutward` drops `fx_rate_id` from a converted range | mj-tech-lead (WP-04 will hit it) |
| R-4 | Nit | ids | `formatId(prefix, body, scope)` can produce a hospital ID that fails Common `hospital_id` | mj-tech-lead |
| R-5 | Nit | manifest | Only the five folders are frozen; the README that defines §5.5 (WP-07's E27 set) is not | CEO, next contract version |
| C-1 | Minor | contract (mine) | `invalid/PlanRequest.has-passport-field` also fails for a reason it does not state (WINDOW without `to`) | mj-ai-engineer, next contract version |
| C-2 | Info | contract (mine) | README §3 ignores record-ID-shaped strings before the phone scan (`ph_254711111111` passes) | mj-ai-engineer, next contract version |

## Findings

### R-1 (Major) Plain gate fails in every git worktree
- **Where:** `scripts/lib/repo.ts:47-55` (`walkFiles` skips `SKIP_DIRS` only for directories) with `scripts/lib/repo.test.ts:10-13` (asserts no walked path has a `SKIP_DIRS` segment).
- **Evidence:** in a worktree, `.git` is a file (`gitdir: …/app/.git/worktrees/T-023`), so the walk returns it and the test fails:
  ```
  $ cd app/.worktrees/T-023 && git rev-parse HEAD   → 3ee2030…
  $ node scripts/run-tests.ts                        → tests 312, pass 311, fail 1
  ✖ the walk finds repo files and never enters skipped folders  AssertionError: .git  (repo.test.ts:12)
  $ sh scripts/check.sh                              → check.sh: FAILED - unit tests + erasable-syntax import of every .ts module
  ```
  All other steps pass. The pre-commit hook is not affected: it runs on an export of the index, which has no `.git`. The T-021 stage 3 run was in the main worktree, where `.git` is a directory.
- **Impact:** `docs/git-workflow.md` §4 tells reviewers and parallel builders to run `sh scripts/check.sh` in `.worktrees/<task>`. That fails for everyone (T-022, T-023, T-024, and every review worktree). No product-code risk.
- **Fix (one line, in WP-01's file):** in `walkFiles`, test `SKIP_DIRS.has(entry.name)` before the directory check, so a `.git` *file* is skipped too. I did not make this change. It is a shared gate file, and three parallel branches would otherwise fix it three ways.

### R-2 (Minor) V1 must exclude length keywords
- **Where:** T-021 report, stage 2, "Suggested next tasks": "V1 = `checker.check('PlanComposition.v1.json', …)` after V0".
- **Evidence:** the API schema keeps `maxLength` (300 for the explanation, 160 per question) as hints. The checker enforces them, which is correct JSON Schema. Probe P9: a 301-character explanation gives `/options/0/explanation maxLength` on `PlanComposition.v1.json`. Contracts README §5.1 says V1 is "valid against the API schema **as the API enforces it (lengths excluded)**", and §5.2 says "V10 never reports through V1". Followed literally, the hand-off would report V1:SCHEMA and suppress every other check, instead of V10:TOO_LONG.
- **Fix:** no checker change. WP-07 drops `maxLength`/`minLength` errors from V1 (done in T-023, with a test). Correct the hand-off note if it is reused.

### R-3 (Minor) Rounding a converted range drops its rate ID
- **Where:** `src/core/money/money.ts:142-146` (`roundRangeOutward` returns `{currency, low_minor, high_minor}`).
- **Evidence:** `roundRangeOutward(convertRangeOutward(r, 'BDT', fx), 100)` loses `fx_rate_id`. Data Model §1 says "every converted amount stores `fx_rate_id`". My E01 probe had to compare amounts only. The amounts are right: all 9 local-display ranges of `RenderedPlan.E01` reproduce.
- **Fix:** keep extra fields (`{ ...range, low_minor, high_minor }`), or add `roundConvertedRangeOutward` that keeps the ID. WP-04 and WP-08 are the first callers.

### R-4 (Nit) `formatId` with a scope allows an underscore in the body
- **Where:** `src/core/ids/ids.ts:85-90` (`BODY = /^[A-Za-z0-9_]+$/` even when `scope` is given).
- **Evidence:** `formatId('hosp', 'T_01', 'ccu')` gives `hosp_ccu_T_01`, which fails Common `hospital_id` (`^hosp_[a-z]{3}_[A-Za-z0-9]+$`, checker: `pattern`). ULID bodies have no underscore, so `createIdGenerator` is safe; only direct calls are affected.
- **Fix:** with a scope, require `^[A-Za-z0-9]+$`.

### R-5 (Nit) The frozen copy omits the contracts README
- **Where:** `scripts/lib/manifest.ts:15` (`COPIED_FOLDERS`), as 05 §1 specifies.
- **Evidence:** `isContractPath('README.md')` is false. `Sprint-1/planner/README.md` holds §5.5 (WP-07's exact E27 set), §5.2 (precedence) and §3 (the synthetic rule), and a change there is not noticed as drift. A stray file at the copy root is ignored too.
- **Fix (next contract version):** freeze the README and `spike-runbook.md` with the folders.

### C-1 (Minor, contract defect, mine) An invalid example fails for two reasons
- `examples/invalid/PlanRequest.has-passport-field.json` uses WINDOW timing without `to`, so it also fails `required` at `/timing`. WP-02's test records this correctly. The file should fail only on its personal fields. Fix in the next contract version: add `"to"`. WP-06's test asserts that the personal fields are among the errors and that the projection refuses the request.

### C-2 (Info, contract, mine) The synthetic rule ignores record-ID-shaped strings first
- README §3 ignores record IDs before the phone and document scans, so `ph_254711111111` passes (probe). `check-synthetic` implements the rule as written. Next contract version: ignore only IDs whose prefix is a known record type.

## What I checked, with evidence

| Check | Result | Evidence |
|---|---|---|
| Gate at the SHA (worktree) | Everything else green; R-1 | `check.sh`: Node, hooks, secret scan, import boundary, manifest (35 files, matches `Sprint-1/planner`), synthetic (37 files, 0 violations) ok; tests 311/312 |
| Keyword list vs v1.3 schemas | **Exact match, 29** | Independent census (Python, walks schema positions only; `const`/`enum` values treated as data): the same 29 keywords. Formats used: `date`, `date-time` (1 each). All 61 patterns anchored `^…$` |
| `$ref` / `anyOf` / `if-then`: 11 probes of my own | **All as draft 2020-12** | P1 `$ref` plus sibling `maxLength` (both apply). P2 cross-file `$ref` whose target uses `#/…` resolves in the target document. P3 nullable `anyOf`: null passes, the inner `pattern` error surfaces, a wrong type gives one `anyOf`. P4 a later passing branch leaks no errors. P5 `if` with an absent property passes vacuously, so `then` applies; `if` on a non-object passes. P6 `allOf` plus `additionalProperties: false` rejects a sibling branch's property. P7 `uniqueItems` ignores key order; JSON `1.0` is an integer; JS `$` rejects a trailing newline. P8 a `__proto__` data key is an extra property. P9 `contains`+`if/then` on mobility; `maxLength` counts code points (160 emoji pass). P10 a misspelt keyword or unresolved `$ref` throws at load. P11 `format: date` inside a nullable `anyOf` |
| Types vs schemas | OK | WP-02's test covers names and enum values both ways. My rough required/optional cross-check (schema `required` vs `name:`/`name?:` in each type file): no mismatch in 9 files. Nesting waits for `tsc` (WP-12), as WP-02 says |
| Money rounding and FX vs README §6.3 and E01 | **Exact** | With `roundRangeOutward`, `sumRanges`, `percentOfRangeOutward` and `convertRangeOutward`: all 27 item roundings; contingency A/B/C 110–190, 100–180, 100–170; excl 1,620–2,490, 1,550–2,290, 1,530–2,210; incl 5,420–7,690, 5,050–7,190, 4,530–6,410; and all 9 BDT ranges at 120.00000000, outward to ৳100. Reverse direction floors and ceils correctly. A rate without a decimal point is refused, which matches the CandidateSet pattern. IQD/OMR step 10,000 minor and UGX 10. Currency list = INR + all 26 `countries.csv` currencies |
| IDs vs Data Model §1 | OK, R-4 | Prefixes and ULID shape correct; a generated `hosp_ccu_<ULID>` passes `hospital_id`; `it_C_followup_2` and `ms_A_clearance` pass their patterns |
| `check-synthetic` vs README §3 as amended | **Correct** | 14 phone probes: `00000000000`, `0000 000 0000` and `00 0000 000000` pass (`00` not followed by a listed code means a trunk 0, all zero). `00880 1700 000000` passes; `00880 1711 111111` fails. An unlisted code after `+` fails. `+1 212 0000000` fails, as the rule says ("21" is the operator prefix). A 17-digit zero ID passes; a non-zero one fails. Bengali-digit phones are normalised and checked. Real names are flagged by the NAME pattern and the denylist. A 10-digit JSON integer fails; 9 digits pass |
| Manifest check | OK, R-5 | In memory: one flipped byte is reported twice (vs manifest, vs source with offset); a missing file and an extra file in a copied folder are reported |

## Not covered
- I did not re-run WP-02's 48 mutation tests by hand; they pass in the suite.
- ajv parity waits for WP-12. Probe P1–P11 expectations come from the spec, not from ajv.

Probe scripts (throwaway, outside `app/`): `/private/tmp/claude-501/s/959422295605/scratchpad/T-023/probe-*.ts`, `keywords.py`, `types_req.py`.
