---
title: "What I did with a $186 Motorola"
description: "My Moto G Stylus went from a used project phone to rooted stock Android, battery diagnostics, a custom firewall configuration, less unwanted software, and better speaker audio."
date: 2026-12-22T12:00:00-05:00
tags: [android, motorola, hardware, troubleshooting, mobile-development]
layout: post.njk
thumbnail: /images/blog/community-tech-support-android.webp
---

<figure>
  <img src="/images/blog/community-tech-support-android.webp" alt="Hands using a smartphone" width="1600" height="1067">
  <figcaption>Illustrative phone photo by <a href="https://unsplash.com/@plhnk?utm_source=levihuff.net&amp;utm_medium=referral">Paul Hanaoka</a> on <a href="https://unsplash.com/photos/wa7_-jf11Vs?utm_source=levihuff.net&amp;utm_medium=referral">Unsplash</a>, used under the <a href="https://unsplash.com/license">Unsplash License</a>. This is not my Motorola.</figcaption>
</figure>

I bought a used Moto G Stylus 5G (2025) because I wanted an Android phone I could experiment with. By December 22, I had working root access, a battery reporting 22 cycles, a firewall configuration built around the installed packages, and different audio processing that immediately sounded better to me. Getting there involved an annoying cellular setup problem, firmware matching, failed writes, and quite a bit of asking what the output actually proved.

My [purchase post](/blog/moto-g-stylus-5g-2025-project-phone/) described what I hoped to do before the phone arrived. This is what happened next, mostly between December 19 and 22. The Moto stayed on Motorola's stock Android 16. I did not install LineageOS or build a custom kernel.

## Why I wanted this particular kind of cheap phone

I already had an iPhone 15, and I kept it. I wanted a separate device for Kotlin development, hardware experiments, sketching, and the sort of Android customization that becomes much less appealing when a mistake might take out my only phone.

I compared Samsung flagships, Pixels, other Motorola models, older LG hardware, and used or refurbished phones. Bootloader restrictions mattered. So did expandable storage, wired headphones, power management, display behavior, and how much unwanted software I would inherit. I was not excited about paying flagship money to find out how much of my own device I could change.

The Moto had the combination I wanted: a built-in stylus, a headphone jack, microSD expansion, an OLED display, and a high refresh rate. My project notes identify a Snapdragon 6 Gen 3, a 120 Hz display, and 8 GB of physical RAM. The affordable replacement cost made the experiments easier to justify.

I bought it through Swappa on December 13. The listing was mint condition, Gibraltar Sea, with 128 GB of storage. The price was $185.40 before tax and $198.84 total. “My $186 phone” became my shorthand for it.

The seller said it had been used lightly for about a year. It was originally carrier-distributed and sold SIM unlocked. My earlier post recorded the listing's `XT2517V` designation; the later on-device record identified `XT2517-1`, codename `mona`, with `mona_g` or `MONA_G` firmware. I use the observed identification for this retrospective. This was the 128 GB phone I received, not the 256 GB factory-unlocked configuration I had also researched.

## Before root, I had to make the phone work as a phone

The first problem was cellular connectivity. I had a greyed-out 5G+ indicator, unavailable SIM information, proxy errors, and incomplete APN settings. Being SIM unlocked had not made activation automatic.

I tested eSIM provisioning, inspected the APN configuration, and considered whether I needed a physical SIM. In my setup, the device supported an eSIM alongside a physical SIM; I could not use a second simultaneous eSIM.

The configuration that worked used the appropriate carrier APN, blank proxy and port fields, and a restart. Afterward, mobile data worked with Wi-Fi off, including the 5G+ indicator. I did not need root, modified firmware, or an ADB property override to solve it.

That was a useful early correction to my instincts. I was ready to investigate something much deeper. The phone needed the right network settings and a reboot.

I also explored a data-only plan, Google Voice, call forwarding, and ways to fit the Moto into my existing phone setup. Those were plans and investigations, not a fully tested two-phone arrangement.

