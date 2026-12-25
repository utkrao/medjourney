# 00 · Founder set-up checklist

**For:** the founder. **By:** mj-tech-lead (T-004, revised for F-11 and F-12 in Amendment A1), 23 Dec 2026. **Status:** specification. Nothing here has been created. **Agents create no accounts and change no settings.**

**What changed.** The agent team builds the product now (F-11). F-04 is lifted for a local repository in `app/` with no remote (F-12). So very little is needed today:
- §2: needed for the agent build now;
- §3: later, at deploy time or before real users;
- §4: only if you hire later.

**Prices** are monthly, before GST. Imported services usually attract 18% GST under reverse charge [CA]. Converted at ₹85 per US$ (financial model, Assumptions!B5). **[F]** = read on the vendor's page on 23 Dec 2026 (URL given). **[E]** = estimate.

---

## 1. Rules for every account you create

1. **The company owns it.** Use a role address on the company domain once it exists (after FA-2). Until then, use only a counsel-approved interim (Contractor Brief D6): you hold the account in trust, and it transfers on incorporation. You are the owner.
2. **MFA everywhere.** Passkey, security key or authenticator app; never SMS where anything else is offered.
3. **Recovery.** Recovery codes go in your password manager, plus one printed copy kept offline.
4. **Pay with a company card** with a monthly limit (needs FA-5). Turn on billing alerts for every usage-billed service.
5. **Keep an account register** as a secure note in the password manager: owner, admins, MFA type, plan, monthly cost, renewal date.
6. **Keys never go to agents in files.** Set API keys in your own environment, outside `app/`. The repository only ever holds `.env.example` with placeholder names (handbook §4).

---

## 2. Needed for the agent build now

