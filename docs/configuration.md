# Configuration

**For:** engineering agents and the founder. *WP-01, 23 Dec 2026; F-21 adopted 24 Dec 2026.*

**No values in this repository.** Real values are the founder's. They are set in the founder's environment, outside the repository, and are never written to a file here, printed or logged (handbook §4; `Sprint-1/engineering/01-security-baseline.md` Part A). `.gitignore` excludes `.env` and `.env.*`, and the pre-commit hook blocks them.

## `env.example`: the settings template (F-21)

The template is [`env.example`](../env.example), with **no leading dot**: the agent sandbox denies reading `**/.env.*`, so the file the handbook calls `.env.example` is named `env.example` here (founder decision F-21; the sandbox is not loosened). It holds every name in the table below with a `<placeholder>`, never a value.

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
| `PLANNER_KILL_SWITCH` | No | Planner API | WP-16 (FLAG-1) | Fail-safe default only. AC-D11 needs the switch to act within 1 minute without a deploy, so the live flag is stored where it can change at run time (database or flag store); this variable sets its value at start-up |
| `DATABASE_URL` | **Yes** (may hold a password) | Server data layer | WP-14 | Postgres connection string. Never write one with a password in any file |
| `PGLITE_DATA_DIR` | No | Local and test database | WP-14 | Local folder; gitignored (`.pglite/`, `pgdata/`) |
| `APP_BASE_URL` | No | Server, links in messages | WP-16 / WP-20 | |
| `NODE_ENV` | No | Everything | WP-12+ | `development`, `test` or `production` |
| `LOG_LEVEL` | No | Server | WP-16 | Logs never contain secrets or personal data |

**Settings that are configuration, not secrets** (they may live in a config file or the database rather than the environment; the owning WP decides):
- `[REPLY_TIME]` copy value: "within 2 business days" (C-13, F-15).
- Hotline number: empty until a line is actually staffed; the hotline sentence renders only when it is set (C-13, C-20, F-15).
- Release stage and price variants (FLAG-1).

**Later, named by the WP that adds them:** payment gateway keys (WP-24, after FA-5 and KYC), email provider (WP-20/22), error monitoring DSN (after the founder's account exists). All are secrets and follow the rules above.
