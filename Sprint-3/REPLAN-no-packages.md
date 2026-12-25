# Sprint 3 re-plan: the rest of the sprint with no npm packages (DRAFT for the founder)

Prepared by mj-ceo, Thu 24 Dec 2026. **Nothing here starts until the founder answers through main.**

## 1. Where we are

- **Done and accepted:**
  - T-032 (contracts v1.4, eval set v1.3, API contract v1.1, all Phase A Minors);
  - T-033 (design pass);
  - T-034 (agent drafts and visit sheet);
  - QA gates T-035 and T-036.
- **Blocked:** WP-12 (toolchain) and WP-14 (database runtime).
  - The founder approved the packages (F-27). But the organisation's managed policy denies reading any `node_modules` folder, so an installed package can't be loaded.
  - Main has confirmed this is an organisation-level rule. We will not loosen it or route around it.
- **Moved:** WP-15 goes to Sprint 4 (F-29).
- **Spend so far:** about US$85–125 [E] of US$150–220.

## 2. What works without packages (tested in Phase A)

Everything Phase A runs on:
- Node 26 built-ins: `node:test`, type stripping, `node:crypto`, `Intl`;
- the Web-standard `Request`, `Response` and `ReadableStream` globals;
- `node:http`.

On top of that we have our own JSON Schema checker (WP-02, a closed list of 29 keywords) and the replay transport.

**What does not work:**
- type-checking (no TypeScript compiler), ESLint, Prettier and the ajv oracle;
- any Postgres (no driver, no PGlite);
- React or Next.js, so no website build (ADR-001).

## 3. Options for the rest of Sprint 3

| Option | What | Approved? | Cost [E] | Result |
|---|---|---|---|---|
| **A (recommended)** | **WP-16 part 1 on Node built-ins.** P1–P4, P15 and P16 as framework-neutral handlers (`Request` → `Response`, SSE over `ReadableStream`), plus a thin `node:http` adapter for local runs. Storage sits behind a `PlanStore` interface, with an **in-memory implementation**; the Postgres implementation comes when WP-14 is possible. Every event and response is checked against `PlanEvent.v1` and `PlanView.v1` with our WP-02 checker. Kill switch; AI traces; H-1, H-3, H-4, H-6; seed fixes H-7 and D-3. Then the mj-ai-engineer cross-review and a QA gate | **Yes:** WP-16 part 1 is in F-25. One deviation: in-memory storage instead of the database (WP-14 is blocked) | US$30–45 | The planner API works end to end offline on the replay transport. **Not** type-checked and **not** persistent, like Phase A |
| **B (needs your approval: scope addition)** | **Contracts v1.5 + eval set v1.4** (list in C-34: PC-8, PC-10 remove and add items, Q13, Q17, Y-3, QA nits, simpler `hdl_lowest_cost`, the "In India: call" string, the always-shown list), plus a QA re-check. It uses budget that WP-12/14 can't use now | No: v1.5 was planned for Sprint 4 | US$20–30 | Unblocks WP-16 part 2 and the planner UI (WP-17) for Sprint 4 |
| **C** | Stop Sprint 3 here and close with the report | — | US$0 | Nothing more built until the package question is settled |

**My recommendation: A now. Add B if you want Sprint 4 to start on the planner UI as soon as packages are possible.**
- A alone lands at about US$115–170 [E] in total.
- A + B lands at about US$135–200 [E], inside US$220.
- I'll message main before any run that would pass US$220.

## 4. The bigger question: how package-based work happens at all

The website (Next.js/React), type-checking, the real database, the Claude API adapter and the quality suite all need npm packages. Under the current managed policy, none of them can run on this machine. This is the founder's decision; I list the options without recommending one:

1. **Ask the policy owner** for a scoped exception, for example reading `node_modules` inside one project folder. This is outward-facing, so it is the founder's call.
2. **Build the package-based parts in another environment** that the founder controls (an account, machine or service). It needs founder setup, and F-12 rules on accounts and remotes apply.
3. **Stay dependency-free longer:**
   - the server side can go further on built-ins (WP-16 part 2, a file-backed store);
   - type-checking, real Postgres and a React website stay impossible;
   - a plain server-rendered website would be an ADR-001 change.

**Related founder action:** the managed policy shows that this work runs on employer-managed tooling. **FA-1** ("check employer position: outside activity, IP, **use of employer tools**") applies directly. I recommend settling FA-1 before more build spend, whichever option is chosen.

## 5. Rules for any run under this plan

- No package installs or package use anywhere. No renamed, vendored or copied package code. No probes of the policy.
- Every brief carries the standing rule (write only inside MedJourney and the session scratchpad; never list or read other folders).
- `TMPDIR` is set inside the session scratchpad (C-36).
- Tests call the handlers directly and don't bind network ports. If a listener is ever needed and the sandbox refuses it, report it; don't work around it.
- The codebase rules are unchanged: F-12, F-21, F-22, local git, the hooks flag, the trailer, synthetic data, no model or API calls.
