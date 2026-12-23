# Configuration

**For:** engineering agents and the founder. *WP-01, 23 Dec 2026.*

**No values in this repository.** Real values are the founder's. They are set in the founder's environment, outside the repository, and are never written to a file here, printed or logged (handbook §4; `Sprint-1/engineering/01-security-baseline.md` Part A). `.gitignore` excludes `.env` and `.env.*`, and the pre-commit hook blocks them.

## `.env.example`: pending a founder decision

Handbook §4 and `03-lifting-F-04.md` §2 expect a committed `.env.example` with names only. **It does not exist yet.** The agent sandbox denies reading `**/.env.*`, so git can't add the file from inside the sandbox (Sprint-2 plan §6, §10). This page is the record of names until the founder decides. Nothing has been created under another name to get round the rule.

Note for that decision: the secret scan in `scripts/check.sh` reads the contents of every tracked file. If `.env.example` is committed while the sandbox still denies reading it, the scan reports "cannot read" and the gate fails for agents. So whichever way the file is added, agents also need read access to that one path, or the founder accepts that agents can't vouch for it.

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
