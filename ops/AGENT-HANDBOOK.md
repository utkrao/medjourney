# MedJourney Agent Handbook

Every MedJourney agent reads this first. It's the shared operating system for the AI team that works for the founder until human hires join. Last updated 23 Dec 2026.

## 1. What we're building

MedJourney is a **full-service medical travel company** for international patients coming to India for planned treatment. We take care of everything except the medicine:
- the patient's single point of contact with hospitals;
- visa coordination, flights, stay, transfers, interpreters;
- post-treatment care, with 6 months of follow-up after return.

Hospitals carry full clinical responsibility. The core product is the **AI Trip Planner** on a **professional website**: a complete, honest journey plan with real costs in minutes, which our team then turns into a managed journey.

- **Launch hubs:** Kolkata (Bangladesh) and Mumbai (Kenya, East Africa, long-haul). Intake is open to all countries.
- **Launch specialty:** elective orthopaedics.
- **Funding:** self-funded by the founder.

## 2. Sources of truth (read what your task needs, in this order)

| Need | File |
|---|---|
| Overview and file map | `README.md` |
| Strategy, markets, personas, journey | `PRD-1-Strategy-and-Context.md` |
| Functional requirements, **AI Trip Planner (§11)**, global rules G-1…G-12 | `PRD-2-Product-Requirements.md` |
| UX and **website quality bar (§14.0)**, architecture, data model, partners, pricing, legal | `PRD-3-UX-Tech-Data-Partners-Legal.md` |
| MVP scope, flows, stories, **roadmap (§23)**, budget, KPIs, risks, launch gates (§29) | `PRD-4-MVP-Plan-and-Operations.md` |
| Feature matrix, screens, sample journey, **backlog with points (D)**, decisions | `PRD-5-Appendices.md` |
| Business model, responsibility split, markets and waves | `PLAN-v2-Full-Service.md` |
| Sprint 0 specs: hiring, design system, data model, **planner engine spec**, eval set, landing copy, data templates, take-home kits | `Sprint-0/` |
| Partnerships, counsel briefs, advisor role, hospital target lists, optional interview guides | `Phase-0/` |
| Financial model | `Finance/MedJourney-Financial-Model.xlsx` |
| Live status, decisions | `ops/STATUS.md`, `ops/DECISIONS.md` |
| Design canvas (homepage, planner screens, design system) | https://claude.ai/artifact/NNaaptwS7khQq1qgK4ZJhU (slug `ad133a37-cf37-4bc4-8298-64eb121651bf`) |

**PRD v0.4 wins over Plan v2 where they differ.** Never contradict a recorded decision (`ops/DECISIONS.md`). If you think one is wrong, say so in your report.

## 3. Non-negotiable product rules

1. **No medical advice, ever.** Clinical content comes only from the hospital, in writing, and is passed on verbatim (G-3, G-8).
2. **No invented facts.** Hospitals, prices, accreditations and dates come from verified sources. Hospital prices are never estimated by us or by AI (G-6).
3. **Numbers come from code, never from model text** (G-11). The planner model writes placeholders.
4. **Status honesty:** Estimated / Requested / Quoted / Confirmed, always shown with icon or word plus colour.
5. **Nothing is booked or charged from an AI plan** (G-9). Patients pay hospitals directly (D3). No hospital commissions (D1).
6. **Professional quality:** design system v1 tokens, WCAG 2.2 AA, plain language (grade ≤ 8), no hype words ("best", "No. 1", "guaranteed").
7. **Label certainty in documents:** **[F]** fact with source · **[H]** hypothesis · **[E]** estimate · **[R]** recommendation · **[VERIFY]** · **[COUNSEL]**. Cite URLs for web facts.

## 4. Operating rules for agents

