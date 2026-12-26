# Accessibility audit follow-up, December 26, 2026

Work started from a fresh fetch of `origin/main`, commit `4501bd9f41d4b32412694c129e2fcb3a3e0daf00` (PR #181). This is a focused follow-up, not a WCAG or PDF/UA conformance declaration. Native screen-reader speech and native browser zoom acceptance remain pending.

## Resume remediation

The old ReportLab output was untagged. `scripts/build-resume.cjs` now builds semantic, single-column HTML from the same career, experience, skills and site data and prints it with Playwright Chromium's `tagged` and `outline` options. The existing Python entry point delegates to Node. No remote fonts or assets are fetched. Normal site builds still copy the committed PDF; they do not regenerate it.

The replacement is one letter-size page with an English document language, a document title, one H1, four H2s, five H3s, two lists/four list items, six tagged link annotations, marked page content, and embedded fonts with Unicode mappings. Poppler text extraction agrees with the shared career facts. The rendered page was visually inspected for clipping, wrapping, legibility and layout. Links are underlined. PDF text/background contrast is 18.88:1, and section headings on white are 8.52:1.

Regeneration and validation:

```sh
npm ci
npx playwright install chromium
node scripts/build-resume.cjs
# Alternatively: python3 scripts/build-resume.py
# Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to use an installed Chromium.
python3 -m pip install --require-hashes -r scripts/requirements-resume.txt
python3 scripts/check-resume-accessibility.py
npm run build
node scripts/check-resume.cjs
```

The last command also requires Poppler's `pdftotext`. CI installs its dependencies explicitly and runs both PDF checks. Structural checks catch a future untagged replacement, missing headings/lists/links, missing language or Unicode fonts, and loss of the one-page layout. They do not establish correct speech in every reader or PDF/UA conformance.

## Site review and fixes

The new `browser-tests/reflow.spec.cjs` checks twelve actual content routes: home, about, projects, blog, infrastructure, contact, Proxmox, tags, 404, the Windows/AD lab, the Phase 05 GPO article and the Tire Discounters article.

Each route is checked at CSS viewports of 640 by 512 and 320 by 256 pixels, the layout equivalents of 200% and 400% page zoom on a 1280-pixel viewport. At each width, an additional stress check applies 200% root text size, 1.5 line height, .12em letter spacing, .16em word spacing and 2em paragraph spacing. These are scripted equivalents, not native browser zoom testing. The checks cover page overflow, a single main landmark and H1, document language, the skip link's focus destination, mobile navigation opening/closing and focus restoration, header text containment, menu viewport bounds, and axe WCAG A/AA checks at desktop width.

Visual inspection of narrow-screen About, Windows/AD lab, and the GPO article, plus enlarged text and the open navigation, found a fixed-height-header defect: the wordmark extended above/below the header. The header now grows with its text, and the navigation uses the remaining viewport height with its own scrolling. Drawer links use their own scroll spacing so the page-header scroll margin cannot obscure focused links in a short viewport. Header padding stays at 12 pixels as text grows. The regression asserts that the wordmark fits within the header, the open menu stays within the viewport, and each link plus its focus ring is visible as Tab moves through the menu. Existing navigation focus containment, reduced-motion and no-JavaScript fallbacks remain covered.

Accessibility-tree inspection confirmed the diagram's text description, heading order and alternative text, and the article's named table/code scroll regions. This is semantic inspection, not an NVDA test. Palette review found normal text ratios of at least 4.80:1 for tertiary text against the brightest regular surface; secondary text is 7.82:1, primary text 12.90:1, amber links 7.62:1, and dark primary-button text on amber 9.65:1. Decorative hairlines were not treated as text. No new text-contrast defect was identified.

Validation: 239 build/unit tests; the original 15 browser checks passed with the test analytics endpoint enabled. The expanded browser suite contains 27 checks. Use `npm run test:browser`; setting `GOATCOUNTER_ENDPOINT=https://levihuff-test.goatcounter.com/count` also enables the four mocked view-count tests. The local browser was system Chromium 154.0.0.0. Browser Vue modules are fulfilled from the installed pinned package in the tests; these checks do not validate CDN availability.

## Registry-verification investigation

The [December 24 security run](https://github.com/lh1207/levihuff.net/actions/runs/51626578076) and [December 25 run](https://github.com/lh1207/levihuff.net/actions/runs/51816254722) both passed the zero-vulnerability audit, then failed during `npm audit signatures`. Logs show the public `npm-run-all2@9.1.0` attestation endpoint returning HTTP 200, `text/plain`, four bytes, invalid JSON, and `cf-cache-status=HIT`. Cache age increased from about 2.67 to 2.75 million seconds. All four attempts exhausted. This is evidence of a malformed cached registry/CDN response, not evidence of a failed package signature. The logs do not establish why fresh-query recovery also failed on those runners.

On December 26, a fresh-query GET returned an attestation object. Direct verification with the same npm version as the failing runner, 11.21.3, passed with 178 registry signatures and 102 attestations. The persisted-malformed-cache integration regression also passed with npm 11.9.0 and 11.21.3, using real upstream signed material. The vulnerability audit reports zero known vulnerabilities. The branch security run [51924590389](https://github.com/lh1207/levihuff.net/actions/runs/51924590389) also passed on GitHub, including verification and malformed-cache recovery. This establishes current runner success, not permanent CDN recovery; the next scheduled main run remains the check for that route.

The final-head push security run [51924985361](https://github.com/lh1207/levihuff.net/actions/runs/51924985361) subsequently failed on December 26 after all four attempts received the same malformed attestation JSON. The canonical endpoint probe again reported HTTP 200, `text/plain`, four bytes, `cf-cache-status=HIT`, and cache age around 2.81 million seconds. The [PR-triggered security run on the same commit](https://github.com/lh1207/levihuff.net/actions/runs/51924986829) passed. The registry problem therefore remains intermittent and unresolved; successful checks must not be read as a permanent fix. The current logs do not identify why the recovery requests on the failing runner also failed. Further diagnosis needs evidence from a failing runner or an upstream registry/CDN correction. No attestation, signature or TLS check has been bypassed.

A separate defect was reproduced during this work: running Playwright while registry recovery was active deleted its temporary cache under `test-results`, causing npm ENOENT errors. Both verifier/recovery temporary directories now live under ignored `node_modules/.cache/registry-verification`, outside Playwright's cleaned output. This race does not explain the December 24-25 malformed-response failures. Signature, provenance, TLS and fail-closed behavior are preserved, without advisory exceptions or skipped verification.

## Pending acceptance: NVDA and Firefox on Windows

The owner selected NVDA with Firefox. This environment has neither NVDA nor VoiceOver, so the following steps have not been performed. Record the NVDA, Firefox, Windows and PDF-reader versions, page/element, expected and actual announcement, and pass/fail for each task.

Test the PR branch locally before accepting it (or use an authorized deployment of that revision):

```sh
git fetch origin
# Use a clean checkout; preserve any local work before switching branches.
git switch fix/audit-accessibility-registry
npm ci
npm run build
python -m http.server 4173 --bind 127.0.0.1 --directory _site
```

Open `http://localhost:4173` in Firefox and start NVDA. These steps serve only on the local computer; they do not publish the site.

1. On Home, About and Contact, use NVDA browse mode, H/Shift+H and D to traverse headings and landmarks. Confirm a sensible reading order, one main landmark, descriptive link names and no decorative icon noise. Tab from the top, activate the skip link, and confirm the next reading position is main content.
2. Narrow Firefox to the mobile navigation layout. Tab to Toggle navigation, press Enter, and confirm its expanded state and first navigation link are announced. Tab/Shift+Tab through the menu; confirm focus stays inside it. Escape must close it, announce the collapsed state, and return focus to the toggle. Test the final link when the menu needs scrolling.
3. On Projects, activate Software using the keyboard. Confirm the pressed state, filtered results and live count announcement. Return to All. On Blog, open Filter posts, choose network-plus, confirm the count announcement and focus returning to the disclosure. Check that status changes are neither silent nor excessively repeated.
4. On `/infrastructure/imaging-lab/`, read the diagram alternative and the adjacent Windows lab network/PXE text description. On `/blog/verifying-my-phase-05-gpo-suite/`, use NVDA table navigation (Ctrl+Alt+arrow keys) to verify header associations. Tab to the named table/code regions and confirm horizontal scrolling works without trapping focus.
5. In Firefox, set native page zoom to 200% and 400% on a 1280-pixel-wide window. Review About, Contact, both filters, the lab diagram and the table article. Check for clipped/overlapping text, hidden controls, focus obscured by the header, and two-dimensional page scrolling. Tables/code may scroll within their own named regions. Repeat at 200% with Firefox's Zoom Text Only setting enabled. Restore the settings after testing.
6. Download the new resume from About. In a tagged-PDF-capable reader with NVDA (for example Adobe Acrobat Reader), read it from start to finish and navigate headings, lists and links. Confirm the title, one H1/four section H2s, correct experience/project order, intelligible list items, all six links, no duplicates/skipped text, and readable reflow/magnification. Also inspect it in Firefox's PDF viewer; record reader-specific differences instead of assuming identical support.

Finish only after these observations are recorded and any failures are corrected. Automated checks and PDF tags alone do not establish full accessibility conformance.
