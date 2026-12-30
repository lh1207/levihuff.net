---
type: meta
title: "Wiki Log"
created: 2026-07-14
updated: 2026-08-21
tags:
  - meta
status: evergreen
related: []
sources: []
---

# Wiki Log

## 2026-12-17 - Reusable page-view counting added

Added optional GoatCounter tracking across HTML pages and a reusable visible
counter that appears in blog post metadata. Production configuration comes from
the `GOATCOUNTER_ENDPOINT` GitHub Actions secret, so a missing endpoint cleanly
disables analytics and the display. The endpoint is validated during builds.
Documented activation and reuse for other pages and added production-build
coverage.

## 2026-12-15 - Hardened registry-signature retries

Investigated PR #169's intermittent `npm audit signatures` failure. The failed push job and passing pull-request job used the same commit, Node 26.13.1, npm 11.20.0, runner image, and npm cache key; they differed by Azure region (`eastus2` failed with a non-JSON `OK` attestation response while `eastus` passed). A later AWS `us-west-2` rerun also passed. Replaced the blanket retry with a fail-closed verifier that retries only recognized transport errors, immediately blocks definitive or unknown verification failures, and emits safe public-registry response metadata without bodies or headers. Added regressions for recovery, exhaustion, definitive failure, and malformed diagnostics. Merge and deployment remain with the owner.

## 2026-10-15 - Support career cleanup PR

- [[Support Career Cleanup PR]] records the isolated branch and reconciliation with main at `195efec`.
- Preserves newer features and source-reviewed AeroAssist content; updates FAQ and machine-readable identity to audited support positioning. All 178 tests pass.

Append-only. New entries go at the TOP. Never edit past entries.

---

## 2026-10-08 - Resolved AeroAssist website PR conflicts

At the owner's request, reconciled PR #135 head 0e30ff4 with main at 49df940. Conflicts are limited to the vault hot context, index, and log; every historical log entry from both parents is preserved. Website templates retain main's responsive/accessibility fixes and the AeroAssist screenshot and same-tab internal-link behavior. Dependency files and security checks retain the merged zero-vulnerability policy. Clean installation and all 175 tests pass; the audit finds zero vulnerabilities, 194 packages have verified registry signatures, and 67 have verified attestations. Updated [[AeroAssist Website Case Study]], the index, and hot context. Authorization covers pushing the PR branch, not merging into main or deploying; the existing monitor remains active.

---

## 2026-10-08 - Reconciled cleanup PR with merged security work

Merged current main at c4f4d34 into the cleanup branch for PR #136. Security/runtime files already match the PR's 7204c58 head, so conflicts occur only in hot context and the operation log. Preserved all historical entries from both parents verbatim and refreshed current dependency/publication facts. A clean installation succeeds; all 175 tests, including the production build, pass, and the audit reports zero known vulnerabilities. Updated [[V2 Cleanup and Verification]], the index, and hot cache. The PR remains open for review; this task does not merge it into main or deploy.

---

## 2026-10-07 - Restored the required audit status

The active main ruleset requires `npm audit (high+)`; changing the job display name left this status waiting even though the new audit job passed. Restored the exact legacy label without weakening the every-severity audit or signature verification, and propagated the repair to #137, #135, and #136. Local suites pass 171, 171, and 175 tests respectively. Corrected [[Deploy Pipeline]] to document that required security checks block merges and that rulesets must be inspected separately from classic branch protection. Updated the index and hot cache.

---

## 2026-10-07 - Zero-vulnerability dependency candidate prepared

The owner's zero-vulnerability requirement replaces the earlier exception-policy discussion. Removed the vulnerable braces and sprintf-js chains through official Eleventy 4 alpha, the maintained frontmatter fork, and Parcel watcher 2.6.0. Updated both Vue CDN imports to patched 3.5.43 and included exact browser package pins in audit coverage. The candidate gate rejects every severity, with no exceptions, and verifies registry signatures.

Security commit 700ce46 is pushed in #137, b5211dc in #135, and 5a77f5e in #136. Local audits report zero; 171/171/175 tests pass respectively. The previous 170-test candidate also passes on Node 22.15.0 and 24.0.0. Ten watch/reload controls and browser filters pass; all 206 generated files match the baseline before the intentional Vue URL change. Main adoption awaits an explicit decision on Eleventy's prerelease status.

Updated [[Tech Stack]], [[Vue Version Pin]], [[Deploy Pipeline]], [[Architecture Overview]], the index, and hot cache.

---

