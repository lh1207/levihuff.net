---
title: "From forgotten tablet to wireless Android Auto"
description: "How I turned a 2 GB Lenovo Tab M8 into a dedicated wireless Android Auto receiver through GSI deployment, ADB optimization, and real-world validation."
date: 2026-12-17
tags: [android, android-auto, lineageos, adb, project-treble, hardware, troubleshooting, endpoint-management]
layout: post.njk
thumbnail: /images/blog/lenovo-android-auto-architecture.svg
---

<figure>
  <img src="/images/blog/lenovo-android-auto-architecture.svg" alt="A smartphone sends an Android Auto session wirelessly to Open Headunit on a Lenovo tablet, which renders video and returns touchscreen input" width="1200" height="700">
  <figcaption>The phone does most of the application work. The tablet is a specialized projection, display, and input endpoint.</figcaption>
</figure>

I had a Lenovo tablet sitting unused in a drawer. It was still reasonably responsive when it stayed offline, but connecting it to the internet brought back the background work and delays that made it frustrating as a general-purpose device.

On December 15 and 16, 2026, I gave it a narrower job. I replaced the stock environment with a LineageOS-based Android 11 Generic System Image, reduced unnecessary background services with Android Debug Bridge (ADB), installed Open Headunit, and tested it as a wireless Android Auto receiver in a Chrysler Town & Country.

The proof of concept worked. A Samsung Galaxy A52 established a wireless Android Auto session, and the tablet rendered Google Maps, the application launcher, media controls, and the split-screen dashboard. The result is not a certified automotive product or a finished dashboard installation. It is a working example of what can happen when I match an older endpoint to a workload it can still perform.

## I started with the device, not a download

The tablet is a Lenovo Tab M8, model `TB-8505FS`. That model number matters. Search results also surface the older `TB-8504` family, but images and recovery instructions for one device family are not automatically safe for another.

My initial ADB and fastboot reconnaissance established the following baseline:

| Area | Observed value |
|---|---|
| SoC and memory | MediaTek MT6761, 2 GB RAM |
| CPU interfaces | `arm64-v8a`, `armeabi-v7a`, `armeabi` |
| Stock software | Android 10, firmware `TB-8505FS_S300963_230331_BMP` |
| Stock security patch | February 5, 2023 |
| Kernel | `4.9.190+` |
| Project Treble | Supported |
| Partition design | Physical A-only, system-as-root, no dynamic partitions |
| Vendor interface | VNDK 29 |
| Verified Boot | Green before modification |
| Bootloader | Locked before modification |

I also recorded the block-device mapping instead of assuming a generic layout. `system` was on `/dev/block/mmcblk0p37`, `vendor` on `mmcblk0p36`, `vbmeta` on `mmcblk0p13`, `boot` on `mmcblk0p28`, `recovery` on `mmcblk0p2`, and `userdata` on `mmcblk0p38`. The running stock system appeared through device mapper because the device used system-as-root.

