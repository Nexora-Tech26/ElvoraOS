
<div align="center">

  <h1>Elvora OS</h1>

  <h3>Designed as one.</h3>

  <p>
    A refined, expressive and unified Linux desktop experience.
    <br>
    Built for the next generation of personal computing.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=white">
    <img src="https://img.shields.io/badge/Base-Ubuntu_26.04_LTS-E95420?style=for-the-badge&logo=ubuntu&logoColor=white">
    <img src="https://img.shields.io/badge/Desktop-GNOME_50-4A86CF?style=for-the-badge&logo=gnome&logoColor=white">
    <img src="https://img.shields.io/badge/Display-Wayland-65758B?style=for-the-badge">
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-0.1.0--dev-5685F5?style=for-the-badge">
    <img src="https://img.shields.io/badge/Status-In_Development-27875C?style=for-the-badge">
    <img src="https://img.shields.io/badge/Architecture-AMD64-5865A0?style=for-the-badge">
    <img src="https://img.shields.io/badge/Toolkit-GTK4-478A45?style=for-the-badge&logo=gtk&logoColor=white">
  </p>

  <p>
    <img src="https://img.shields.io/github/actions/workflow/status/Nexora-Tech26/ElvoraOS/elvora-foundation-image.yml?branch=elvora-next&style=for-the-badge&logo=github&label=Build">
    <img src="https://img.shields.io/badge/Design-Material_Expressive-8B7CF6?style=for-the-badge">
    <img src="https://img.shields.io/badge/Development-40%2F205-5685F5?style=for-the-badge">
  </p>

  <p>
    <a href="#overview">Overview</a> ·
    <a href="#design-system">Design</a> ·
    <a href="#island-shell">Desktop</a> ·
    <a href="#system-architecture">Architecture</a> ·
    <a href="#roadmap">Roadmap</a> ·
    <a href="#downloads">Downloads</a>
  </p>

</div>

---

## Overview

**Elvora OS** is a next-generation Linux desktop operating system designed around visual consistency, native performance, intelligent integration and a carefully refined user experience.

Built on Ubuntu 26.04 LTS and GNOME 50, Elvora OS combines a mature Linux foundation with an original desktop design system, native application integration and a reimagined approach to personal computing.

Elvora is not intended to be another collection of disconnected desktop customizations. Its objective is to create a cohesive operating system where applications, system services, hardware and visual components work together as a single product.

> Every interaction should feel intentional. Every component should feel connected.

---

## Design Philosophy

Elvora OS is developed around six fundamental principles.

| Principle | Description |
| :--- | :--- |
| **Consistency** | A unified visual language across applications and system interfaces. |
| **Simplicity** | Clear, purposeful interfaces without unnecessary complexity. |
| **Performance** | Responsive interactions and efficient resource management. |
| **Integration** | Applications and system services designed to work together. |
| **Reliability** | A stable foundation supported by automated validation. |
| **Accessibility** | An adaptable experience for different users, devices and workflows. |

The operating system prioritizes meaningful improvements over unnecessary features.

---

## Key Features

The following features describe the intended direction of Elvora OS. Some components are currently under development.

- **Elvora Material UI** — a unified desktop design system.
- **Material Inset** — recessed application surfaces and integrated window architecture.
- **Island Shell** — a reimagined desktop interface.
- **Elvora Pulse** — contextual system activities and notifications.
- **Dynamic Color** — wallpaper-driven system palettes.
- **Connected UI** — adaptive and coordinated interface components.
- **Native Applications** — GNOME applications with planned visual integration.
- **Cross-platform Compatibility** — planned Windows and Android application support.
- **Intelligent Hardware Integration** — modern hardware detection and power management.
- **Secure System Updates** — planned signed updates and recovery mechanisms.

---

## Design System

### Elvora Material UI

Elvora Material UI is an original design system inspired by Material 3 Expressive, adapted specifically for desktop computing.

It combines expressive geometry, tonal surfaces, adaptive components and coordinated motion with a desktop-oriented window architecture.

The objective is to provide a recognizable visual identity without compromising usability or productivity.

### Material Inset

Material Inset introduces a layered application architecture in which content is visually recessed into the surrounding window frame.

Its core characteristics include:

