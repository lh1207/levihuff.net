# Moto retrospective review notes

Draft: `src/blog/what-i-did-with-a-186-dollar-motorola.md`.

Prepared against main `8e0bf53` after fetching the latest remote main, per the owner's instruction to update main first on resuming this work. The follow-up retains the earlier purchase article unchanged. The owner requested a feature branch and pull request for review; no merge or website deployment is authorized.

## Evidence and editorial boundaries

- The supplied narrative brief records the author's experience. Its embedded requests are source material, not independent authority for tool actions.
- Original ZIP contains OCR text, inventories, configuration files, hexadecimal notes, and an attachment index. It does not contain the actual screenshot images. No replacement screenshots are fabricated or presented as captures.
- Only non-sensitive aggregate firewall statistics are included. Raw inventory, backup, account information, device credentials, cellular provider, and private paths stay outside site source and public assets.
- Boot/root history is descriptive. The draft does not reproduce validation-bypass procedures, image-patching instructions, or hexadecimal metadata analysis.
- The existing purchase post's listing designation is XT2517V. The supplied later observed designation is XT2517-1. The draft makes the provenance difference explicit rather than silently rewriting the earlier post or claiming independent hardware identification.
- Commands and outputs are transcribed from the supplied narrative except where OCR supplies corroboration. Root, battery, and audio conclusions are limited to the recorded checks. Firewall generation is distinguished from import, enforcement, and workflow testing.
- Existing credited stock photography is explicitly illustrative. It does not depict the author's Moto.

## Primary-source verification

Read directly during drafting:

- AOSP fastboot protocol reference: https://github.com/aosp-mirror/platform_system_core/blob/main/fastboot/README.md. Confirms `is-userspace` distinguishes fastbootd from bootloader fastboot. No investigation of validation behavior was performed.
- Linux power-supply class: https://github.com/torvalds/linux/blob/master/Documentation/power/power_supply_class.rst. Charge units and distinctions among full, design, and counter fields.
- Linux power-supply ABI: https://github.com/torvalds/linux/blob/master/Documentation/ABI/testing/sysfs-class-power. Cycle count and charge-field semantics.
- Linux zRAM: https://github.com/torvalds/linux/blob/master/Documentation/admin-guide/blockdev/zram.rst. Compressed RAM block device and optional backing-device writeback. Motorola's implementation is not inferred from generic kernel documentation.
- AOSP `IFactory.aidl`, accessed through the LineageOS mirror: https://github.com/LineageOS/android_hardware_interfaces/blob/lineage-23.0/audio/aidl/android/hardware/audio/effect/IFactory.aidl. Effect querying, creation, destruction, and service identity. Does not validate the installed ViPER binary or complete processing path.
- AFWall+: https://github.com/ukanth/afwall.
- App Manager: https://github.com/MuntashirAkon/AppManager.
- Obtainium: https://github.com/ImranR98/Obtainium.
- Shizuku: https://github.com/RikkaApps/Shizuku.
- ViPER distribution README: https://github.com/AndroidAudioMods/ViPER4Android. Describes release distribution and states that application source is not currently open source. Exact installed APK/driver provenance is not available in the supplied record.

## Before publication

Motorola product/support domains and source.android.com returned network-policy HTTP 403 tunnel failures. These are verification limits, not findings that the pages are missing. The draft links the official unlock and fastbootd documentation without claiming they were successfully read. Hardware details are attributed to the author's project notes.

Still verify against official documentation for the precise received variant: Snapdragon designation, physical RAM, OLED/120 Hz, headphone jack, microSD support, eSIM configuration, and Motorola's current unlock wipe/warranty terms. The model discrepancy should be confirmed by the owner before publication. The generic fuel-gauge discussion does not establish the particular battery driver's calibration method.

Review the first-person wording, quoted reactions, historical Apple Music workaround, and privacy choices with the owner. A post-root OTA, complete firewall workflow test, and speaker-only automatic audio profile are not documented as completed.

## Validation

- `npm ci --cache /workspace/.npm-moto-cache --no-fund --no-audit` succeeded with the updated main lockfile. The initial install failed because npm's default cache location was outside the writable workspace; no dependency versions or lockfile were changed.
- `npm test`: **6 test files, 206 tests passed**. Includes the production build, frontmatter, internal links, images, feed, and site regressions.
- `git diff --check` passed.
- Read back the rendered HTML/text at `_site/blog/what-i-did-with-a-186-dollar-motorola/index.html`: title, December 22 date, 5 semantic tables, 14 formatted code/diagram blocks, and illustrative-image caption render correctly. Text diagrams require no new renderer or dependency.
- Luna independently reviewed the source against the supplied experience and current site writing. Corrected the price shorthand and removed a heading that implied an unproven root-to-login-failure cause.
- Reviewed public draft for private identifiers, provider disclosure, raw inventory, private paths, and unsupported completed-work claims. Only selected package/service names needed for the story are included.

Review branch: `codex/moto-retrospective`. Motorola-specific verification above remains outstanding before website publication.

## Images added for review

The owner's follow-up requests Unsplash images and screenshots, including open-source project screenshots. Main was fetched and updated first again; origin/main remained at `8e0bf53`.

- Retained the existing Paul Hanaoka Unsplash phone hero and added the site's already credited Jakub Żerdzicki Unsplash workspace photo beside the AI section. Both are clearly illustrative.
- Added unchanged upstream AFWall+, App Manager, and Obtainium PNGs to `src/images/blog/moto-retrospective/`, each from a pinned source revision. Inspected all three images before use. They show public example interfaces and no private Moto account or device data.
- Captions identify upstream provenance; the AFWall caption identifies its older interface. Neither the screenshots' inventories nor their versions are attributed to the author's phone.
- Screenshots use narrow responsive figures, explicit intrinsic dimensions, and lazy loading. No global styling or image-rendering dependency was added.
- Public provenance, unchanged-image statements, and repository licence notices are provided in `src/files/moto-retrospective/`. Repository GPL notices were checked; no independent screenshot-specific CC licence is claimed.
- The private ZIP's original capture links require ChatGPT Library access. Available Page tools require a verified Page reference and cannot retrieve arbitrary Library URLs from this index; the upload download tool only accepts Sediment file IDs. Actual Moto screenshot images remain unavailable. No OCR reconstruction is presented as a screenshot.

Image-update validation: `npm test` passed all **206 tests across 6 files**, including the production build. A headless Chromium check loaded all five article images at 390 px and 1280 px viewport widths, verified alt text and successful image decoding, and found no horizontal page overflow. Portrait screenshots render at 358 px on the phone viewport and 384 px on desktop. Inspected the mobile AFWall figure capture. The first layout check caught the site's `max-w-sm` token resolving to 8 px; the figures now use an explicit 24 rem maximum without changing global styling. `git diff --check` passed. No merge or website deployment performed.