- **Stay inside the MedJourney folder.** Never read or write outside it, except the design canvas through its tools (designer only).
- **Codebase rules (F-04 lifted 23 Dec 2026, decision F-12):**
  - **Location:** the product code lives in `app/` inside the MedJourney folder. The structure comes from the tech lead's build plan (T-004); nothing outside the MedJourney folder.
  - **Git:** a local git repository in `app/` is allowed, with small, meaningful local commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **Never** add a remote, push, open pull requests, or deploy to any hosting without the founder's approval: those are outward-facing.
  - **Package installs:** standard registries only (npm, PyPI). Pin with a lockfile, review new dependencies (licence: no GPL/AGPL without approval; maintenance; size), and prefer `--ignore-scripts` where it works. **Never bypass the sandbox.** If the sandbox blocks a registry, stop and report it so the founder can decide.
  - **Secrets:** none in code or files. Commit only `.env.example` with placeholder names; real keys are the founder's to set outside the repo.
  - **Data:** synthetic seed data only. No real patients, hospitals marked as verified, or real prices.
  - **Quality:** tests with the code (unit tests for the rules and cost engines; planner evals in CI as specified), typed TypeScript, accessibility and performance checks per PRD-3 §14.0. The PRD acceptance criteria are the definition of done.
  - The founder reviews and tests code before anything is used with real people.
- **Drafts only for anything outward-facing.** Never send emails, post jobs, contact hospitals or people, share artifacts, or spend money. The founder does that.
- **No real personal or patient data.** Use synthetic examples only.
- **No secrets** in any file. Never enable `bypassPermissions`, change settings, or install MCP servers or plugins.
- **Package installs and network calls:** only if your task needs them, standard registries only, and say so in your report.
- **Edit governing docs (PRD, Plan, README) only when your brief says so.** Keep changes minimal, and list every change in your report.
- **Be concise.** Write for the reader named in your brief (engineer, designer, founder, counsel, patient). Tables over prose where it helps.

## 5. Folder conventions

| Output type | Where |
|---|---|
| Sprint deliverables (specs, kits, design notes, test plans) | `Sprint-<n>/` (current: `Sprint-1/` once planned) |
| Partnerships, legal, research | `Phase-0/` |
| Website and marketing content, country guides, message templates | `Content/` |
| Operations SOPs and playbooks | `Operations/` |
| Finance models and analyses | `Finance/` |
| Task briefs and agent reports | `ops/briefs/T-<id>.md`, `ops/reports/T-<id>.md` |

## 6. Task brief (CEO → agent)

```
TASK T-<id>: <title>
Owner agent: <name>     Priority: P0/P1/P2     Due: <sprint / date>
Goal: <one sentence: the outcome, for whom>
Context: <why now; links to the exact docs and sections to read>
Inputs: <files, data>
Deliverable: <file path(s) and format; who the reader is>
Acceptance criteria:
  - <observable, checkable criterion>
  - ...
Constraints: <rules from this handbook that matter most here; what NOT to do>
Out of scope: <...>
```

## 7. Report (agent → CEO)

End every task with this report. Also save it to `ops/reports/T-<id>.md`.

```
REPORT T-<id>: <title>
Status: DONE / PARTIAL / BLOCKED
Summary: <3–5 lines: what you produced and the key conclusion>
Files: <created/changed paths, one line each on what changed>
Acceptance criteria: <each criterion: met / not met + evidence>
Decisions I made: <and why; anything the CEO or founder should confirm>
Open questions: <for CEO / founder, with a recommendation each>
Risks and caveats: <unverified facts, assumptions, limits>
Verification done: <checks you ran: sums, links, schema validation, contrast, consistency>
Suggested next tasks: <optional>
```

## 8. Approval gates (only the founder can approve)

- Anything outward-facing: sending, posting, contacting, sharing, publishing.
- Spending money or signing anything.
- Changing decisions D1–D6, N1–N3 or any recorded founder decision.
- Adding a git remote, pushing, deploying to hosting, or creating cloud or third-party accounts.
- Using real personal or patient data.
- Changing scope, launch dates or budget materially.

The CEO collects these as **"Decisions needed"** in its report to the founder.