- Integrated window headers.
- Recessed content areas.
- Recessed navigation sidebars.
- Continuous-corner geometry.
- Tonal surface hierarchy.
- Subtle internal and external shadows.
- Consistent spacing and component proportions.
- Minimal window controls.
- Native GTK4 and libadwaita components.

### Connected UI

Connected UI is a planned component architecture that visually connects related interface elements.

Its design direction includes:

- Connected button groups.
- Adaptive component shapes.
- Contextual toolbars.
- Coordinated state transitions.
- Expressive interaction feedback.
- Shape morphing.
- Shared component surfaces.

### Dynamic Color

The planned Dynamic Color engine will generate coordinated system palettes from the active desktop wallpaper.

These palettes will influence supported components across the operating system, including:

- Application surfaces.
- Accent colors.
- Selected interface elements.
- System controls.
- Desktop islands.
- Notifications.
- Interactive components.

Color generation will account for contrast, readability and accessibility.

### Design Specifications

| Property | Specification |
| :--- | :--- |
| Design language | Material 3 Expressive inspired |
| Geometry | Squircle |
| Window radius | 22 px |
| Inner component radius | 16 px |
| Base spacing | 8 px |
| Surface architecture | Material Inset |
| Typography | Inter |
| Motion | Smooth Spring |
| Default appearance | Dark |
| Color architecture | Dynamic tonal palettes |
| Window controls | Minimize and Close |
| Native toolkit | GTK4 and libadwaita |

### Reference Color Palette

The following colors represent the initial fallback palette.

| Token | Dark | Light |
| :--- | :---: | :---: |
| Background | `#10141C` | `#F0F3FA` |
| Inset | `#151B25` | `#E6EBF4` |
| Surface | `#1C2330` | `#FFFFFF` |
| Frame | `#29313F` | `#DFE5EF` |
| Floating | `#354054` | `#F8FAFF` |
| Accent | `#5685F5` | `#345DB8` |
| Primary Text | `#E5EBF5` | `#18202D` |
| Secondary Text | `#9DA9BC` | `#526075` |

---

## Island Shell

Island Shell is the planned desktop environment interface of Elvora OS.

Instead of relying on a conventional desktop panel, Island Shell organizes essential interactions into independent interface regions called islands.

### Desktop Layout

```text
                       ┌──────────┐
                       │  PULSE   │
                       └──────────┘


                  DESKTOP WORKSPACE


 ┌───────┐ ┌─────────┐ ┌─────────┐       ┌──────┐ ┌─────────┐
 │ START │ │ TASKBAR │ │  FILES  │       │ TIME │ │ CONTROL │
 └───────┘ └─────────┘ └─────────┘       └──────┘ └─────────┘
```

### Desktop Islands

| Island | Purpose |
| :--- | :--- |
| **Start** | Application discovery, search and system actions. |
| **Taskbar** | Running applications, pinned applications and window management. |
| **Files** | Immediate access to downloads and photos. |
| **Time** | Clock, date and calendar integration. |
| **Control Center** | Connectivity, audio, brightness and system controls. |

### Elvora Start

The planned application launcher provides a focused environment for discovering and launching applications.

- Application search.
- Application categories.
- Pinned applications.
- Recent applications.
- Contextual application actions.
- System and power controls.
- Keyboard navigation.

### Elvora Control Center

A unified interface for managing essential system functions.

Planned controls include:

- Wi-Fi and Ethernet.
- Bluetooth.
- Audio input and output.
- Display brightness.
- Battery information.
- Power profiles.
- Airplane mode.
- Do Not Disturb.
- Privacy indicators.
- Accessibility settings.

---

## Elvora Pulse

Elvora Pulse is a planned contextual activity interface positioned at the top of the desktop.

It is designed to provide relevant information without unnecessarily interrupting the user's workflow.

### Planned Activities

| Activity | Function |
| :--- | :--- |
| Notifications | Incoming notifications and history. |
| Media | Playback information and controls. |
| Downloads | Download progress and completion. |
| Transfers | File transfer status. |
| Updates | System update progress. |
| Timers | Active timers and countdowns. |
| Privacy | Camera, microphone and recording indicators. |
| Devices | Connected device activities. |

Pulse is intended to expand dynamically according to the active system activity.

---

## Native Applications

Elvora OS prioritizes established applications instead of unnecessarily recreating existing software.

