# Dependencies

**For:** the agent that adds a package (WP-12 onwards) and the CEO who reviews it. Policy from `Sprint-1/engineering/05-build-plan.md` §2; the same text sits in `.npmrc` comments.

## Status

**No dependencies yet.** `package.json` has no dependency fields, and `scripts/repo-policy.test.ts` fails if one appears. Sprint 2 (WP-01 to WP-11) runs on Node built-ins only (F-20). The first packages arrive in WP-12, after the founder allows `registry.npmjs.org` (FA-9).

## Install policy

1. `package-lock.json` is committed. Install with `npm ci`. Add packages only with `npm install --save-exact <pkg>`, **one dependency per commit**, with its entry below.
2. `.npmrc` sets `ignore-scripts=true`, `save-exact=true` and `engine-strict=true`. If a package truly needs an install script, list it with the reason and run it explicitly (`npm rebuild <pkg>`) after CEO review. Playwright browsers are a separate, explicit step (they download from Playwright's CDN, not npm).
3. Registry: `registry.npmjs.org` only. No git, URL or tarball dependencies. Run `npm audit signatures` after each install.
4. Never run `npx <pkg>` in a way that downloads. Use `npx --no-install`.
5. If the sandbox blocks a registry or host: stop and report it. Never look for another route.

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

## Entries

None yet.