## A few things I noticed immediately

Indoor video looked considerably darker than video from my iPhone at 1080p and 30 FPS. I looked into exposure, shutter speed, ISO, HDR availability, and alternative camera apps. I did not establish a controlled camera comparison or implement a camera modification. The camera was not why I bought the phone, so this was a limitation I could live with.

Motorola's AI Auto RAM Boost branding got a more skeptical reaction:

> The AI auto RAM boost kinda concerns me because why would I even need RAM boost on an 8GB phone?

There are several different things hiding behind conversations about “extra RAM.” Physical RAM is the actual working memory. Compressed memory stores some data in fewer bytes at the cost of compression work. Linux's [zRAM documentation](https://github.com/torvalds/linux/blob/master/Documentation/admin-guide/blockdev/zram.rst) describes a compressed RAM-backed block device, commonly used for swap. Ordinary storage-backed swap uses storage for pages moved out of RAM; it does not turn flash into physical RAM. zRAM can also be configured with writeback to a backing device.

Those distinctions explain why the advertised number alone tells me very little. They do not establish exactly how Motorola implemented that setting on my build. I did not benchmark RAM Boost or document permanently disabling it.

For the launcher, I wanted predictable behavior: alphabetical apps, fewer search bars, no feed page, no keyboard appearing before I asked for it, and sensible double-tap controls. I revisited Nova Launcher, which I had bought years earlier. Nova and Nova Prime appear in the later inventory. I also wanted Motorola's native double-tap behavior where available, rather than assuming a launcher could reproduce every system gesture.

## “Unlocked” described several different things

Before buying, I researched Motorola's official bootloader-unlock program. This device was eligible, I received an official code, and I unlocked it. That was a separate result from the seller's network-unlock claim.

| Term | What it meant in this project |
|---|---|
| SIM or carrier unlock | Permission to use another supported cellular network |
| OEM unlocking | A device setting that permits a bootloader-unlock request where supported |
| Bootloader unlock | A changed bootloader state that permits supported owner modifications |
| Root access | An authorized process can run with superuser privileges inside Android |
| Custom operating system | Replacing the installed OS, which I did not do on the Moto |

The recorded bootloader property was `ro.boot.flash.locked=0`. That supported the unlocked state. It did not prove that root existed or that every write operation would be accepted.

Unlocking also meant planning around the initial data wipe and a changed security posture. Giving software elevated privileges made the identity and behavior of that software more consequential. App compatibility, update handling, and any applicable warranty terms needed their own attention. Motorola's [official eligibility and unlock page](https://en-us.support.motorola.com/app/standalone/bootloader/unlock-your-device-a) is the reference for its current terms; my successful eligibility check is evidence about this device, not every carrier variant.

## Matching the phone I actually had

The device record identified ARM64 Android 16 with A/B slots. The initial build was `W1VAS36.62-22-16-1-20`, with slot B active. After the stock update, the build was `W1VAS36.62-22-16-1-22`, with slot A active.

Those details mattered because “Moto G Stylus firmware” was too broad a description for an image I intended to use on this phone. The installed build and active slot were part of the baseline, not details to reconstruct after something went wrong.

```text
Recorded before the stock update        Recorded after the stock update
Build ending -20                       Build ending -22
Active slot B                          Active slot A
init_boot_b                            init_boot_a

The phone has both slot-specific init_boot partitions.
An active-slot change does not make the two images interchangeable.
```

I used Motorola/Lenovo Software Fix to obtain the corresponding factory package, approximately 6.4 GB. The package designation included `MONA_G_W1VAS36.62_22_16_1_22`. I retained the original extracted images for recovery and future update work.

| Extracted image | Recorded size |
|---|---:|
| `init_boot.img` | 8,388,608 bytes, exactly 8 MiB |
| `vbmeta.img` | 8,192 bytes |
| `vbmeta_system.img` | 4,096 bytes |

