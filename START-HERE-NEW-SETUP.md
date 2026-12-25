# Start here: picking MedJourney up in your own setup

**For:** the founder, on your personal laptop with your own Claude account, and the first Claude Code session there. Written 25 Dec 2026 (F-41), just before the move.

**The plan of record is `MASTER-PLAN.md`.** This file only gets you from a fresh laptop to Sprint 5 running. Part A is what you do (about an hour, plus FA-10). Part B is the message you paste into the first Claude session.

---

## Part A: your day-one checklist

### A1. Tools on the laptop
1. **git and the GitHub CLI (`gh`).**
2. **Node 26** (the version in `app/.nvmrc`). With nvm: go into `app/` and run `nvm install`, then `nvm use`.
3. **Claude Code**, installed from the official docs (https://code.claude.com/docs), signed in with **your personal Claude account**. Nothing from your employer: no work account, connectors, plugins or files.

### A2. GitHub
1. Log in as your personal account: `gh auth login --hostname github.com --git-protocol https --web`, then `gh auth setup-git`.
2. Check: `gh auth status` must show **`utkrao`** as the active account.
3. Clone: `git clone https://github.com/utkrao/medjourney.git`, then `cd medjourney`.
4. On github.com, confirm the repo is **Private**, and that **Actions** are allowed (Settings → Actions). Sprint 5 adds the workflow that runs the checks on every push (F-36(2)).

### A3. Check the code works
In the repo: `cd app && sh scripts/check.sh`. Expect **"check.sh: all checks passed"** (10 steps, 1,805 tests, evals 0 FAIL).

Known gap: committing with the hooks fails until Sprint 5's first task fixes them for the whole-folder layout (MASTER-PLAN §13.1). That's expected. Don't work around it by skipping the hooks.

### A4. Claude Code safety settings
- Turn the sandbox on (`/sandbox`) and allow only the hosts the work needs: `registry.npmjs.org` (packages, Sprint 5), `github.com` (push), `api.anthropic.com` (live spike, only after FA-10). Add the Playwright browser host in Sprint 6 (checklist A3).
- Never use a "bypass permissions" mode. Review what agents propose before approving.

### A5. FA-10, the Claude API organisation (first week, before the live spike)
From `Sprint-1/engineering/00-founder-setup-checklist.md` items A4 to A6:
1. A **password manager** first (A5), and ideally two hardware security keys (A6).
2. Create a **Claude Console organisation in your own name**, with a `dev` workspace. Read and accept the terms (checklist §2, "Claude API terms to tick").
3. Set the **Console spend limit to US$25** for the spike (F-37(2)). Prepaid credits, auto-reload off.
4. Create an API key and keep it **only in your environment and password manager**, never in a file in the repo and never pasted into chat.
5. Tell the Claude session "FA-10 is done" so it records it.

### A6. Your business track in January (unchanged)
From `ops/STATUS.md` and MASTER-PLAN §6.7.5:
- **FA-2:** trademark search, by Mon 4 Jan.
- **FA-6:** hospital emails, Tue 5 – Thu 7 Jan.
- **FA-3:** counsel, week of 11 Jan. Add the enquiry consent text and DM-17.
- **FA-17:** travel-agent emails, 12–21 Jan, **from a business address only**.
- **FA-19:** domain and business email.
- **FA-13:** verify India's emergency number (112).
- **FA-14:** review and test the code.

Hub visits are 27 Jan – 19 Feb. Incorporation is done by end Feb (FA-5).

---

## Part B: the first message for the new Claude session

Open Claude Code **in the repo's root folder** (`medjourney/`) and paste this:

```text
You are the main session for MedJourney, my self-funded medical travel startup.
Everything you need is in this repository; there is no earlier conversation to rely on.

Your role (MASTER-PLAN.md §1, "the main session"):
- Pass messages between me (the founder) and the CEO agent, mj-ceo.
- Check mj-ceo's work yourself by running commands (git log, tests, scripts/check.sh)
  before you report it to me.
- Record my decisions as new F-rows in ops/DECISIONS.md (next number after the
  highest F-row) and in ops/STATUS.md. Never change an existing F-row.
- Founder-only decisions: anything outward-facing, any spending or signing,
  changing an F-decision, real personal data, material scope/date/budget changes,
  accounts, production deploys, loosening the sandbox. Ask me; never assume.

Read first, in order: MASTER-PLAN.md (start with "Where we are now" and §13),
START-HERE-NEW-SETUP.md, ops/AGENT-HANDBOOK.md, ops/STATUS.md, ops/DECISIONS.md
(newest rows first), ops/reports/SPRINT-4-REPORT.md, ops/reports/SPRINT-4-HANDOVER.md,
ops/reports/SPRINT-PLANS-5-16-NOTE.md, Sprint-5/SPRINT-PLAN.md.

How the agent team runs: the role files are in .claude/agents/ (mj-ceo and 10
specialists). They are not registered agent types, so start each one as a
general-purpose agent whose first step is reading its role file and
ops/AGENT-HANDBOOK.md. mj-ceo plans and orchestrates; specialists build; another
engineering agent cross-reviews; mj-qa-engineer gates; mj-ceo merges after QA.

Where we are: Sprint 4 is closed (app/ history ends at ee2d808, then one
whole-folder commit). Sprint 5 is APPROVED (F-40): within MASTER-PLAN §6.7.3's
scope and budget it needs no second approval from me. The rules for this setup
are F-36 (packages named in the roadmap, within policy; agents push branches;
GitHub Actions runs app/scripts/check.sh; mj-ceo merges after QA; previews with
synthetic data only; every production deploy needs me).

Please do this now:
1. Run `cd app && sh scripts/check.sh` and confirm it passes; confirm the git
   history matches MASTER-PLAN §13.1.
2. Start mj-ceo on Sprint 5: re-check the draft Sprint-5/SPRINT-PLAN.md and its
   briefs against the Sprint 4 report, then begin with the first task (adapt the
   commit hooks to the whole-folder layout). Commits keep the trailer line
   "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" that the hook
   requires, unless I decide otherwise.
3. Tell me what you need from me (FA-10 status, sandbox hosts) and the first
   week's cost once mj-ceo has measured it.

Remind me that all of the code is AI-written and must be reviewed and tested
before it is used with real people.
```

---

## Part C: what's waiting for you in the repo

| What | Where |
|---|---|
| The whole plan, Phase 0 to launch, and every decision summarised | `MASTER-PLAN.md` |
| Every decision, in full | `ops/DECISIONS.md` (F-rows: yours; C-rows: the CEO's) |
| What's happening now, and your actions (FA-n) | `ops/STATUS.md` |
| Sprint 4 results and how to pick up | `ops/reports/SPRINT-4-REPORT.md`, `ops/reports/SPRINT-4-HANDOVER.md` |
| Draft plans for Sprints 5–16, full briefs for Sprint 5 | `Sprint-5/` … `Sprint-16/`, `ops/briefs/`, `ops/reports/SPRINT-PLANS-5-16-NOTE.md` (F-41) |
| The agent team | `.claude/agents/`, `ops/AGENT-HANDBOOK.md` |
| The code | `app/` (its `README.md` explains the layout and the gate) |
| Designs, for Figma | `design/exports/` (PNG per board), `design/canvas-source/`, `design/README.md` |

**Reminder:** all of the code is AI-written. Review and test it before it's used with real people (FA-14).
