# Configuration

**For:** engineering agents and the founder. *WP-01, 23 Dec 2026; F-21 adopted 24 Dec 2026.*

**No values in this repository.** Real values are the founder's. They are set in the founder's environment, outside the repository, and are never written to a file here, printed or logged (handbook §4; `Sprint-1/engineering/01-security-baseline.md` Part A). `.gitignore` excludes `.env` and `.env.*`, and the pre-commit hook blocks them.

## `env.example`: the settings template (F-21)

The template is [`env.example`](../env.example), with **no leading dot** (founder decision F-21, kept by F-40(2)): `scripts/repo-policy.test.ts`, the secret scan's path rule and this page are built around that name (MASTER-PLAN §4.7), so the file the handbook calls `.env.example` is named `env.example` here. The name began because the agent sandbox denied reading `**/.env.*`; *current environment only (F-42):* that deny still holds there. It holds every name in the table below with a `<placeholder>`, never a value.

- Copy it outside the repository (or into a gitignored `.env`) and fill in real values there. `.gitignore` and the pre-commit hook keep `.env` and `.env.*` out of git; that path rule is unchanged.
- **Keep it in step with this page:** a work package that adds or renames a variable updates the table below and `env.example` in the same commit. `scripts/repo-policy.test.ts` fails if the two name lists differ or a line is not `NAME=<placeholder>`.
- The secret scan reads `env.example` like every other tracked file.

## Variables the app will need

Proposed names. The work package that first reads a variable confirms its name and updates this table.

| Name | Secret? | Read by | From | Notes |
|---|---|---|---|---|
| `ANTHROPIC_API_KEY` | **Yes** | LLM adapter | WP-13 (live spike, after FA-10) | Read from the environment only. Spike spend limit US$25 is set in the Console. Not needed for WP-10's record/replay transport |
| `LLM_TRANSPORT` | No | LLM interface | WP-10 | `replay` (default: recorded responses, no network) or `live` (WP-13 onwards) |
| `PLANNER_MODEL` | No | LLM adapter | WP-13 | Model ID. Default per ADR-004; the spike also tests an Opus 5.6 arm (F-18) |
| `PLANNER_KILL_SWITCH` | No | Planner API | WP-16 (FLAG-1) | **Confirmed by WP-16 part 1 (T-038):** `on` or `off` (unset = `off`; any other value refuses to start). Read once, at start-up, by the local server (`src/server/api/node-adapter.ts`) into the flag store; the API reads the flag store before every model call (API §2.10). On P1 that read comes after the screens, retrieval and the generator: a run a screen stops never reads it, and there is no separate read at the start of a run (review J-8). AC-D11 needs the switch to act within 1 minute without a deploy, so the live flag is stored where it can change at run time (database or flag store) |
| `DATABASE_URL` | **Yes** (may hold a password) | Server data layer | WP-14 | Postgres connection string. Never write one with a password in any file |
| `PGLITE_DATA_DIR` | No | Local and test database | WP-14 | Local folder; gitignored (`.pglite/`, `pgdata/`) |
| `APP_BASE_URL` | No | Server, links in messages | WP-16 / WP-20 | |
| `NODE_ENV` | No | Everything | WP-12+ | `development`, `test` or `production` |
| `LOG_LEVEL` | No | Server | WP-16 | Logs never contain secrets or personal data |

**Settings that are configuration, not secrets** (they may live in a config file or the database rather than the environment; the owning WP decides):
- `[REPLY_TIME]` copy value: "within 2 business days" (C-13, F-15).
- Hotline number: empty until a line is actually staffed; the hotline sentence renders only when it is set (C-13, C-20, F-15).
- Release stage and price variants (FLAG-1).
- **Planner API (WP-16 part 1, `src/server/api/config.ts`; API contract §2.7):** `emergency_number` (India's number after FA-13; **the server refuses to start while it is empty or not dialable** (digits, an optional leading +, single spaces or hyphens between groups, 2–15 digits), review H-3, C-34, J-3), `c8_text_version`, the `Origin` allow-list, the daily plan limit, the concurrency cap, the run-buffer and heartbeat times and the session days, and (T-053, API v1.2.4 §2.7) `run_budget_s`, the run budget `planner.run.budget_s` (60 s [E]: one deadline per run, from the start of a compose run or a turn's first model call; whole seconds from 1 to 600, or the server refuses to start), and (T-057, review U-1) `run_grace_s` (`planner.run.grace_s`, 2 s [E], 1–60: how long a run may stay open after its deadline or a P16 before the server ends it) and `kill_switch_read_timeout_s` (`planner.kill_switch.read_timeout_s`, 2 s [E], 1–30: a flag read with no answer by then counts as kill switch on). Defaults are the contract's [E] values. The local server takes `--emergency-number` on its command line (the zero-filled synthetic `0000-0000` in tests and the local demo). **Review K-2 (API v1.2 §2.7):** a number whose digits are all zeros is refused unless the **test-only** setting `allow_synthetic_emergency_number` is on; tests and the local demo set it, a deployed configuration never does. A configured `hotline` must be dialable too. **Review K-8:** a flag store that can't be read counts as kill switch on (the coordinator hand-off), with a `FLAG_STORE_ERROR` alert. **T-042c (API v1.2.1 §2.7):** `erasure_drop_retrieved_ids` (review J-10, **pending counsel FA-3, DM-17**: whether P13 drops the record IDs of a trace; default true, and only counsel's written answer may set false) and `consent_text_versions` (`c1` for the enquiry route's contact consent, `c2`, `c3`, `c7` for P12; each null until its text exists, so those routes answer 403 until then). **Review K-7:** the server keeps a deep-frozen copy of its configuration from start-up, so changing the object afterwards changes nothing; restart to change a setting.

**Secrets the planner API takes from its caller, not from the environment (WP-16 part 1):** the device-hash key (HMAC of the `mj_device` cookie, at least 32 bytes). In production it comes from the vault when hosting is set up (WP-27); local runs make a random one per process; tests use a synthetic key. No variable is defined for it yet.

**Later, named by the WP that adds them:** payment gateway keys (WP-24, after FA-5 and KYC), email provider (WP-20/22), error monitoring DSN (after the founder's account exists). All are secrets and follow the rules above.