My objective was to work from the stock image for my installed build. Downloading somebody else's prepatched image would have added another unknown to a process that already had enough of them.

## An unlocked bootloader still rejected the write

I used Magisk to patch the matching stock `init_boot` image. The versions in my investigation were Magisk 31.1, version code `31100`, and Magisk 27.0, version code `27000`. The patched image was still 8,388,608 bytes. A changed hash showed that the contents differed; equal file sizes did not mean the files were identical.

Ordinary bootloader fastboot rejected the patched image with:

```text
Preflash validation failed
```

The transfer succeeded, but the write failed. That distinction was the useful part of the output. This was not a case where the computer had failed to send the image, and repeatedly telling me to unlock an already-unlocked bootloader would not have explained what I was seeing. The phone continued to boot after the unsuccessful attempts.

I examined the stock and patched files in PowerShell, including hexadecimal metadata comparisons. One oddity was an embedded reference to Android 15 while the running system reported Android 16. That reference was not enough to relabel the running OS or prove the image was wrong. A string inside one component and the state of the whole installed system answer different questions.

The investigation did not conclusively establish Motorola's internal reason for rejecting the write. I had an observed failure and several things to investigate, not a demonstrated explanation of its validation logic.

## The fastbootd breakthrough

The turning point was Android's userspace fastboot implementation, fastbootd. The same general image-installation task that the bootloader implementation had rejected succeeded there on my device and firmware.