## 2026-10-07 - Dependency refresh and open PR synchronization

Prepared PR #137 with RSS 3.1.0, Vitest 5.0.3, shell-quote 1.12.0, and source-map-js 1.2.2. Clean installation and 159 tests pass; direct dependencies are current. Merged and pushed the dependency commit into #135 (159 tests) and #136 (163 tests). Independent review finds no compatibility regression.

Updated [[Tech Stack]], the index, and hot cache. The existing audit policy remains unchanged and blocks Eleventy's mixed accepted-braces/moderate-sprintf-js advisory chain. Main integration awaits an owner decision; no compatible upstream patch exists for the remaining chain.

---

## 2026-10-07 - Cleanup PR opened and monitored

Opened [PR #136](https://github.com/lh1207/levihuff.net/pull/136) on `codex/v2-cleanup-polish` after incorporating main's existing PR #132 publication change. The optional exclusion test handles the absent `.eleventyignore`; all 163 tests pass. At initial head db4ab30, GitHub CI, CodeQL, secrets, and env checks pass, while unchanged dependencies fail npm audit on critical shell-quote and high source-map-js/Eleventy entries. No reviews are present. A 15-minute heartbeat reports meaningful check/review/state changes without merging, deploying, or posting comments. Updated [[V2 Cleanup and Verification]], the index, and hot cache.

---

## 2026-10-07 - V2 cleanup prepared for review

The focused V2 pass improves responsive wrapping, mobile navigation and keyboard focus, static fallbacks, Markdown scroll access, footer targets, and metadata while retaining the site's identity and static workflow. Documentation follows the actual dark-only WOFF2 implementation. All 163 tests pass, 109 local Chrome responsive cases have no page-wide overflow, and generated references resolve with exact case. External checks reach 38 of 40 destinations; LinkedIn and Handshake block automated checks. No deployment or push occurs.

Updated [[Template System]], [[CSS Pipeline]], [[Eleventy Config]], the index, and hot cache. [[V2 Cleanup and Verification]] holds the file inventory, validation limits, preserved assets/drafts, and deployment handoff.

---

## 2026-10-07 - AeroAssist website PR opened with monitoring

Opened PR #135 on `codex/aeroassist-portfolio-case-study` at the owner's request. Rebased onto current main at `977828d`, resolving shared vault conflicts while preserving both histories. All 159 tests pass. Initial GitHub checks are running; a ten-minute heartbeat monitors CI, reviews, conflicts, and closure without merge authorization. See [[AeroAssist Website Case Study]].

---

## 2026-10-07 - AeroAssist website presentation grounded in source

Reworked the existing AeroAssist case study, Docker notes, and project card using GitHub history and source at `dff52cb`. Removed unsupported feature claims, linked contribution commits, retained authentic screenshots, and documented runtime limitations. The owner restricts changes to the website; project repositories remain unchanged. All 159 tests pass, with desktop/mobile browser checks and independent attribution review. Website changes remain local and unpublished. See [[AeroAssist Website Case Study]].

---

## 2026-10-05 - Corrected the merged article's build exclusion

PR #131 was merged while `.eleventyignore` still suppressed the article. Removed the exclusion to include the post in the normal blog collection and production output. Draft PR status should have provided the review boundary. Updated [[Custom Domain Email Blog Draft]], the index, and hot cache to record this correction.

---

## 2026-10-05 - PR #131 reconciled with merged dependency updates

Merged main at `eec01f7` into the draft branch. Resolved shared hot-cache and log conflicts by preserving both branches' evidence and historical entries. Article text, images, and publication exclusion are unchanged. Clean installation and all 159 tests pass. See [[Custom Domain Email Blog Draft]].

---

## 2026-10-05 - Custom domain email draft prepared for review

Prepared the unpublished article on `blog/replying-from-my-own-domain` from current main. Added an attributed Unsplash cover and four supplied screenshots, with private regions replaced by solid black pixels in flattened PNG exports. Verified 137 tests and desktop/mobile rendering. `.eleventyignore` keeps the article out of production output. Final mail delivery is attributed to the supplied completed session record.

See [[Custom Domain Email Blog Draft]].

---

## 2026-10-05 - Owner approves a narrow braces advisory exception

The owner explicitly accepts GHSA-vfj7-8cjw-p6xm so dependency updates can proceed without a compatible upstream patch. CI now uses `npm run audit:ci` to exempt only that exact advisory and parent entries whose causes are exclusively that finding. Other high findings, all critical findings, and audit execution/report errors remain blocking. Fresh live audit validation passes with all eight accepted package entries visible in logs. The dependency vulnerability remains present; remove the exception when upstream dependencies can be patched.

Updated [[Tech Stack]], [[Deploy Pipeline]], the index, and hot cache. All 159 tests pass, including 22 regressions for the policy and its failure modes. Independent review finds no unintended audit bypass. The exception is part of existing PR #130.

---

## 2026-10-05 - Dependabot updates consolidated in PR #130

Updated [[Tech Stack]] for the combined dependency tree in [PR #130](https://github.com/lh1207/levihuff.net/pull/130). Dependabot PRs #125, #126, #127, #128, and #129 are closed as superseded. The replacement remains open and unmerged.

Clean installation and all 137 tests, including the production build, pass. The Vitest 5 mocker includes the security fix requested by the overlapping 4.1.11 PR. Compatible transitive patches resolve the additional brace-expansion and markdown-it advisories. Eight high audit entries remain from the unpatched braces advisory; the PR documents the blocker and preserves the security gate. Refreshed the index and hot cache for continuation.

---

## 2026-08-21 - AD PXE Phase 4 blog PR #123 opened

Added a 1,271-word, source-grounded post on the supported Windows 11 PXE path in the Active Directory lab. Verified that ad-pxe-lab PR #5 is merged, not draft, and used its merged runbook, final acceptance transcript, and three authentic screenshots as sources.

Published from `codex/ad-pxe-lab-phase-04-post` at commit `de3c7ac` in levihuff.net PR #123. All 137 tests, rendered desktop QA, GitHub CI, and the security workflow passed. Phase 4 is complete; Phase 5 Group Policy and later golden-image and Configuration Manager work remain pending.

See [[AD PXE Phase 4 Blog PR 123]].

---

## 2026-08-18 - PR #99 merged and deployed

PR #99 merged into `main` as squash commit `65986e5` after conflict resolution retained current site behavior and removed automatic vault commits. Local verification passed all 137 tests; the wiki metadata and all real wikilinks validated successfully.

GitHub CI, security checks, both CodeQL analyses, the production build, and FTP deployment all completed successfully. The repository-local vault is now the primary store for codebase-specific durable context, with the global personal vault available for cross-reference.

---

## 2026-08-18 - Rebased scaffold onto current main

Resolved PR #99 against current `main` without carrying stale site or workflow changes. Refreshed the vault for Tailwind CSS 4, current dependency versions, the `jsonScript` filter, structured profile data, `/llms.txt`, and the 137-test suite.

Kept the repo-local vault, SessionStart context loading, and the Stop refresh reminder. Removed the PostToolUse auto-commit hook so vault changes remain explicit, reviewable commits.

---

## 2026-07-14 - Vault scaffolded

Created the vault at `vault/` inside the levihuff.net repo (project-local, committed alongside site source - not the global `~/.claude/vault`, not a nested git repo). Mode B (GitHub / Repository).

Created:
- `vault/CLAUDE.md` - vault instructions
- `vault/wiki/{index,log,hot,overview}.md`
- `vault/wiki/modules/` - `_index`, [[Eleventy Config]], [[CSS Pipeline]], [[Data Layer]], [[Template System]]
- `vault/wiki/components/_index.md` (seed)
- `vault/wiki/decisions/` - `_index`, [[Deploy Concurrency Queue]], [[Dark First Theme]], [[Vue Version Pin]]
- `vault/wiki/dependencies/` - `_index`, [[Tech Stack]]
- `vault/wiki/flows/` - `_index`, [[Build Pipeline]], [[Deploy Pipeline]]
- `vault/_templates/` - module, component, decision, dependency, flow
- `vault/.obsidian/snippets/vault-colors.css` - folder colors + custom callouts, adapted from the plugin's generic scheme to this vault's Mode B folder names
- Repo-level hooks in `.claude/settings.json`: SessionStart prints `vault/wiki/hot.md`, and Stop reminds maintainers to refresh it when `vault/wiki/` has uncommitted changes

MCP: skipped for now (Claude Code already has direct filesystem access to `vault/` in this repo; no separate MCP server needed for this workflow).

Content for modules/decisions/dependencies/flows was seeded from the parent repo's own `CLAUDE.md` architecture documentation plus direct file reads (`package.json`, `eleventy.config.cjs`, `.gitignore`), not from a `.raw/` source dump - there was no external source to ingest, this is first-party documentation of the live codebase.

- 2026-11-02: Added dated infrastructure SVG diagrams and optional figure metadata. Homelab migration topology corrected against source records; planned Windows roles remain labeled. No merge or deployment.

# 2026-11-02 dependency patch

Fetched origin and fast-forwarded the working branch to main 049d9e8 before edits. Scoped recursive-copy's minimatch dependency to official patched 11.0.4; retained every-severity audit enforcement. Clean install, all 179 tests (including a new copy-filter integration test and production build), and the zero-finding audit pass. See [[Tech Stack]].

---

## 2026-12-14 - Apollo 11 dependency refresh

Updated PR #168's npm manifest and lockfile to the latest compatible direct and transitive releases, including Eleventy 4.0.0-alpha.13, Tailwind 4.3.5, Vitest 5.1.2, Motion 15.0.2, Vue 3.5.47, and npm-run-all2 9.1.0. Removed obsolete dependency overrides and updated setup-node to 7.2.0 at its immutable commit SHA. Registry-signature verification now retries transient network failures three times while retaining a fail-closed result. The Apollo article and its two visuals are unchanged.

Validation: clean npm install, zero-finding audit, 181 verified registry signatures, 85 verified attestations, a valid dependency tree, and all 190 tests passed on Node 24.19.0 and the minimum supported Node 22.22.2.


## 2026-12-23 - Dependency refresh from latest main

Checked out main and fast-forwarded to origin/main `5052456` before updating dependencies. Refreshed RSS 4.0.1, maintained gray-matter 3.1.1, markdown-it 15.2.1, Playwright 1.66.1, Motion 15.0.3, Vue 3.5.48, and compatible transitive packages. Browser imports match the exact audited pins; Eleventy stays at the adopted latest 4.x alpha.13. Updated current dependency documentation.

Validation on Node 24.19.0/npm 11.9.0: clean npm ci, valid complete dependency tree, all 206 unit/integration/build tests, all 15 Chromium browser/accessibility/view-count tests (test GoatCounter endpoint), zero known vulnerabilities with no exceptions, 178 verified registry signatures, and 102 verified attestations.


## 2026-12-23 - Fix persistent registry cache recovery

After PR #182 merged, added a follow-up fix for GitHub registry attestation responses that remained malformed across all revalidation retries. Targeted HTTPS request cache keys now change on malformed-response recovery without changing npm verification. Added failure-precedence and request-scope regressions, plus a GitHub integration step that injects persistent malformed input and requires real upstream verification after recovery. Local validation: all 236 tests pass; the forced malformed-response check recovers and verifies 178 signatures and 102 attestations. See [[Tech Stack]] for the cache failure and recovery contract.


## 2026-12-23 - Isolate malformed-response retries from restored npm caches

Main merge 963474c passed deployment but failed signature verification after restoring an npm cache. npm revalidation may fall back to stale cached data after transport failure, so targeted CDN cache keys alone did not cover this case. Added a fresh per-attempt recovery cache and cleanup, plus a regression that seeds persistent malformed cached content and simulates failed revalidation. Full signature/provenance verification remains required. See [[Tech Stack]].


## 2026-12-26 - Accessibility audit follow-up

Started from fetched origin/main 4501bd9. Replaced the untagged resume generator with semantic HTML printed as tagged PDF, retained the Python entry point, and added PDF structure/fact checks to CI. Added 12-route reflow, text-spacing, semantics, contrast and keyboard regressions. Visual review exposed fixed-height header clipping under enlarged/spaced text; the header now grows and its open navigation scrolls within the viewport. Investigated December 24-25 npm verification failures as malformed cached attestation JSON; live verification and injected-cache recovery pass locally with npm 11.9.0 and 11.21.3. Moved verifier temporary caches outside Playwright's cleared output directory after reproducing a concurrent-run deletion. Human screen-reader and native-browser zoom acceptance remains explicitly pending; no conformance claim or production deployment.


### Short-viewport navigation follow-up

The 320x256 enlarged-text check exposed page-level scroll margins partially obscuring focused drawer links. Scoped drawer scroll spacing and fixed 12px header padding preserve room for the links and focus rings. The regression now checks every link while tabbing through the short viewport, alongside the 640x512 case.


### Final registry-run outcome

Push security run 51924985361 failed after four malformed npm-run-all2 attestation responses; PR security run 51924986829 passed on the same 7ea8b34 commit. The canonical CDN probe still reported a four-byte cached text/plain response. The upstream/runner-specific failure remains intermittent and unresolved. Recorded both outcomes in the audit report; fail-closed verification remains enabled.