| # | Item | Why | When (`05-build-plan.md`) | Owner / MFA | Needs FA-5? | Cost per month |
|---|---|---|---|---|---|---|
| A1 | **CEO decision to `git init` in `app/`** | Starts Phase A (deterministic core) | Now (WP-01) | mj-ceo decides; founder informed | No | ₹0 |
| A2 | **Sandbox: allow `registry.npmjs.org`** (`/sandbox`; only you can change it) | Type-checking, lint, the JSON Schema oracle, Next.js, the Anthropic SDK, the Postgres driver. It is blocked today: `npx tsc` returns 403 | Before WP-12. Best by the end of Phase A | Founder | No | ₹0 |
| A3 | **Sandbox: allow the Playwright browser download host** (exact host names [VERIFY] at the time) | Browser-based accessibility, end-to-end and Lighthouse checks | Before WP-15 / WP-18 | Founder | No | ₹0 |
| A4 | **Claude API organisation (Claude Console)**, with a `dev` workspace, **Console spend limit US$25** for the spike, the key set **in your environment outside the repo**, and **`api.anthropic.com` allowed** in `/sandbox` | Live planner runs: the spike (WP-13) and later live evals | Before WP-13 | Founder = primary owner + billing. Sign in with a company identity and 2-step (Google or Console SSO [F, https://support.claude.com/en/articles/13132885-set-up-single-sign-on-sso]); the Console's own 2FA [VERIFY] | Preferred: the company accepts the Commercial Terms; otherwise the interim | Usage only. Opus 5.5: US$4 input, US$20 output, US$0.20 cache read per million tokens [F, https://platform.claude.com/docs/en/about-claude/pricing, 23 Dec 2026]. Spike capped at **US$25** (`Sprint-1/planner/spike-runbook.md`). Later live evals within the model's ₹20,000 line (Assumptions row 31) [E]. No free tier; minimum top-up US$5 [F, same page]. Use prepaid credits with auto-reload off |
| A5 | **Password manager:** one seat for you (Bitwarden) | Holds the Claude key, recovery codes and the account register | Before A4 | Founder | No | Teams US$4 or Enterprise US$6 per user, billed annually [F, https://bitwarden.com/pricing/business/, 23 Dec 2026]; 1 seat ≈ ₹340–510. Minimum seat count [VERIFY] |
| A6 | **Hardware security keys** (2: main + backup) | Phishing-proof MFA on your owner accounts | Before A4 | Founder | No | One-off ≈ ₹8,000–12,000 [E] |

**Claude API terms to tick before the first live call (A4):**

| ✓ | Check | What we found (23 Dec 2026) |
|---|---|---|
| ☐ | No training on our data | Commercial Terms §B: "Anthropic may not train models on Customer Content from Services" [F, https://www.anthropic.com/legal/commercial-terms, effective 17 Jun 2025] |
| ☐ | Data-processing terms | The DPA is "incorporated into these Terms by reference" (§C) [F, same page]. Save dated copies for counsel (B6) |
| ☐ | Retention | The commercial policy deletes inputs and outputs "within 30 days". Exceptions: Usage Policy flags up to 2 years (safety scores 7); feedback 5 years; Files API until deleted [F, https://privacy.claude.com/en/articles/7996866, dated 1 Jul 2026]. The API docs say conversation content "is not retained by default" [F, https://platform.claude.com/docs/en/manage-claude/api-and-data-retention]. **Plan for up to 30 days; [VERIFY] which applies to us** |
| ☐ | Zero data retention | By arrangement with Anthropic sales [F, same docs page]. Not needed for synthetic data. Decide before real users (G1), with counsel B6. Only you contact vendors |
| ☐ | Residency | `inference_geo` `global` or `us` only (US costs 1.1×); workspace data stored in `us`; **no India region** [F, https://platform.claude.com/docs/en/manage-claude/data-residency]. ADR-006 minimisation stays the primary control |
| ☐ | Model status | Opus 5.5 (ADR-004) is now legacy and isn't a "Covered Model". Opus 5.6 is current, at the same price, and needs 30-day retention unless the organisation qualifies for ZDR [F, retention page; T-002 README Q1] |
| ☐ | Features not used for personal data | Files API, code execution, Managed Agents and the MCP connector keep data longer [F, retention page]. The planner design needs none of them |

---

## 3. Later: at deploy time or before real users

| # | Item | Why | Needed by | Needs FA-5? | Other dependency | Cost per month |
|---|---|---|---|---|---|---|
| B1 | **Domain + DNS** (company `.com`, plus `.in` to protect the name) | Website, email, verified sender | Before anything outward-facing | Preferred | **FA-2 clear** | ≈ ₹200 [E] |
| B2 | **Business email and identity:** Google Workspace Business Starter, 1 seat (you) | Company identity for every vendor account; Google sign-in | Before you create company accounts in the company's name | Preferred | B1 | ₹270 per user, annual commitment [F, https://workspace.google.com/intl/en_in/pricing.html, 23 Dec 2026]. Cheaper: Zoho Mail Lite ≈ ₹59 [E, VERIFY] |
| B3 | **Code-hosting remote** (GitHub organisation, Team), **only if you want one** | Off-machine backup, CI, review history | Any time, under the `03-lifting-F-04.md` §3 conditions | Preferred | B2; FA-2 for the org name | US$4 per user [F, https://github.com/pricing, 23 Dec 2026] = ₹340 for you alone. Secret Protection is US$19 per **active committer** [F, https://github.com/security/plans, 23 Dec 2026]; [VERIFY] how agent commits under your account count. Free option: the network-free secret hook (03 §2) plus gitleaks in CI |
| B4 | **India-region cloud:** AWS India, Mumbai (`ap-south-1`) | Staging and production; PRD-3 §15.1 | At deploy time (WP-27; preview builds) | **Yes.** India business accounts verify with the company PAN or certificate of incorporation, and the country can't be changed later [F, https://docs.aws.amazon.com/accounts/latest/reference/managing-accounts-india.html, 23 Dec 2026] | Company card | Budget ₹25,000 (model row 32) [E]. Root user on a hardware key; human access only through SSO with MFA |
| B5 | **Error monitoring:** Sentry | Errors and performance once something is deployed | With B4 | Preferred | **Region US or EU only, fixed at creation** [F, https://docs.sentry.io/organization/data-storage-location/, 23 Dec 2026]. EU unless counsel says otherwise (B6) | Developer plan free for 1 user; Team US$26 billed annually [F, https://sentry.io/pricing/, 23 Dec 2026] |
| B6 | Claude `prod` workspace + ZDR decision | Real users' (pseudonymised) planner calls | Before G1 | Yes | A4; counsel B6 | Usage |
| B7 | Transactional email provider (SES in B4, or Postmark) | Magic links, notifications, hospital messages (WP-20, WP-22, WP-26) | Before real email leaves the system | Via B4 | B1 sender domain (SPF, DKIM, DMARC) | < ₹1,000 [E] |
| B8 | Managed auth (if chosen over self-built) | Staff MFA, magic links | WP-20, if chosen | Preferred | [VERIFY] residency | ₹0–5,000 [E] |
| B9 | Maps API; daily FX feed | Distances, currency display | Before real plans | Preferred | [VERIFY] FX source | Usage, small [E] |
| B10 | Payment gateway with RBI PA-CB inward authorisation | Package fees (WP-24) | Before G2 | **Yes** + KYC (weeks [E]) | — | ≈ 2% of collections (model row 62) |
| B11 | Penetration-test firm; accessibility-audit firm | G3 | Book about 6 weeks ahead [E] | Yes (contracts) | — | ₹2.5 L + ₹0.75 L one-off (model rows 48–49; audit kept per F-07) |
| B12 | Feature flags, product analytics (self-hosted) | Kill switch in production; funnel | At deploy | No | B4 | ₹0–3,000 [E] |

---

## 4. Only if you hire later (F-07 describes the eventual team; F-11 pauses hiring)

| Item | Note |
|---|---|
| Extra seats: Google Workspace (₹270 each), GitHub (US$4 each), password manager (US$4–6 each) | One per person |
| GitHub Secret Protection for human committers | US$19 per active committer [F, above] |
| Figma Professional (Full US$16, Dev US$12, Collab US$3) [F, https://www.figma.com/pricing/, 23 Dec 2026] | Only for a human designer. The agent designer uses the claude.ai canvas |
| Contractor agreements with IP assignment (Contractor Brief D1), the founder deed (D5), and the contractor half of `01-security-baseline.md` | `03-lifting-F-04.md` §4 |
| A test phone (low-end Android) for manual device passes | ≈ ₹8,000–10,000 one-off [E] |

**Totals.**
- **Now:** ≈ ₹340–510 a month (one password-manager seat), the US$25 spike cap and about ₹10,000 of security keys.
- **At deploy:** ≈ ₹810 for domain + 1 Workspace seat + 1 GitHub seat, plus cloud, Sentry and usage lines.
- Both sit well inside the model's lean Tools line (₹11,250, Assumptions row 34 × 0.75).