The architecture mattered. The desktop fastboot client can communicate with different device-side implementations. Bootloader fastboot runs in the bootloader environment. Fastbootd runs in Android userspace, associated with the recovery environment. AOSP's [fastboot protocol reference](https://github.com/aosp-mirror/platform_system_core/blob/main/fastboot/README.md) explicitly distinguishes them through the `is-userspace` variable; [AOSP's fastbootd overview](https://source.android.com/docs/core/architecture/bootloader/fastbootd) describes the userspace architecture.

```text
Computer: fastboot client
          |
          +-- Bootloader fastboot
          |   Device-side implementation in the bootloader
          |
          +-- fastbootd
              Device-side implementation in Android userspace

Same client name does not imply the same device-side environment.
```

In that session, fastbootd reported userspace mode. The recorded target partition size was `0x800000`, matching the 8 MiB image, and its type was `raw`. The Magisk 31.1 patched image was accepted. After the earlier failures, getting through that operation was the major breakthrough.

I did not need to disable AVB globally or modify the top-level `vbmeta` image for the successful result. I also did not prove why the two implementations behaved differently. This was a successful outcome for my Moto, its installed firmware, and that session. It is not evidence that switching environments is a guaranteed remedy for every Motorola or every validation failure.

## Root had to work after Android booted

The next question was whether I actually had working superuser access. These were the recorded checks and results:

```text
adb shell which su
/product/bin/su

adb shell su -v
31.1:MAGISKSU

adb shell su -V
31100

adb shell getprop ro.boot.slot_suffix
_a
```

Initially, superuser requests were denied, and applications were not appearing in Magisk's Superuser tab. I manually added Shell in Magisk. After that:

```sh
adb shell su -c id
```

```text
uid=0(root) gid=0(root) groups=0(root) context=u:r:magisk:s0
```

That was the result I needed. Finding an `su` binary proved a file was present. Printing its version identified it. Successfully running a command as UID 0 established usable root access for that authorized shell request. It did not mean every application should receive the same permission.

## Twenty-two battery cycles

One of my favorite discoveries was much less complicated than the root investigation. I could ask the battery driver for the values it reported through Linux's power-supply interface:

```sh
su -c 'cat /sys/class/power_supply/battery/{charge_full,charge_full_design,charge_counter,cycle_count}'
```

```text
4907000
4870000
3336000
22
```

| Field, in command order | Interpretation |
|---|---|
| `charge_full` | Reported full-charge capacity: 4,907 mAh |
| `charge_full_design` | Reported design capacity: 4,870 mAh |
| `charge_counter` | Charge-counter reading at that moment: 3,336 mAh |
| `cycle_count` | Reported cycle count: 22 |

My reaction was exactly:

> Cycle count is 22 holy shit

The seller had described a lightly used phone. The reported cycle count was consistent with that description, although it did not independently prove the complete history of the device or battery.

The [Linux power-supply documentation](https://github.com/torvalds/linux/blob/master/Documentation/power/power_supply_class.rst) distinguishes charge from energy and expresses charge values in microamp-hours. Dividing by 1,000 gives the mAh values above. The charge counter is not the battery's maximum capacity.

The reported full-to-design ratio was about 100.76%. I did not interpret that as a laboratory measurement of “100.76% battery health.” The full value is a fuel-gauge estimate; design capacity is a reference value. Battery variation, gauge learning, temperature, and measurement conditions can affect the comparison. The readout was interesting hardware data, not a precision capacity test.

## Building a firewall configuration around this phone

I wanted to see and control which software could connect to the internet. [AFWall+](https://github.com/ukanth/afwall) was interesting because it uses root to manage Linux firewall rules instead of requiring me to give up the Android VPN slot for a local VPN firewall.

<figure class="w-full max-w-[24rem] mx-auto my-8">
  <img src="/images/blog/moto-retrospective/afwall-upstream.png" alt="An older AFWall+ interface showing whitelist mode, network permission checkboxes beside app UIDs, and an open menu with apply, export, and import actions" width="1200" height="1920" loading="lazy">
  <figcaption><a href="https://github.com/ukanth/afwall/blob/0502e6f17ceda08069720ff2f260902690e65e9b/screenshots/Main_2.0.png">Upstream AFWall+ demonstration screenshot</a>, showing an older interface. It illustrates the UID and network selections; my phone's configuration is described below. <a href="/files/moto-retrospective/image-credits.txt">Source and licence notices</a>.</figcaption>
</figure>

Even obtaining the package inventory took a correction. The first export produced:

```text
cmd: Failure calling service package: Failed transaction (2147483646)
```

The corrected export contained 578 package entries and their UIDs. I also had an actual AFWall+ backup to compare against. Its whitelist was empty. That supplied the expected import structure; it did not represent a useful tested firewall policy by itself.

Using the inventory, we generated a custom configuration with whitelist mode and both legacy and version 2 rule representations. The resulting file recorded 177 allowed UID rules, with 40 rule entries including the LAN category.

Those numbers describe the generated file. They are not 177 applications individually tested online or proof that 40 applications successfully reached a local service.

```text
Installed packages
        |
        v
Android UIDs, sometimes shared by multiple packages
        |
        v
AFWall+ policy for those UIDs and network categories
        |
        v
Linux firewall rules, once applied
        |
        v
Connection allowed or blocked
```

Android's UID is the important unit here. Multiple packages can share a UID, so a rule for that identity can affect more than one package. The package count therefore cannot be read as the firewall-rule count. Some rules also represent system identities rather than an ordinary application icon.

The intended allowlist preserved cellular services, calls, messaging, RCS, MMS, Wi-Fi calling, Google Voice, Android Auto, updates, VPN connectivity, essential Android services, and selected LAN use. The aim was to restrict promotional software, unwanted manufacturer components, telemetry, and other services without a clear reason to connect.

“Intended” matters. The saved configuration proves that a file was generated. It does not establish that every rule was imported, applied, and tested against those workflows. Calls, MMS, RCS, VPN behavior, and shared identities need practical testing on the actual phone. I am not offering the raw file as a universally safe privacy profile, and I am not publishing my full package inventory.

## Making unwanted software stay gone

[App Manager](https://github.com/MuntashirAkon/AppManager) gave me a way to investigate packages and manage them with elevated privileges. I supplied app-drawer screenshots, worked through removal and disable recommendations, and confirmed that I froze the recommended low-risk applications.

<figure class="w-full max-w-[24rem] mx-auto my-8">
  <img src="/images/blog/moto-retrospective/app-manager-upstream.png" alt="App Manager's upstream dark and light theme comparison showing package names, versions, UIDs, SDK levels, and signing information" width="1080" height="2160" loading="lazy">
  <figcaption><a href="https://github.com/MuntashirAkon/AppManager/blob/dc4154f4c04399602895f31f9390bb66b25ea8a0/fastlane/metadata/android/en-US/images/phoneScreenshots/1.png">Upstream App Manager screenshot</a>, published by the project to demonstrate its package-information view and themes. The displayed packages are the project's example inventory. <a href="/files/moto-retrospective/image-credits.txt">Source and licence notices</a>.</figcaption>
</figure>

Glance was particularly annoying:

> I removed glance entirely because disabling in settings kept it coming back

The initial inventory included `com.glance.lockscreenM`. My statement records the removal outcome I observed, but it does not establish that I deleted its APK from a read-only system partition.

There are several mechanisms that can look similar from the app drawer:

| Action | Practical distinction |
|---|---|
| Disable | Changes package availability or enabled state; the package can remain installed |
| Freeze | A tool's reversible way of making an app inactive; the implementation depends on the tool and mode |
| Uninstall for the current user | Removes that user's installed state while a system copy may remain |
| Remove a system package | Changes or removes the underlying system package, a different operation from per-user removal |
| Systemless modification | Changes the effective view through overlays or mounts without directly rewriting the original system files |

App Manager documents freezing and systemless features separately. My notes establish that I removed Glance and froze a recommended group. They do not establish that every app shown in the screenshots was removed or that every system APK was physically deleted.

## A different application environment

The later inventory included Termux, Obtainium, Aurora Store, F-Droid, App Manager, AFWall+, AdAway, Shizuku, SD Maid SE, Nova, Mullvad VPN, Bitwarden, Apple Music, Firefox, VLC, and Magisk. That was the software environment I was exploring, not a list of apps that all require root.

Termux made the phone a more useful terminal and diagnostic environment. I specifically checked the ARM64 distribution. [Obtainium](https://github.com/ImranR98/Obtainium) interested me because it tracks applications through their release sources. F-Droid supplied another repository-based distribution route, while Aurora offered an alternative client for obtaining Play-distributed apps. Choosing the regular Aurora variant and distinguishing an APK from an APKS archive were part of figuring out what I was downloading. A split-package archive is not interchangeable with a single APK installed by tapping the file.

<figure class="w-full max-w-[24rem] mx-auto my-8">
  <img src="/images/blog/moto-retrospective/obtainium-upstream.png" alt="Obtainium's upstream Apps screen listing applications alongside release sources, versions, and update dates" width="1080" height="2400" loading="lazy">
  <figcaption><a href="https://github.com/ImranR98/Obtainium/blob/9f0bb2c82a4d91361f5c2f709a3f730cd9d39629/assets/screenshots/1.apps.png">Upstream Obtainium screenshot</a>, illustrating how the app presents release sources and versions. This is the project's demonstration screen. <a href="/files/moto-retrospective/image-credits.txt">Source and licence notices</a>.</figcaption>
</figure>

[Shizuku](https://github.com/RikkaApps/Shizuku) provides a service through which compatible apps can use privileged Android APIs, with capabilities depending on how the service is started. That is a different model from granting every app a root shell. AdAway interested me for hosts-based blocking; AFWall+ addressed which identities could connect at all. A hosts list, a firewall, and a VPN solve different parts of the networking problem.

I also investigated Magisk modules and LSPosed. A module-directory listing contained `hosts` and `zygisk_lsposed`, supporting the presence of Systemless Hosts and Zygisk LSPosed. A directory listing alone does not prove that every module was active or healthy.

At a high level, a conventional Android app runs as an app; a Magisk module can modify the effective system environment; Zygisk loads code into Android's Zygote process environment; and LSPosed supplies a framework for compatible runtime-hooking modules. Those are different layers, with different compatibility and trust implications.

I read about tools including LibrePods, LiveBoot, CaptureSposed, Hide My Applist, and other modules. Researching or receiving a recommendation was not the same as installing one. The confirmed directories are a much narrower record than the list of things I considered.

## Everyday apps brought their own problems

Apple Music initially would not let me sign in. The error was generic: “There was a problem.” I investigated AdAway, the modified environment, Magisk's DenyList, and alternative application versions.

The successful troubleshooting conversation involved Aurora's manual download function and Apple Music 4.6.0, version code `1353`. My response afterward was “Finally.” That supports a successful outcome in the session; it does not conclusively identify why the newer setup failed. I cannot blame AdAway or root detection from that evidence alone. An older release was a troubleshooting workaround, not my recommendation for permanent app maintenance.

Bitwarden's fingerprint unlock also gave me trouble. Root was one suspected factor, but I never established the cause or a definitive fix. X produced “Sorry you can't log in at this time,” with the same limitation on what I could infer.

I reviewed Magisk's DenyList, but I did not demonstrate that every application integrity check was restored. Apps and services make their own decisions about device integrity, supported environments, authentication, and risk. Having a working root shell did not guarantee a frictionless everyday phone.

## Replacing Dolby with ViPER

This was one of the most immediately satisfying changes. The original inventory contained Dolby's service and Motorola's Dolby interface. My description of removing it was brief:

> I nuked dolby

I installed ViPER4Android and investigated the audio implementation before selecting a driver. The relevant service was:

```text
android.hardware.audio.effect.IFactory/default:
[android.hardware.audio.effect.IFactory]
```

Other Qualcomm services also included `IFactory` in their names. They were not interchangeable with Android's audio effect factory. The full service identity mattered more than a matching word in the output.

The [AOSP effect-factory interface](https://github.com/LineageOS/android_hardware_interfaces/blob/lineage-23.0/audio/aidl/android/hardware/audio/effect/IFactory.aidl), available in LineageOS's source mirror, describes querying effects and creating effect instances through AIDL. AIDL defines the interface used across the service boundary. Finding that implementation was evidence relevant to driver compatibility, rather than assuming the Android version alone selected the right driver.

My checks also found `/vendor/etc/audio_effects.xml`. I selected the AIDL-compatible ViPER driver. Later, this check:

```sh
su -c 'service list | grep -i viper'
```

showed:

```text
viper.control: [viper.fx.IViperControl]
```

That established that the control service was registered. It did not independently prove that every audio stream passed through ViPER.

```text
Playback app
     |
     v
Android audio framework and selected effects
     |
     v
Audio HAL and device-specific routing
     |
     +-- Internal speaker
     +-- Wired output
     +-- Bluetooth path

Actual processing depends on the stream, route, and effect configuration.
```

My listening reaction was less reserved than the diagnostic conclusion:

> it sounds better already holy shit

I heard an immediate improvement through the phone's speaker. That is a subjective result. I did not measure frequency response, distortion, or loudness-matched preference.

### The settings I actually captured

| Control | Initial capture | Later capture |
|---|---|---|
| Limiter output gain | 0.0 dB | -3.0 dB |
| Output pan | 50:50 | 50:50 |
| Threshold limit | 0.0 dB | -1.0 dB |

The Clarity screen showed Natural mode at 0.5x gain. The initial Psychoacoustic Bass capture showed an 80 Hz cutoff, 50% intensity, third-order harmonics, and 100% original bass level.

A later suggested speaker preset used 120 Hz, 30% intensity, third-order harmonics, and 70% original bass, with 20% intensity suggested if it sounded buzzy. That was a recommendation, not evidence that I applied and retained every value. The screens also showed many other available effects, including compression, EQ, convolution, surround, and speaker optimization. Seeing a control in the interface did not mean I enabled it.

The [ViPER distribution repository](https://github.com/AndroidAudioMods/ViPER4Android) provides the project's release reference. Its README also states that the application source is not currently open source; a GitHub release page alone is not evidence that the whole application is auditable.

One question remained open: could I automatically apply a preset only to the internal speaker and leave Bluetooth and wired headphones unaffected? I had a better-sounding speaker and a registered service, but I had not finished route-specific automation.

## The tablet was a separate project

The Moto also gave me another host phone for my [repurposed Lenovo Android Auto receiver](/blog/repurposing-lenovo-tablet-wireless-android-auto/). That was the Lenovo TB-8505FS tablet running a custom Android installation with Open Headunit. The Moto was still rooted stock Android 16.

I revisited the connection after the Moto arrived, worked through the receiver remaining associated with my father's phone, and investigated Apple Music in Android Auto's split-screen view. Those experiments belonged to the broader setup; they did not mean I had installed the tablet's operating system on the Motorola.

Personalization was another branch I explored. I wanted my own name in device identification, simpler launcher behavior, and to keep my wallpaper. I requested ways to make those changes. I do not have a confirmed final device name or a reliable record of exactly which branding commands I executed.

## AI helped, and I still had to make it stop guessing

<figure>
  <img src="/images/blog/making-my-ai-workflow-keep-its-receipts.webp" alt="A developer writing notes in a notebook beside monitors displaying code" width="1200" height="675" loading="lazy">
  <figcaption>Illustrative workspace photo by <a href="https://unsplash.com/@jakubzerdzicki">Jakub Żerdzicki</a> on <a href="https://unsplash.com/photos/a-person-codes-while-taking-notes-QUtrcUo5-GI">Unsplash</a>, used under the <a href="https://unsplash.com/license">Unsplash License</a>.</figcaption>
</figure>

ChatGPT was involved throughout this project: comparing hardware, interpreting outputs, researching firmware, helping construct PowerShell commands, analyzing package data, generating the firewall configuration, and identifying audio services. I operated the phone and supplied the terminal results. The assistant did not independently perform those physical operations.

The useful exchanges were specific. I could bring an error, a package inventory, or a service listing and work through what it meant. The less useful exchanges were confident explanations that reached beyond the evidence.

At one point I said:

> I need you to stop guessing so much from now on. I just feel like he did a lot of that in this chat it’s OK to not know.

That was part of the experience too. The assistant could help organize an investigation, but I still needed to question its assumptions and check the result on the device. An empty firewall backup was not an applied policy. A service registration was not an audio benchmark. An older embedded version string was not the running operating system.

The same project included both detailed firmware investigation and a cellular problem resolved by the correct APN and a restart. Being willing to investigate deeply helped. Being willing to stop and try the ordinary explanation helped too.

## What I still have to maintain

I researched OTA updates, stock-image restoration, A/B slot changes, returning to factory firmware, and relocking. I was comfortable temporarily losing root during an update if necessary. I did not document a successful post-root OTA, so root retention across an update remains untested here.

Keeping the phone useful means retaining the matching originals, recording the installed build, checking module compatibility, and backing up data before changes. Bootloader unlock, root, and OTA delivery are separate states; one does not answer every question about the others. Relocking also needs a compatible, verified restoration plan rather than an assumption that it is a harmless cleanup step.

I looked into Moto Care and third-party coverage, particularly OEM replacement parts. I did not document buying a policy.

There is still plenty I want to explore: Kotlin apps on real hardware, CameraX, sketching and animation, stylus behavior, charging limits, battery longevity, display PWM, refresh-rate control, power management, custom ROMs, GSIs, and audio profiles. These remain experiments to investigate. They are not features I have already implemented.

What I did finish was enough to make the purchase worthwhile. I had a used phone running rooted stock Android, hardware readings I could inspect, less unwanted software, a custom firewall configuration to test, and speaker audio I preferred. For $198.84 delivered, it gave me a lot to work on without putting my primary phone in the middle of it.