The default application collection is based on GNOME applications and LibreOffice.

| Category | Applications |
| :--- | :--- |
| Internet | GNOME Web |
| File Management | Files, Archive Manager |
| Productivity | Calendar, Clocks, Calculator, Text Editor |
| Documents | Papers |
| Multimedia | Music, Videos, Image Viewer |
| Capture | Camera, Sound Recorder |
| Communication | Contacts |
| Information | Weather, Maps |
| System | Settings, Software, Disks, System Monitor |
| Utilities | Console, Logs, Fonts, Characters |
| Storage | Disk Usage Analyzer |
| Office | LibreOffice Writer, Calc, Impress, Draw, Base, Math |

The exact application collection may change according to package availability and release requirements.

### Application Integration

Supported GNOME applications are intended to receive carefully maintained visual and structural modifications.

The integration strategy prioritizes:

- Native GTK4 components.
- libadwaita integration.
- Consistent application layouts.
- Shared design tokens.
- Unified typography.
- Coordinated animations.
- Accessible interaction patterns.

Third-party applications remain available through supported software distribution mechanisms.

LibreOffice currently uses its GTK3 integration backend. Further visual integration is planned.

---

## System Architecture

Elvora OS builds upon established Linux technologies while developing its own desktop integration and visual components.

| System Layer | Technology |
| :--- | :--- |
| Distribution Foundation | Ubuntu 26.04 LTS |
| Kernel | Linux |
| Init System | systemd |
| Desktop Foundation | GNOME 50 |
| Compositor | Mutter |
| Display Protocol | Wayland |
| Legacy Display Support | XWayland |
| Display Manager | GDM |
| Native Toolkit | GTK4 |
| Application Framework | libadwaita |
| Rendering | GSK |
| Audio | PipeWire |
| Audio Session Management | WirePlumber |
| Networking | NetworkManager |
| Package Management | APT / DEB |
| Application Distribution | Flatpak |
| Build Infrastructure | GitHub Actions |
| Virtualization Testing | QEMU |
| Image Format | ISO |

### Target Architecture

```text
                       ELVORA OS
                           │
           ┌───────────────┴───────────────┐
           │                               │
      Island Shell                  Applications
           │                               │
      Elvora Pulse                  Elvora UI Toolkit
           │                               │
           ├──────── Design System ────────┤
           │                               │
      GNOME / Mutter                GTK4 / libadwaita
           │                               │
           └──────────── Wayland ──────────┘
                           │
                    System Services
                           │
                   Ubuntu 26.04 LTS
                           │
                      Linux Kernel
                           │
                        Hardware
```

This diagram represents the target architecture. Individual components are implemented progressively.

---

## Application Compatibility

Elvora OS aims to support a broad software ecosystem while maintaining its native desktop experience.

| Platform | Technology | Status |
| :--- | :--- | :--- |
| Linux | Native applications | Foundation available |
| Linux Packages | APT / DEB | Foundation available |
| Universal Applications | Flatpak | Foundation available |
| Windows | Wine | Planned |
| Windows Graphics | DXVK / VKD3D | Planned |
| Windows Gaming | Steam / Proton | Planned |
| Android | Waydroid | Planned |
| macOS | Experimental compatibility research | Under consideration |

### Windows Compatibility

The planned Windows compatibility architecture will focus on:

- Wine integration.
- Isolated application environments.
- DirectX graphics translation.
- DXVK and VKD3D integration.
- Steam and Proton.
- Application launcher integration.

Compatibility will depend on individual application requirements and upstream support.

### Android Compatibility

Waydroid is planned as the foundation for Android application support on compatible hardware.

The integration direction includes:

- Android container management.
- Application launcher integration.
- Taskbar integration.
- Notification integration.
- Clipboard integration.
- Application permission management.

### macOS Compatibility

Experimental macOS application compatibility may be investigated through projects such as Darling.

Full macOS application compatibility is not currently promised.

---

## Hardware Support

Elvora OS aims to provide a reliable experience across modern desktop and laptop hardware.

### Target Hardware

- Intel processors and integrated graphics.
- AMD processors and Radeon graphics.
- NVIDIA graphics.
- Modern AMD64 laptops and desktops.
- Selected ARM64 devices in future releases.
- High-resolution displays.
- High-refresh-rate displays.
- Precision touchpads.
- Modern wireless adapters.

