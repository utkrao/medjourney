# 01 · Security baseline

*T-004, 23 Dec 2026; Part A added in Amendment A1 (F-11, F-12).*
- **Part A (now):** every agent that writes code in `app/`. It matches handbook §4.
- **Part B (only if the founder hires later):** human contractors.

## Part A · Agent build (applies now)

Every engineering agent confirms these in its report. The CEO checks them at each review.

**Sandbox and settings**
- ☐ Work only inside the MedJourney folder; code only in `app/`. Throwaway scripts go in the scratchpad.
- ☐ **Never bypass the sandbox.** Never change settings or permissions, never enable `bypassPermissions`, never install MCP servers or plugins.
- ☐ If the sandbox blocks a registry or host, **stop and report it**. Don't look for another route to the same host.

**Git**
- ☐ Local git in `app/` only. **No remote, push, pull request or deploy** without the founder's approval: those are outward-facing.
- ☐ Small, meaningful commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The commit-msg hook enforces it.
- ☐ Never skip hooks (`--no-verify`) and never rewrite shared history. If a hook blocks you, fix the cause.

**Dependencies**
- ☐ Standard registries only (npm, PyPI). The lockfile is committed; install with `npm ci`; `ignore-scripts=true`.
- ☐ Review every new dependency for licence (no GPL or AGPL without approval), maintenance, size and install scripts. Record it in `app/docs/dependencies.md` (`05-build-plan.md` §2).

**Secrets**
- ☐ No secrets in code, files, commits, logs, test output, prompts or reports. Commit only `.env.example`, with placeholder names.
- ☐ Real keys are the founder's, set outside the repository. Never print, echo or copy an environment variable that may hold a key.
- ☐ Live LLM calls go only through the adapter, within the founder's spend limit (spike: US$25).

**Data**
- ☐ **Synthetic data only.** Use placeholder providers (`hosp_ccu_T01`), invented people and invented prices, all inside fixtures marked synthetic.
- ☐ No real hospital shown as verified, no real price, no real personal data. The planner model receives only the P0–P3 projections (PRD-3 §15.4; T-002 README §4).

**Quality and review**
- ☐ Tests ship with the code. `scripts/check.sh` is green before every commit.
- ☐ The founder reviews and tests before anything is used with real people.

**Incidents**
- ☐ If a secret or any real personal data appears anywhere, stop. Don't commit it, or if it is already committed, don't build on it. Report it to mj-ceo at once; mj-ceo tells the founder. If a key was exposed, the founder rotates it.

## Part B · Contractor checklist (only if the founder hires later)

**For:** every engineer and designer, and later anyone with access to MedJourney systems. Read it, tick each box, and accept it on Day 1 before you get access. Based on PRD-3 §19.2 and Contractor Brief Q5, Q8 and §6. If your contract says something stricter, the contract wins.

**Devices** (you use your own equipment, Contractor Brief §6)
- ☐ Full-disk encryption on (FileVault, BitLocker or LUKS). The OS has security updates within 14 days. Screen locks after ≤ 5 minutes. Firewall on.
- ☐ Work in a separate OS user or browser profile used only for MedJourney. No shared logins on the device.
- ☐ A lost or stolen device is an incident: report it (see the last section).

**Accounts and MFA**
- ☐ Company accounts only, on the company domain. Never use a personal account for MedJourney work.
- ☐ MFA on every account: a passkey, security key or authenticator app. **No SMS.**
- ☐ Every MedJourney credential lives in the company password manager. Unique passwords. Never share a login.

**Secrets**
- ☐ Never put a secret in code, the repository, chat, email, tickets, screenshots or AI prompts.
- ☐ Secrets live in the cloud secret manager or CI secrets. Locally, inject them at run time from the password manager. Never commit a `.env` file.
- ☐ Keys are per person and per environment, with spend limits where the service allows. You never see production secrets unless your role needs them.
- ☐ If a secret leaks: **rotate it first**, then report it, then clean the history.

**Least privilege**

| Role | Gets | Doesn't get |
|---|---|---|
| Founder | Owner/billing on every account; break-glass access | — |
| Full-stack engineer / tech lead | Repo admin; cloud admin through SSO (never root); Sentry admin; developer role in the Claude `dev` workspace | Account ownership; billing |
| AI engineer | Repo write (through PRs); developer role in the Claude `dev` workspace; read-only staging | Cloud admin; production |
| Designer | Figma editor | Code, cloud, data |

- ☐ No one gets production access before G1. After G1, only the tech lead, just in time and logged.
- ☐ The founder reviews access every month and removes what isn't used.

**Synthetic data only**
- ☐ Dev, tests, fixtures, demos, screenshots and AI prompts use **synthetic data only**: placeholder providers such as `hosp_ccu_T01`, and invented people.
- ☐ No real personal data of patients, caregivers or hospital staff, even "just to test". This holds until the founder records that consent, notices and India-region production are ready (gate G1).
- ☐ The planner model never gets names, contacts, passport data, documents or free-text symptoms (PRD-3 §15.4).

**No patient data on personal devices** (from the first real user)
- ☐ View patient documents only inside the platform (signed links ≤ 15 minutes). Never download, screenshot, print or forward them.
- ☐ No personal WhatsApp or personal email for anything medical (PRD-3 §19.2). Exports only with the founder's approval.

**AI tools and open source** (Contractor Brief Q8)
- ☐ Use only company-approved AI tools, on company accounts. Never paste secrets or personal data into any AI tool. AI-assisted output is a deliverable like any other: reviewed, tested, and owned by the company.
- ☐ No GPL or AGPL code without written approval. List every third-party component you add.

**Incidents**
- ☐ Report anything suspicious to the founder and the tech lead **at once, and within 1 hour of noticing**: a lost device, a leaked secret, a phishing click, unexpected access. MedJourney must report some incidents to CERT-In within 6 hours [COUNSEL: match the contract wording].

**Offboarding** (access removed the same day; handover within 5 working days, Contractor Brief §6)
- ☐ The founder suspends the person's Workspace account first, which ends their SSO sessions. Then removes them from GitHub, the cloud, the Claude Console, Sentry, Figma and the password manager.
- ☐ Rotate every secret the person could see. Transfer ownership of their files and docs.
- ☐ The person hands over code, designs, documents and credentials. They delete company data from their devices and confirm it in writing.
- ☐ Record the exit in the account register (`00-founder-setup-checklist.md` §1).

*Accepted by (name, role, date):* ____________________
