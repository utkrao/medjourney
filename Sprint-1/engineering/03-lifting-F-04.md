# 03 · F-04 lifted: local repository steps, and conditions before a remote

**For:** mj-ceo and mj-tech-lead (§1–§2); the founder (§3–§4). *T-004, rewritten in Amendment A1 after F-12, 23 Dec 2026.*

**Status.** F-04 is lifted for agents (F-12). Code lives in `app/`, under **local git only**. A remote, push, pull request, deploy or new account each needs the founder's approval (handbook §4, §8). **The CEO decides when `git init` happens.** Nothing in `app/` exists yet.

## 1. Before WP-01 (CEO checklist)

| ✓ | Check |
|---|---|
| ☐ | F-12 recorded (done, 23 Dec 2026) and handbook §4 in force |
| ☐ | `05-build-plan.md` accepted: structure, dependency policy, gates, WP order |
| ☐ | `01-security-baseline.md` Part A included in every engineering brief |
| ☐ | The CEO has decided to run `git init`, and briefs mj-tech-lead for WP-01 |

## 2. Local repository: first-day steps for agents (WP-01)

1. **`git init` inside `app/` only.** Default branch `main`. Short-lived local branches are fine. **No `git remote add`.**
2. **`.gitignore`** at minimum:
   - `node_modules/`, build output (`.next/`, `dist/`), coverage, logs;
   - `.env` and `.env.*` **except** `.env.example`;
   - `*.pem`, `*.key`;
   - OS and editor files;
   - local database files (PGlite data folders).
3. **`.env.example`** with variable **names only**, empty values. For example `ANTHROPIC_API_KEY=`, `DATABASE_URL=`, `PLANNER_KILL_SWITCH=`. The README says real values are set by the founder outside the repository.
4. **`package.json` with zero dependencies:** `"type": "module"`, `"private": true`, `engines.node ">=26"`, and scripts `test` (`node --test`) and `check` (`sh scripts/check.sh`). Add `.nvmrc` (`26`). The `.npmrc` policy (`ignore-scripts=true`, `save-exact=true`, `engine-strict=true`) is added in WP-01 so it applies to the first install.
5. **Network-free hooks**, kept in the repository (`scripts/hooks/`) and switched on with `git config core.hooksPath scripts/hooks`:
   - **pre-commit:**
     - block `.env*` (except `.env.example`) and key files;
     - grep the staged diff for secret patterns (Anthropic, AWS, GitHub and Slack token shapes, private-key headers);
     - run the import-boundary check (`src/core` → `node:*` only);
     - run the contract-manifest check;
     - run `node --test` and the eval harness on frozen fixtures.
   - **commit-msg:** require the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

   All of this was tested on this machine in a throwaway scratchpad repository (`05-build-plan.md` §5). Cases blocked: a missing trailer, a staged `.env`, a dummy `sk-ant-…` string, a failing test. A clean commit was accepted.
6. **Commit convention:**
   - small commits;
   - first line ≤ 72 characters, imperative ("Add rules D1–D5 with vectors");
   - the body lists any spec deviation and the WP number;
   - the trailer last.
   - One dependency per commit (`05-build-plan.md` §2). Never `--no-verify`. Tag contract versions (`contracts-v1.1`).
7. **First commit:** README, `.gitignore`, `.env.example`, `package.json`, `.npmrc`, `.nvmrc`, hooks, `scripts/check.sh`, empty folders for the `05-build-plan.md` §1 tree (with `.gitkeep`), ADR-011…013 drafts. Then prove the hooks work, as in step 5.
8. **Report back to the CEO:** the tree, `git log`, the hook-test output, and confirmation that `git remote -v` prints nothing.

## 3. Founder's conditions before adding a remote

A remote copies the code off this machine, so it is outward-facing and needs your approval. Tick all of these first.

| ✓ | # | Condition | Evidence (kept outside the repository) |
|---|---|---|---|
| ☐ | R1 | **Company incorporated (FA-5)**, or a **counsel-approved interim** (Contractor Brief D6) stating who holds the account and the code in trust, and how they transfer | Certificate of incorporation and PAN, or counsel's written approval |
| ☐ | R2 | **Founder's IP is clean:** your employer position checked (FA-1, Brief Q10), and the founder IP deed (D5) signed or timed by counsel. **Ownership of AI-generated code** under the provider's terms and Indian law confirmed by counsel [COUNSEL] | Counsel's notes; signed D5 |
| ☐ | R3 | **The hosting account is in the company's name**, opened with a company-domain address (after FA-2), with MFA (security key), billed to the company (`00-founder-setup-checklist.md` B1–B3) | Account register entry |
| ☐ | R4 | **The repository is private**, and these are switched on before the first push:<br>• org requires 2FA; base permission "no access"; no public repositories or forks;<br>• `main` protected: PR required, status checks required, no force-push or deletion, no bypass;<br>• secret scanning with push protection (or gitleaks in CI);<br>• Dependabot alerts | Screenshot of the settings |
| ☐ | R5 | **A whole-history secret scan is clean** before the first push (local commits are copied as they are). The licence report has no GPL or AGPL | Scan output |
| ☐ | R6 | **Agent access is scoped:** if agents push, they use a token limited to this one repository (contents and PRs only; no admin, no settings), and **they can't merge to `main`**: you approve. Agents never hold the token in a file | Token scope noted in the register |
| ☐ | R7 | **Recorded** in `ops/DECISIONS.md`: which remote, who can push, and that the synthetic-data rule still holds | The decision row |

**CI on the remote** runs the same `scripts/check.sh`, plus type-check, lint, licence and audit, browser accessibility and performance checks (`05-build-plan.md` §3). CI hardening:
- the default token is read-only;
- third-party actions are pinned to a commit SHA;
- no static cloud keys: use OIDC once a cloud account exists;
- environment protection on any deploy target.

## 4. Before any human contributor (only if you hire later)

These conditions stay from the original T-004. They apply to a person, not to agents.

| ✓ | Condition |
|---|---|
| ☐ | **IP assignment signed** before their first commit: the Master Consultancy Agreement (Contractor Brief D1) with the §4 assignment terms (perpetual, worldwide, irrevocable, future works, no lapse, handover, further assurance), plus the confidentiality, data-protection, AI-tool and open-source clauses (Q5, Q8) |
| ☐ | R1–R3 above in place: company or interim, founder IP, company accounts |
| ☐ | `01-security-baseline.md` **Part B** accepted, dated |
| ☐ | A named account with least privilege; offboarding steps ready (01 Part B) |