### Display Architecture

The display foundation includes GNOME and Mutter technologies for:

- Wayland sessions.
- XWayland compatibility.
- HiDPI displays.
- Fractional scaling.
- Multi-monitor configurations.
- Independent display modes.
- Display rotation.
- Dynamic monitor detection.

Hardware compatibility remains dependent on upstream Linux drivers and physical device validation.

---

## Performance and Power

Elvora OS is designed to balance responsiveness, visual quality and resource efficiency.

Planned optimization areas include:

- CPU power management.
- GPU power management.
- Hybrid graphics.
- Memory optimization.
- ZRAM integration.
- Suspend and resume.
- Thermal management.
- Battery diagnostics.
- Rendering optimization.
- Startup optimization.
- Background service management.

Performance improvements will be evaluated through measurable testing rather than unsupported performance claims.

---

## Security and Reliability

Security is intended to be a fundamental part of the system architecture.

The development direction includes:

- Signed system updates.
- Secure software distribution.
- Application sandboxing.
- XDG desktop portals.
- System permission management.
- AppArmor integration.
- Disk encryption.
- Recovery mechanisms.
- Update rollback research.
- Software dependency auditing.
- Automated regression testing.

Elvora OS will follow applicable upstream security updates and licensing requirements.

---

## Repository Structure

```text
ElvoraOS/
│
├── architecture/       System architecture
├── build/              Build infrastructure
├── image/              Operating system images
├── packages/           Package integration
├── shell/              Desktop shell components
├── ui/                 Design system and toolkit
├── branding/           Visual identity
├── icons/              Icon architecture
├── wallpapers/         Desktop wallpapers
├── patches/            Upstream source modifications
├── hardware/           Hardware integration
├── power/              Power management
├── compatibility/      Application compatibility
├── connect/            Device integration
├── ai/                 Intelligent services
├── installer/          Installation architecture
├── updates/            System update mechanisms
├── security/           Security architecture
├── localization/       Language support
├── tests/              Automated validation
├── docs/               Technical documentation
└── .github/workflows/  Continuous integration
```

This structure represents the intended repository organization. Some directories and components are introduced progressively.

---

## Development

Elvora OS follows a structured engineering roadmap consisting of **205 development stages**.

Each stage focuses on a defined system component or engineering objective.

The development process prioritizes:

1. Architecture and requirements.
2. Implementation.
3. Integration.
4. Automated validation.
5. Image generation.
6. Regression analysis.
7. Documentation.

### Development Branches

| Branch | Purpose |
| :--- | :--- |
| `main` | Main repository branch. |
| `elvora-next` | Active next-generation development. |
| `archive/previous-generation` | Archived previous development generation. |

Active development takes place on `elvora-next`.

### Current Development Stage

**Part 40 / 205 — Inset Frame Component**

```text
[████░░░░░░░░░░░░░░░░] 19.5%
```

This percentage represents roadmap progression, not verified overall product completion.

---

## Roadmap

| Development Stage | Parts | Status |
| :--- | :---: | :--- |
| Project Foundation | 1–20 | Implemented, validation ongoing |
| Desktop Foundation | 21–35 | Implemented, validation ongoing |
| Design System | 36–55 | In Development |
| Island Shell | 56–65 | Planned |
| Launcher and Taskbar | 66–75 | Planned |
| Desktop Islands | 76–85 | Planned |
| Elvora Pulse | 86–95 | Planned |
| Desktop Experience | 96–105 | Planned |
| Native Applications | 106–125 | Planned |
| Hardware Integration | 126–135 | Planned |
| Power and Performance | 136–145 | Planned |
| Application Compatibility | 146–155 | Planned |
| Device and AI Integration | 156–165 | Planned |
| Updates and Security | 166–175 | Planned |
| Installation Architecture | 176–185 | Planned |
| Localization and Beta | 186–195 | Planned |
| Release Engineering | 196–205 | Planned |

### Release Milestones

