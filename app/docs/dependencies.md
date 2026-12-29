# Dependencies

**For:** the agent that adds a package (WP-12 onwards) and the CEO who reviews it. Policy from `Sprint-1/engineering/05-build-plan.md` §2; the same text sits in `.npmrc` comments.

## Status

**No dependencies yet.** `package.json` has no dependency fields, and `scripts/repo-policy.test.ts` fails if one appears. Sprint 2 (WP-01 to WP-11) runs on Node built-ins only (F-20). The first packages arrive in WP-12 (T-051), in the founder's setup, where packages named in the roadmap are pre-approved within the policy below and recorded here before install (F-36(1)). *Current environment only (F-42):* no packages at all, and nothing reads or writes a `node_modules` folder (the organisation's managed policy blocks it; C-36, C-37).

## Install policy

1. `package-lock.json` is committed. Install with `npm ci`. Add packages only with `npm install --save-exact <pkg>`, **one dependency per commit**, with its entry below.
2. `.npmrc` sets `ignore-scripts=true`, `save-exact=true` and `engine-strict=true`. If a package truly needs an install script, list it with the reason and run it explicitly (`npm rebuild <pkg>`) after CEO review. Playwright browsers are a separate, explicit step (they download from Playwright's CDN, not npm).
3. Registry: `registry.npmjs.org` only. No git, URL or tarball dependencies. Run `npm audit signatures` after each install.
4. Never run `npx <pkg>` in a way that downloads. Use `npx --no-install`.
5. If a command, permission or network request is refused: stop and report it. Never look for another route. *Current environment only (F-42):* the sandbox lets network requests through only to listed hosts (F-26), so a host that isn't listed is refused; that is reported too, never worked around.

## Review checklist (one entry per dependency)

- [ ] **Licence:** no GPL or AGPL without founder approval; LGPL and MPL are noted (e.g. MPL-2.0 `axe-core`; LGPL-3.0 libvips in `sharp` if Next.js pulls it in).
- [ ] **Maintenance:** a release in the last 12 months, and backed by an organisation or several maintainers.
- [ ] **Size:** install size, and impact on the ≤ 170 KB JS budget for marketing pages.
- [ ] **Install scripts:** none, or listed with the reason (see policy 2).
- [ ] **Transitive packages:** how many.
- [ ] **Built-in alternative:** would a Node built-in do?

## Entry template

```
### <package>@<exact version>
- Added in: WP-<nn>, commit <sha>
- Why: <what it does for us; the built-in alternative and why it isn't enough>
- Licence: <SPDX> (checked at install from the registry metadata)
- Maintenance: <last release date; who maintains it>
- Size: <install size>; transitive packages: <n>; affects marketing JS budget: yes/no
- Install scripts: none / <which, why, how they are run>
- Reviewed by: <CEO>, <date>
```

## Proposed first set: awaiting the founder's go-ahead (Sprint 3, 24 Dec 2026)

> *Record, kept as it was proposed. The founder approved this set on 24 Dec 2026 (F-27). In the founder's setup, F-36(1) now covers every package named in the roadmap within the policy above, so later packages need no per-batch approval; a package outside the roadmap still needs the founder.*

**Nothing below is installed.** The founder sees this list (via the main session) before any install (F-25, F-26). Versions, licences and install-script flags were read from `registry.npmjs.org` on 24 Dec 2026 with `npm view`, and the whole tree was resolved with `npm install --package-lock-only --ignore-scripts` in a scratch folder outside the repository (registry metadata only; no package code downloaded or run).

| Package | Exact version | Licence | Used by | Why we need it | Install scripts |
|---|---|---|---|---|---|
| `typescript` | 6.0.3 | Apache-2.0 | WP-12 (dev) | `tsc --noEmit` strict over all of Phase A; nothing type-checks the code today. **Not 7.1.2 (latest):** `typescript-eslint` 8.77.0 supports TypeScript `>=4.8.4 <6.1.0` only, and 7.x ships per-platform native binaries | None |
| `@types/node` | 26.6.12 | MIT | WP-12 (dev) | Types for the Node 26 built-ins the code uses | None |
| `eslint` | 10.17.0 | MIT | WP-12 (dev) | Lint, including the `src/core` import boundary as a lint rule | None |
| `@eslint/js` | 10.0.1 | MIT | WP-12 (dev) | ESLint's recommended rule set (flat config) | None |
| `typescript-eslint` | 8.77.0 | MIT | WP-12 (dev) | TypeScript-aware lint rules | None |
| `prettier` | 3.10.3 | MIT | WP-12 (dev) | One formatting style, so agent diffs stay small | None |
| `ajv` | 8.20.0 | MIT | WP-12 (dev) | JSON Schema 2020-12 oracle in tests: must agree with the WP-02 checker on every example (ADR-013) | None |
| `ajv-formats` | 3.0.1 | MIT | WP-12 (dev) | `date`, `date-time` and other formats for ajv | None |
| `license-checker-rseidelsohn` | 5.0.1 | BSD-3-Clause | WP-12 (dev) | Licence report; the gate fails on GPL or AGPL | None |
| `pg` | 8.23.1 | MIT | WP-14 (runtime) | Postgres driver (ADR-002, ADR-012). Pure JavaScript; the optional native binding `pg-native` is **not** installed | None |
| `@types/pg` | 8.23.1 | MIT | WP-14 (dev) | Types for `pg` | None |
| `@electric-sql/pglite` | 0.6.4 | Apache-2.0 | WP-14 (runtime, tests and local) | Real Postgres in WebAssembly, so the 49-table schema runs up and down in tests with no Docker or server (ADR-012) | None |

**Whole tree (resolved, not installed):** 256 packages (15 of them runtime: `pg`, its 13 small helpers, `@electric-sql/pglite`). Licences: MIT 133, ISC 67, Apache-2.0 23, BlueOak-1.0.0 20, BSD-2-Clause 7, BSD-3-Clause 3, CC0-1.0 1, CC-BY-3.0 1, (MIT AND CC-BY-3.0) 1. **No GPL, AGPL or LGPL. No package in the tree declares an install script.** The CC-BY-3.0 items are data files (SPDX licence lists) used by the licence checker.

**Left out on purpose:** `secretlint` (the WP-01 secret scan already blocks key-shaped strings; revisit at CI time); `@anthropic-ai/sdk` (WP-13, not approved); everything for the website (Next.js, React, Tailwind, Storybook, axe, Playwright): a separate batch for WP-15, together with the browser-download host question.

**How installs run (WP-12, T-051):** `npm install --save-exact --ignore-scripts <pkg>@<version>`, one package per commit with its entry below; `package-lock.json` committed; `npm ci` afterwards; `npm audit` (no high or critical) and `npm audit signatures` after each install, and in CI (T-051 adds those steps to `.github/workflows/check.yml`). No home-folder path goes into `.npmrc`. *Current environment only (F-42):* no installs at all (C-37). If npm runs here at all, its cache is set per command (`npm_config_cache="$TMPDIR/npm-cache"`, with `TMPDIR` in the session scratchpad; C-36), because the default cache under the home folder is not writable in the sandbox (F-26); never `sudo` or `chown`.

## Entries

None yet.