That investigation prevented a common mistake: choosing a system image from only the Android version and CPU architecture. A GSI also has to fit the device's vendor interface, system layout, available partition space, and verified-boot behavior. Google's [GSI documentation](https://source.android.com/docs/core/tests/vts/gsi) describes a GSI as a pure Android system image that relies on the standardized vendor interface introduced by Project Treble. It does not make every Treble device identical.

There is also an overloaded use of “A/B” in community GSI names. The tablet has one set of physical partitions and does not provide seamless A/B operating-system updates. The compatible GSI family can still use the `b` or “A/B” label because community image naming uses that label for the system-as-root image layout. The [Treble experimentation FAQ](https://github.com/phhusson/treble_experimentations/wiki/Frequently-Asked-Questions-(FAQ)) explicitly warns that a working “A/B” GSI does not prove that the device supports seamless updates.

## An unofficial GSI was the practical operating-system path

I considered keeping and debloating Lenovo's Android 10 firmware. That would have preserved the manufacturer's original software integration, but it would also have kept an aging general-purpose environment and a February 2023 vendor patch level. Device-specific custom ROM support was limited, so Project Treble provided the more practical experiment.

The image I confirmed booting was Andy Yan's unofficial LineageOS 18.1 GSI:

```text
lineage-18.1-20240121-UNOFFICIAL-arm64_bvS.img.xz
SHA-256: ee126763ee3a03518d829c9ae08204a535342c062936b3124bd0e93e623ff941
```

The original [SourceForge release directory](https://sourceforge.net/projects/andyyan-gsi/files/lineage-18.x/) reports the same filename, 584.1 MB compressed size, January 21, 2024 upload date, and SHA-256 value. This is an unofficial, generic build. It is not an officially supported LineageOS release for the Tab M8.

The filename also records build choices. In the community convention, `arm64` is the architecture, `b` is the system-as-root or “A/B” image family, `v` is vanilla without bundled Google applications, and `S` denotes a superuser variant. That label did not settle every question about my final installation. The later working environment contained Google services, while the captured final filename and the method that added those services are not available in the recovered history. I therefore cannot claim that this exact vanilla file was the final installed image.

I unlocked the bootloader with `fastboot flashing unlock` and verified that fastboot changed from `unlocked: no` to `unlocked: yes`. During recovery work I also relocked it, then ultimately unlocked it again. Unlocking can erase user data, and relocking around modified or incompatible partitions can leave a device unable to boot. I am intentionally not publishing a universal flash recipe from an incomplete terminal transcript.

The value of this phase was the recovery process, not a tidy command list. I had to distinguish the image that could boot from the configuration that would be useful, and I had to preserve a path back when an experiment failed.

## Newer framework code did not make the whole tablet current

The working LineageOS-based environment reported:

| Layer | Observed state |
|---|---|
| Android version | 11 |
| Android framework security patch | January 5, 2024 |
| Vendor security patch | February 5, 2023 |
| Build date | January 21, 2024 |
| SELinux | Enforcing |
| Bootloader | Unlocked |

Those values describe different security boundaries. The January 2024 framework patch does not update Lenovo's proprietary vendor components or the 4.9 kernel. Community GSI maintenance can update framework code without replacing every vendor binary. Application updates are another layer again. Unlocking the bootloader also changes the verified-boot trust model even when SELinux remains enforcing.

Android's [Verified Boot documentation](https://source.android.com/docs/security/features/verifiedboot) explains the chain of trust that checks executable code and data before use. My modified configuration no longer had the stock, locked, green-verified state. That is an acceptable tradeoff for this restricted personal experiment, but it would be misleading to call Android 11 “secure” merely because 11 is newer than 10.

One remaining example is WebView. The installed provider was `com.google.android.webview` version `83.0.4103.106`, and the project record does not show a successful update. I would not use this tablet for banking, sensitive browsing, or general daily computing. Workload restriction reduces exposure; it does not repair outdated components.

## Specializing the workload made 2 GB usable

The design works because the tablet is not trying to become a modern phone. Android Auto applications, navigation logic, and the projected environment run on the host smartphone. The tablet receives the session, decodes and renders video, accepts touch input, and maintains the connection.

<figure>
  <img src="/images/blog/community-tech-support-android.webp" alt="Hands using an Android smartphone" width="1600" height="1067" loading="lazy">
  <figcaption>Illustrative host-phone photo by <a href="https://unsplash.com/@plhnk?utm_source=levihuff.net&amp;utm_medium=referral">Paul Hanaoka</a> on <a href="https://unsplash.com/photos/wa7_-jf11Vs?utm_source=levihuff.net&amp;utm_medium=referral">Unsplash</a>, used under the <a href="https://unsplash.com/license">Unsplash License</a>. This is not the Samsung phone from the vehicle test.</figcaption>
</figure>

That is similar to a thin-client design in the broad architectural sense, although Android Auto is not an enterprise remote desktop protocol. The useful idea is workload placement: keep application processing on the newer phone and give the older endpoint a bounded display-and-input role.

The receiver is [Open Headunit](https://github.com/andreknieriem/open-headunit), package `com.andrerinas.headunitrevived`. The project identifies itself as a revival of Michael Reid's original Headunit work, publishes source under the GNU AGPL 3.0 license, and links its [Google Play distribution](https://play.google.com/store/apps/details?id=com.andrerinas.headunitrevived). It is not Headunit Reloaded, or HUR, which was a separate option I considered.

I verified the installation with:

```powershell
adb shell pm path com.andrerinas.headunitrevived
```

I then exempted the receiver from Android's device-idle restrictions and confirmed it appeared in the user whitelist:

```powershell
adb shell dumpsys deviceidle whitelist +com.andrerinas.headunitrevived
adb shell dumpsys deviceidle whitelist
```

That does not guarantee an uninterrupted session, but it removes one avoidable source of background suspension for the tablet's primary application.

## I reduced background work without deleting the operating system

The installed environment contained Google services, applications, LineageOS utilities, backup components, and a launcher that the dedicated receiver did not need. I used ADB from PowerShell to inventory packages and favor reversible per-user disabling. Android's [ADB package-manager documentation](https://developer.android.com/tools/adb#pm) records the supported `pm` command family:

```powershell
adb shell pm list packages -e
adb shell pm list packages -d --user 0
adb shell pm disable-user --user 0 PACKAGE
adb shell pm enable --user 0 PACKAGE
```

The rollback command mattered. A package name alone does not reveal every dependency, and an aggressive removal list can break networking, rendering, input, or SystemUI. I investigated packages such as Google Play Services, Google Services Framework, Play Store, backup and synchronization services, the local Android Auto package, LineageOS utilities, and heavy standalone-tablet applications. The recovered notes do not contain a verified final disabled-package inventory, so I am not presenting that investigation list as the final state.

Disabling `com.google.android.projection.gearhead` on the tablet would not remove Android Auto from the phone. The phone is the projection host. Open Headunit is the receiving application on the tablet. Keeping those roles separate made it easier to decide which local components were necessary.

I also disabled Android backup, reduced animations and background activity, removed the lock-screen requirement for this dedicated endpoint, and investigated a lightweight fallback launcher. KISS Launcher was installed, but the record does not prove that it became the final default HOME activity. An attempted PowerShell script also collided with PowerShell's built-in `$HOME` variable, a small reminder that automation has its own platform constraints.

Not every setting accepted automation. A content-provider command intended to configure synchronization failed with a `NullPointerException`. An attempt to set an empty notification sound returned `Bad arguments`. I recorded those failures instead of treating a command with no desired result as a completed optimization.

## Memory numbers needed context

An intermediate capture reported:

```text
MemTotal:        1893372 kB
MemAvailable:     923944 kB
SwapTotal:       1041348 kB
SwapFree:         927516 kB
```

That is about 1.81 GiB of usable physical memory, 902 MiB available, 1,017 MiB of configured swap, and 111 MiB of swap occupied at that moment. It is not a before-and-after benchmark, so I cannot turn it into a percentage improvement.

On Linux and Android, “available” memory is more useful than a simplistic “free” number because caches can be reclaimed when applications need them. Swap can keep less-active pages out of scarce physical RAM, but it is not equivalent to adding fast physical memory. Android also manages cached and background processes according to memory pressure, as described in the platform's [memory-management overview](https://developer.android.com/topic/performance/memory-management). The defensible result is narrower: a device with about 1.81 GiB of usable RAM ran the projection workload during the test.

## An unlocked bootloader did not give me root

Several personalization ideas reached a privilege boundary. The build reported `ro.build.type=user` and `ro.debuggable=1`, but `su` was absent. `adb root` still left the shell at `uid=2000(shell)` with SELinux context `u:r:shell:s0`.

These states are independent:

- Bootloader unlocking permits flashing at the bootloader layer.
- Android userspace root is a privileged account and executable environment inside the running system.
- The ADB shell is normally a restricted service identity.
- A debuggable property does not guarantee that `adbd` will restart as root.
- SELinux policy still controls what a process may do, even after traditional Unix permission checks.
- A mounted system partition can remain read-only regardless of bootloader state.

That distinction explained two failed changes. The ROM exposed a running serial-console service, but `setprop ctl.stop console` was rejected and `init.svc.console` remained `running`. Android's property service and init controls were not available to the shell identity.

I also wanted to replace `/system/media/bootanimation.zip`. The system partition was read-only, `/oem/media` was not available as a writable override, and I had no working root path. Rather than keep modifying boot-critical partitions for a cosmetic result, I moved the requirement up the stack.

## I provisioned identity where normal permissions allowed it

I assigned the tablet the asset identity `LH-HU-001`, named it “Levi Huff – Head Unit,” added an ownership document under `/sdcard/Documents/Ownership`, and deployed a branded wallpaper identifying it as a personal automotive interface.

That did not turn the tablet into an enterprise-managed endpoint. There was no Active Directory enrollment, Intune policy, or mobile-device-management server. The useful connection to endpoint administration is the discipline: identify the asset, document its purpose, reduce its allowed workload, and leave recovery information with it.

The same approach solved the display problem. Android initially stayed in portrait orientation. A system-wide repair would have required more time and possibly more privilege. Open Headunit could enforce landscape for the only workload that mattered, so I let the application own orientation. The general tablet interface remained imperfect, while the dedicated receiver worked as intended.

## I validated the result in a real vehicle

On December 16, I tested the tablet in a Chrysler Town & Country with my father's Samsung Galaxy A52. I did not have a Micro-USB-to-USB-C data cable, so the proof of concept used wireless projection.

Open Headunit established the session and visibly rendered:

- Google Maps and navigation search
- suggested destinations and speed information
- the Android Auto application launcher
- phone and messaging entries
- media controls
- the split-screen dashboard
- alternative taskbar arrangements
- a notification that Gemini was available on the projected host environment

The Gemini message proves only that the phone-supplied Android Auto environment advertised availability. I did not test Gemini voice interaction, and Gemini was not running locally as a tablet workload.

I also ran Open Headunit's video test. A recorded screen showed it attempting H.264 at 720p through a `TextureView`. That is useful because the test exercises the decoder and renderer the application intends to use. It does not prove the final negotiated projection resolution, frame rate, or hardware-decoder path. The automotive session itself proves that the interface rendered and accepted the workload.

Recorded demonstrations showed the LineageOS boot, the ownership wallpaper, Open Headunit, initial wireless connection, and a later reconnection. The interface appeared during both connection recordings, but the clips did not begin from controlled, identical starting conditions. I treat them as demonstrations, not statistically valid startup benchmarks.

## What the proof of concept established

| Functionality | Result |
|---|---|
| Custom Android boot and LineageOS-based deployment | Successful |
| Bootloader unlocking and ADB shell access | Successful |
| Reversible package optimization | Successful, final package list not preserved |
| Android userspace root | Unavailable |
| Ownership branding | Successful within normal Android permissions |
| Open Headunit installation and idle exemption | Successful |
| Landscape orientation | Successful through application enforcement |
| Wireless Android Auto connection | Successful |
| Wireless reconnection | Demonstrated |
| Maps, launcher, dashboard, and media-interface rendering | Successful |
| H.264 720p decoder test | Attempted and documented |
| Audio routing and phone calls | Not evaluated |
| Long-duration and thermal stability | Not established |
| Permanent mount and ignition-controlled power | Not completed |
| Wired Android Auto and Apple CarPlay | Not tested |
| WebView update and custom system boot animation | Not completed |

This boundary is important. A short successful session does not establish summer thermal behavior, safe mounting, reliable power management, or distraction-safe daily operation. The tablet should not block controls or sight lines, and it is not an officially certified head unit.

## The project was endpoint work on a different platform

The tools were Android-specific, but the working habits map directly to the infrastructure and support work I have practiced elsewhere:

| Project activity | IT support and infrastructure practice |
|---|---|
| Device and partition reconnaissance | Endpoint assessment before deployment |
| GSI selection and recovery | Operating-system provisioning and rollback planning |
| ADB and PowerShell commands | Repeatable administrative tooling |
| Package disabling | Resource and startup optimization |
| Privilege investigation | Access-control and security-boundary troubleshooting |
| Asset identity and ownership files | Endpoint inventory and provisioning |
| Decoder and vehicle tests | Capability validation and acceptance testing |
| Recording failures and unknowns | Support documentation and handoff quality |

My co-op and internship experience exposed me to Active Directory administration, endpoint provisioning, Windows imaging, MDT, SCCM, PowerShell, and hardware troubleshooting. My [Hyper-V Active Directory and PXE lab](/blog/building-a-supported-windows-11-pxe-path/) exercises the same habit at a different scale: inspect the platform, define a deployment boundary, test from the user's side, and preserve evidence of what worked.

## What I would test next

My [Moto G Stylus 5G (2025) project phone](/blog/moto-g-stylus-5g-2025-project-phone/) is the next compatibility target. After it arrives, I can repeat connection testing with a phone I control and measure startup and reconnection from defined states.

The remaining work includes long-duration wireless testing, audio and call routing, charging behavior, heat under sustained decoding, secure mounting, automated startup and shutdown, and power behavior with the vehicle. A wired test may also separate wireless negotiation problems from receiver performance once I have the correct data cable.

The successful result already answers the main question. I did not need to make the Lenovo tablet good at everything again. I needed to understand its hardware, choose a compatible operating-system path, remove work that did not serve the endpoint, and solve limitations at the least risky layer. A forgotten 2 GB tablet became useful because the workload became specific.