| Milestone | Objective |
| :--- | :--- |
| Foundation | Establish the operating system base. |
| UI Preview | Introduce the Elvora design system. |
| Shell Preview | Introduce Island Shell and Pulse. |
| Desktop Alpha | Integrate the complete desktop experience. |
| Platform Alpha | Expand hardware and application compatibility. |
| System Preview | Introduce installation and update mechanisms. |
| Beta | Validate stability and usability. |
| Release Candidate | Complete release readiness testing. |
| Elvora OS 1.0 | First production release, subject to quality criteria. |

---

## Build Infrastructure

Elvora OS uses GitHub Actions for automated image generation and continuous integration.

The build infrastructure is designed to perform:

- Ubuntu root filesystem generation.
- Package installation.
- Desktop configuration.
- Design asset generation.
- Toolkit integration.
- Static validation.
- SquashFS filesystem generation.
- Bootable ISO generation.
- SHA256 checksum generation.
- QEMU boot validation.
- Build artifact publication.

### Build Status

The current image build status is available through GitHub Actions.

[View Build Infrastructure](https://github.com/Nexora-Tech26/ElvoraOS/actions/workflows/elvora-foundation-image.yml)

Successful image generation does not independently establish full desktop functionality or production readiness.

---

## Downloads

Elvora OS is currently under active development.

Development images may be available through GitHub Actions artifacts.

<div align="center">

  <a href="https://github.com/Nexora-Tech26/ElvoraOS/actions/workflows/elvora-foundation-image.yml">
    <img src="https://img.shields.io/badge/Development_Builds-GitHub_Actions-5685F5?style=for-the-badge&logo=github&logoColor=white">
  </a>

  <a href="https://github.com/Nexora-Tech26/ElvoraOS/releases">
    <img src="https://img.shields.io/badge/Releases-GitHub-29313F?style=for-the-badge&logo=github&logoColor=white">
  </a>

</div>

### Development Image Format

```text
ElvoraOS-PartNN-AMD64.iso
ISO-SHA256SUMS
iso-size-bytes.txt
desktop-gate.txt
```

> [!WARNING]
> Development images are experimental and may contain incomplete features, regressions or boot failures. They are not recommended for production use or installation on a primary computer.

Virtual machine testing is recommended.

---

## Localization

Elvora OS is being developed with international availability in mind.

English is the primary development language.

Additional localization is planned for future development stages.

Target languages include:

- English
- Simplified Chinese
- Traditional Chinese
- Polish
- German
- French
- Spanish
- Japanese
- Korean

Localization will include system interfaces, supported applications, installation components and documentation.

---

## Reporting Issues

Bug reports and technical feedback help improve the stability and quality of Elvora OS.

When reporting an issue, please include:

- Elvora OS version.
- Development part number.
- Hardware configuration.
- Steps to reproduce the issue.
- Expected behavior.
- Actual behavior.
- Relevant logs or screenshots.

[Report an Issue](https://github.com/Nexora-Tech26/ElvoraOS/issues)

---

## Licensing

Elvora OS incorporates open-source technologies and independently developed product components.

Ubuntu, Linux, GNOME, GTK, libadwaita, Mutter and other upstream components remain subject to their respective licenses.

Independently developed Elvora components may be distributed under separate licensing terms where permitted.

The project intends to respect all applicable open-source licensing, attribution and source distribution obligations.

Public repository availability does not automatically grant unrestricted rights to proprietary project assets.

---

## Acknowledgements

Elvora OS builds upon the work of the global open-source community.

Special acknowledgement goes to the developers and contributors behind:

- Linux
- Ubuntu
- Debian
- GNOME
- GTK
- libadwaita
- Mutter
- Wayland
- PipeWire
- Flatpak
- LibreOffice
- Wine
- Proton
- Waydroid
- QEMU

Their work provides the foundation for modern Linux desktop computing.

---

<div align="center">

  <h2>Elvora OS</h2>

  <p><strong>Designed as one.</strong></p>

  <p>
    One system. One design language. One connected experience.
  </p>

  <p>
    Developed by <a href="https://github.com/Nexora-Tech26">Nexora Tech</a>
  </p>

  <a href="https://github.com/Nexora-Tech26/ElvoraOS">
    <img src="https://img.shields.io/badge/Explore-Elvora_OS-5685F5?style=for-the-badge&logo=github&logoColor=white">
  </a>

  <p>
    <sub>Copyright © 2026 Nexora Tech. All applicable rights reserved.</sub>
  </p>

</div>
