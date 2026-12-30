---
title: "What Apollo 11 taught me about IT support"
description: "What Apollo 11’s guidance computer and my Hyper-V lab taught me about testing recovery, troubleshooting Windows deployments, and verifying fixes with users."
date: 2026-12-14
tags: [apollo-11, it-support, troubleshooting, systems-administration, active-directory]
layout: post.njk
thumbnail: /images/blog/apollo-11-eagle-rendezvous.webp
---

<figure>
  <img src="/images/blog/apollo-11-eagle-rendezvous.webp" alt="The Eagle lunar module above the Moon, with Earth visible beyond the horizon" width="1440" height="900">
  <figcaption>Michael Collins photographed Eagle from Columbia as the two spacecraft prepared to dock after the moonwalk. <a href="https://nssdc.gsfc.nasa.gov/imgcat/html/object_page/a11_h_44_6642.html">NASA photo AS11-44-6642</a>, cropped.</figcaption>
</figure>

When I first looked at the Apollo 11 source listing, I kept coming back to the fact that the program was woven into memory. I wanted to know how anyone got from a page of assembly to software they could trust during a landing. The more I read, the more I paid attention to the parts around the code: the radar interface, the crew’s checklist, and the people on the ground who had to decide what an alarm meant.

## The software had to work with the spacecraft

The command module and lunar module each had an Apollo Guidance Computer (AGC) running software for its own role. Engineers designed the computers, software, and spacecraft interfaces together. The lunar module computer processed sensor data, ran guidance calculations, sent commands to spacecraft systems, and communicated with the crew through the DSKY, its display and keyboard. The [Luminary 099 source listing transcribed by Virtual AGC](https://www.ibiblio.org/apollo/listings/Luminary099/MAIN.agc.html) shows how much of the program dealt with those interfaces. Alongside the guidance routines are modules for scheduling, restarts, telemetry, and displays.

The Block II AGC had 36,864 words of fixed memory and 2,048 words of writable, or erasable, memory. Programmers used assembly and an interpretive language for operations such as vector math. Raytheon manufactured the fixed memory as core rope, encoding bits by routing sense wires through or around magnetic cores. Changing the program stored in a rope meant manufacturing a replacement. NASA’s history describes the reviews and simulation work that preceded release for manufacture. The [MIT computer subsystem report](https://www.ibiblio.org/apollo/Documents/R-700.pdf), [MIT’s account of core-rope manufacture](https://news.mit.edu/2019/behind-scenes-apollo-mission-0718), and [NASA’s software development history](https://www.nasa.gov/wp-content/uploads/static/history/computers/Ch2-6.html) cover those pieces.

## What the 1201 and 1202 alarms meant

The Executive scheduled jobs by priority and allocated temporary memory for each one. The Waitlist ran short, timed tasks in interrupt context. A Waitlist task could ask the Executive to run a longer calculation. During powered descent, the rendezvous-radar interface sent spurious counter-increment requests that took processor cycles. Some jobs were still running when the next scheduled copy was requested. A 1201 meant the Executive had run out of extra work areas called VAC areas. A 1202 meant it had run out of the basic work areas called core sets. See [section 16.2.5 of NASA’s mission report](https://ntrs.nasa.gov/citations/19700008096) and the [MIT Instrumentation Laboratory’s postflight analysis](https://www.ibiblio.org/apollo/Documents/CherryApollo11Exegesis.pdf).

Each overflow triggered a software restart that resumed selected work using saved restart information. Primary guidance and control continued to function, although some crew display activity was interrupted. Mission Control assessed the alarms and gave the crew the go-ahead to continue. The [Lunar Surface Journal’s restart account](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.1201-pa.html) describes the testing behind that recovery. The [mission summary](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.summary.html) records the call to continue.

The postflight analysis also describes a gap in testing. The software team simulated lost processor time, but its all-digital verification simulator did not model the radar interface producing these requests in that switch mode. That gives me two questions to bring to a lab. If something fails halfway through, what has to keep working? Have I tested the conditions that could actually cause it to fail?

<figure>
  <img src="/images/blog/apollo-11-it-support-layers.webp" alt="Windows support layers: employee, File Explorer, Windows services, and network and server. Apollo 11 layers: crew, DSKY, guidance computer, and rendezvous-radar interface." width="1200" height="792">
  <figcaption>Two examples of tracing a symptom from the person who sees it to the software and hardware involved.</figcaption>
</figure>

## I verify the workflow from the user’s seat

<figure>
  <img src="/images/blog/network-plus-ethernet-unsplash.jpg" alt="Ethernet cables plugged into rack-mounted network switches" width="1600" height="900">
  <figcaption>Illustrative networking photo by <a href="https://unsplash.com/photos/a-close-up-of-a-network-with-wires-connected-to-it-dyUp7WPu5q4">Albert Stoynov on Unsplash</a>.</figcaption>
</figure>

In my personal Hyper-V lab, Windows Deployment Services (WDS) delivered a custom Windows Preinstallation Environment over PXE. Windows Setup then ran from a network share. A PXE response proved the client had reached one step in the boot process. I called the deployment complete after a Windows 11 client joined the domain, landed in the intended organizational unit, and accepted a normal domain-user sign-in. I documented the checks in my [Windows 11 PXE lab write-up](/blog/building-a-supported-windows-11-pxe-path/).

The next phase gave me a support example. I verified that Group Policy applied the HR drive map, then signed in as a standard HR test user and checked that I could reach the share through the mapped drive. If someone reported a missing drive, I would try the share path directly from their session before changing permissions. That one check can tell me whether to start with the drive mapping or investigate access to the share itself. The [Group Policy lab notes](/blog/verifying-my-phase-05-gpo-suite/) show the checks I ran.

## Leave the next person a useful record

During my [Tire Discounters co-op](/blog/tire-discounters-it-support/), I worked with Active Directory and PowerShell on account provisioning, assisted with MDT imaging, and helped document onboarding steps. At [Total Quality Logistics](/blog/total-quality-logistics-experience/), I used PXE workflows to image workstations and helped troubleshoot hardware. My customer-facing work as a Kroger e-commerce clerk gives me practice explaining what’s happening and what someone can expect next.

For a support ticket, I want the handoff to say what the user was trying to do, which checks narrowed down the failure, and how we verified the fix. If the problem comes back, the next technician can pick up where I left off, and the user knows what to report.
