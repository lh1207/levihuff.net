---
type: flow
title: "Deploy Pipeline"
status: active
tags:
  - flow
created: 2026-07-14
updated: 2026-12-14
related:
  - "[[Build Pipeline]]"
  - "[[Deploy Concurrency Queue]]"
sources: []
---

# Deploy Pipeline

## Trigger

Push to `main`. Handled by `.github/workflows/deploy.yml`.

## Steps

1. Checkout, install dependencies.
2. Run `npm test` (Vitest suite) - deploy does not proceed if tests fail.
3. Run `npm run build` - see [[Build Pipeline]].
4. Retain the built `_site/` for 30 days under a commit- and attempt-specific artifact name.
5. FTP-deploy `_site/` to the Porkbun-hosted live server.
6. Verify the six main routes on `levihuff.net` and the five deployed assets. Each route must publish its canonical URL and the built commit's CSS query hash.

The smoke check allows up to six attempts with increasing waits for production to serve the new release after FTP upload. All probes continue to use the usual public URLs and require the expected release marker. See [issue #170](https://github.com/lh1207/levihuff.net/issues/170).

A separate `ci.yml` workflow runs the test suite on all PRs and non-`main` pushes. On pushes, pull requests, and manual dispatch, `security.yml` runs Gitleaks over full history, blocks tracked `.env` files, audits every dependency advisory severity, and verifies registry signatures and available provenance. The 09:23 UTC daily schedule runs the dependency job only. Audit execution and report errors fail closed. Signature verification retries only recognized transport failures; definitive and unknown failures block immediately. A transient public npm endpoint failure records only safe response metadata (status, content type, byte count, and JSON validity), never response bodies or headers. See [[Tech Stack]].

`site-health.yml` runs daily at 13:47 UTC. It probes DNS, TLS, uptime, and links found in rendered pages. GitHub Actions failures surface newly confirmed problems and cached state suppresses duplicate alerts. The cache can expire or be evicted.

The active `main ruleset` (ID 16862154) requires `test`, `gitleaks (secrets, full history)`, `no real .env tracked`, and `npm audit (high+)`. The audit job preserves that exact legacy display name while checking every severity. Renaming it leaves the required status waiting even when the renamed job succeeds. Repository rulesets are separate from classic branch protection; inspect both before changing required check names.

## Failure modes

- Concurrent pushes to `main` do not run in parallel: see [[Deploy Concurrency Queue]]. They queue and deploy in order instead of racing over FTP.
- A failing test blocks the deploy at step 2 - the live site is never updated with untested code.
- A failing smoke check reports each failing URL and expected result. It retries up to five times and fails the workflow after the upload has already completed. The host-provided unknown-route 404 and the `/favicon.ico` 404 are tracked separately.
- The active main ruleset blocks merges when a required security check fails or its expected status is missing. The candidate audit blocks every known vulnerability, including development dependencies.

## Related flows

- [[Build Pipeline]] - the build this pipeline wraps
