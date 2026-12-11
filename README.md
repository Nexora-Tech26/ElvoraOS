
<div align="center">

# E L V O R A  O S

### 为自然体验而生

**Designed to feel natural.**

新一代高端桌面操作系统，为现代个人计算而设计。

<br>

![Status](https://img.shields.io/badge/Status-Early_Development-64748b?style=for-the-badge)
![Linux](https://img.shields.io/badge/Linux-26.04_LTS-111827?style=for-the-badge)
![Rust](https://img.shields.io/badge/Rust-Systems-111827?style=for-the-badge&logo=rust)
![Wayland](https://img.shields.io/badge/Wayland-Native-111827?style=for-the-badge)

![AMD64](https://img.shields.io/badge/Architecture-AMD64-2563eb?style=flat-square)
![ARM64](https://img.shields.io/badge/Architecture-ARM64-2563eb?style=flat-square)
![Version](https://img.shields.io/badge/Version-0.0.0--dev-64748b?style=flat-square)

[项目介绍](#关于-elvora-os) ·
[核心体验](#核心体验) ·
[技术架构](#技术架构) ·
[硬件支持](#硬件支持) ·
[开发路线](#开发路线)

</div>

---

## 关于 Elvora OS

Elvora OS 是一款正在开发的新一代高端 Linux 桌面操作系统，专为现代笔记本电脑和个人计算设备打造。

我们致力于将优雅的视觉设计、自然的交互体验、先进的系统架构与广泛的硬件兼容性融为一体。

Elvora OS 起源于波兰，面向全球用户，并特别关注中国市场及中国品牌的现代计算设备。

我们的目标不仅是打造一个 Linux 发行版，更是构建一个完整、独立且具有统一设计语言的个人计算平台。

> 让技术融入生活，让每一次交互都自然发生。

---

## 设计理念

### 自然 · 优雅 · 流畅 · 安全

Elvora OS 遵循以下核心设计原则：

- 简洁而精致的视觉语言。
- 自然、直观且一致的交互方式。
- 流畅的动画与实时手势反馈。
- 高性能与低资源占用。
- 安全、稳定且可靠的系统架构。
- 尊重用户隐私与设备选择自由。
- 为现代高端硬件提供深度优化。

每一个细节都应服务于用户体验。

---

## 核心体验

以下功能为 Elvora OS 的规划目标，部分功能尚未实现。

### Elvora Desktop Environment

独立开发的现代桌面环境。

- 自定义 Wayland 合成器。
- 统一的桌面交互体验。
- 智能窗口管理。
- 多显示器支持。
- 高刷新率显示支持。
- 自适应显示缩放。
- 精细的视觉反馈。

### Elvora Glass

新一代系统视觉渲染技术。

- 实时背景模糊。
- 多层透明材质。
- 光线与折射效果。
- 动态阴影。
- 自适应透明度。
- GPU 加速渲染。
- 高性能与节能模式。

### Elvora Flow

为自然交互而设计的动画与手势系统。

- 实时跟手动画。
- 多指触控板手势。
- 平滑的窗口切换。
- 工作空间切换。
- 自然的动画过渡。
- 兼容设备上的触觉反馈。

### Elvora Shell

统一、简洁的桌面操作界面。

- Floating Dock。
- 顶部状态栏。
- 应用启动器。
- 控制中心。
- 通知中心。
- 全局搜索。
- Elvora Spaces。
- Elvora Snap。
- 锁定屏幕。

### Elvora Hardware Engine

面向现代计算设备的智能硬件管理平台。

- 自动硬件识别。
- 设备专属配置。
- 驱动程序管理。
- 固件管理。
- 电源与性能优化。
- 电池健康管理。
- 触控板与触觉反馈支持。
- 安全的驱动更新与回滚机制。

### Elvora UI

统一的系统设计语言与应用开发框架。

- 一致的视觉组件。
- 浅色与深色模式。
- 自适应布局。
- 统一的字体与图标体系。
- GTK4 应用集成。
- 无障碍设计。
- 跨应用视觉一致性。

### Elvora UI Bridge

面向第三方应用程序的界面集成技术。

旨在改善 GTK、Qt、Electron 及其他 Linux 应用程序在 Elvora OS 中的视觉一致性。

具体兼容性取决于应用程序及其技术架构。

---

## 应用生态

Elvora OS 计划构建完整的应用程序生态系统。

| 组件 | 功能 |
| :--- | :--- |
| Elvora Store | 应用发现、安装与更新 |
| Elvora EAP | 原生应用程序分发格式 |
| Elvora Runtime | 应用运行环境 |
| Elvora SDK | 应用开发工具包 |
| Elvora Developer Center | 开发者与应用发布平台 |
| Elvora Connect | 跨设备连接与协同 |
| Elvora Update | 系统与组件更新 |
| Elvora Care | 系统维护与诊断 |

系统计划兼容现有 Linux 应用生态，包括 Flatpak 和传统 Linux 软件包。

---

## 原生应用

Elvora OS 计划提供统一设计的原生系统应用。

| 应用程序 | 功能 |
| :--- | :--- |
| Elvora Files | 文件管理 |
| Elvora Settings | 系统设置 |
| Elvora Terminal | 终端 |
| Elvora Notes | 笔记 |
| Elvora Photos | 照片管理 |
| Elvora Monitor | 系统资源监控 |
| Elvora Care | 设备维护 |
| Elvora Update | 系统更新 |
| Elvora Store | 应用商店 |
| Elvora Connect | 设备连接 |

---

## 技术架构

Elvora OS 基于成熟的 Linux 技术，并在其基础上构建独立的产品层。

| 技术 | 规划方案 |
| :--- | :--- |
| 系统基础 | Ubuntu 26.04 LTS |
| 内核 | Linux Kernel |
| 系统架构 | AMD64 / ARM64 |
| 显示协议 | Wayland |
| 合成器 | Elvora Compositor / Smithay |
| 主要开发语言 | Rust |
| 应用工具包 | GTK4 |
| 图形基础 | Mesa / DRM / KMS |
| 输入系统 | libinput |
| 音频系统 | PipeWire |
| 网络管理 | NetworkManager |
| 蓝牙 | BlueZ |
| 系统服务 | systemd |
| 进程间通信 | D-Bus |
| 文件系统 | Btrfs |
| 安全机制 | AppArmor / Polkit |
| 磁盘加密 | LUKS2 |
| 应用分发 | EAP / Flatpak |
| 自动化构建 | GitHub Actions |

### 系统分层

```text
┌──────────────────────────────────────┐
│          Elvora Ecosystem            │
│    Store · Connect · Applications    │
├──────────────────────────────────────┤
│       Elvora Application Layer       │
│       UI · SDK · EAP · Runtime       │
├──────────────────────────────────────┤
│       Elvora Desktop Environment     │
│     Shell · Dock · Spaces · Snap     │
├──────────────────────────────────────┤
│        Elvora Graphics Engine        │
│    Compositor · Glass · Flow         │
├──────────────────────────────────────┤
│         Elvora System Services       │
│   Hardware · Power · Update · Care   │
├──────────────────────────────────────┤
│              Linux Core              │
│      Kernel · systemd · Drivers      │
├──────────────────────────────────────┤
│               Hardware               │
│          AMD64 · ARM64 · GPU         │
└──────────────────────────────────────┘
```

---

## 硬件支持

Elvora OS 将重点关注中国品牌的现代笔记本电脑，同时支持其他主流计算设备。

### 优先适配品牌

| 品牌 | 目标产品系列 |
| :--- | :--- |
| Xiaomi 小米 | Xiaomi Book / Book Pro |
| Redmi 红米 | RedmiBook / RedmiBook Pro |
| HUAWEI 华为 | MateBook |
| HONOR 荣耀 | MagicBook |
| Lenovo 联想 | Yoga / ThinkBook / ThinkPad |
| Dell 戴尔 | XPS |
| ASUS 华硕 | Zenbook / ProArt |
| Microsoft 微软 | Surface |

### 处理器平台

| 平台 | 开发目标 |
| :--- | :--- |
| Intel Core / Core Ultra | 优先支持 |
| AMD Ryzen / Ryzen AI | 优先支持 |
| Qualcomm Snapdragon | ARM64 适配目标 |
| Huawei Kirin | 实验性研究 |
| Apple Silicon | 实验性研究 |

**注意：以上列表为计划适配目标，并不代表已经通过硬件兼容性认证。**

实际兼容性将根据设备型号、固件、驱动程序及真实硬件测试结果公布。

---

## 面向中国市场

Elvora OS 采用 China-first, but not China-only 的产品战略。

我们计划为中国用户提供：

- 针对中国品牌笔记本电脑的硬件优化。
- 简体中文与繁体中文本地化。
- 中文输入法支持。
- 区域化软件源与更新服务。
- 中国常用应用程序的兼容性研究。
- 本地化开发者文档。
- 面向中国开发者的应用生态。

### 当前语言

目前系统处于早期开发阶段，系统界面暂时仅使用英语。

中文及其他语言将在后续开发阶段逐步引入。

---

## 系统安全与隐私

安全与隐私是 Elvora OS 的基础设计原则。

计划中的安全机制包括：

- 安全启动。
- 全盘加密。
- 应用程序沙箱。
- 应用权限管理。
- 数字签名与完整性验证。
- 驱动程序来源验证。
- 系统快照与回滚。
- 安全恢复环境。
- 最小权限原则。
- 无强制遥测。

用户应始终拥有对设备、数据与隐私的控制权。

---

## 开发路线

Elvora OS 采用从 Part 0 到 Part 100 的阶段式开发模式。

| 阶段 | 开发内容 |
| :--- | :--- |
| Part 0–10 | 系统基础与构建架构 |
| Part 11–20 | Wayland 合成器 |
| Part 21–30 | Elvora Shell |
| Part 31–40 | Elvora UI、Glass 与 Flow |
| Part 41–50 | 硬件引擎与驱动程序 |
| Part 51–60 | 原生应用与系统集成 |
| Part 61–70 | 应用生态与开发工具 |
| Part 71–80 | 安装程序与系统安全 |
| Part 81–90 | 跨设备协同与中国市场适配 |
| Part 91–100 | 性能优化、稳定性与正式发布 |

### 当前开发阶段

```text
Part 0 — Project Foundation
```

当前重点：

- 系统架构设计。
- 项目基础设施。
- AMD64 与 ARM64 构建环境。
- 自动化测试。
- 依赖管理。
- 安全与许可策略。

开发路线可能根据实际测试结果和技术需求进行调整。

---

## 发布计划

| 版本 | 状态 |
| :--- | :--- |
| Developer Preview | 规划中 |
| Technical Preview | 规划中 |
| Alpha | 规划中 |
| Beta | 规划中 |
| Release Candidate | 规划中 |
| Elvora OS 1.0 | 规划中 |

目前尚未提供面向公众的稳定版本。

正式发布日期将在系统达到质量、安全性及硬件兼容性要求后公布。

---

## 许可与开源

Elvora OS 采用独立产品层与开源基础相结合的开发模式。

- Linux 内核及第三方开源组件遵循各自的许可证。
- 依法需要公开的源代码将按照适用许可证提供。
- Elvora 自主开发的产品组件将根据其独立许可政策进行分发。
- 第三方组件的版权与商标归其各自所有者所有。

本项目不隶属于 Ubuntu、Canonical、Apple、Huawei 或其他第三方公司。

---

## 项目状态

> [!IMPORTANT]
> Elvora OS 目前处于早期开发阶段。
>
> 本文档描述的是项目的发展方向与规划功能，而非已经完成的产品。
>
> 在正式发布之前，不建议将开发版本用于生产环境或重要设备。

---

<div align="center">

## E L V O R A

**为自然体验而生**

Designed to feel natural.

<br>

**Independent. Elegant. Intelligent.**

源于波兰 · 面向中国 · 服务全球

<br>

Copyright © 2026 Elvora OS Project.

</div>
