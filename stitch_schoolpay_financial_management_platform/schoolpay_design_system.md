---
name: "SchoolPay Commercial SaaS"
description: "A precision-driven, desktop-first responsive school meal payment and student administration design system with a deep navy navigation rail, crisp neutral surfaces, and high-clarity financial status tokens."
---

## Overview

SchoolPay is a commercial-grade school meal payment management and student administration platform designed for a single authorized school administrator. The interface replaces manual notebooks and spreadsheets with high-legibility financial tables, structured analytics, and unambiguous payment status indicators.

The design language pairs a **Corporate / Modern** foundation with **subtle Glassmorphism** on floating status panels (such as the live date/time bar). A deep navy sidebar anchors the workspace on the left, while the main content area stays airy and bright on a clean neutral-white canvas.

## Colors

The palette is anchored by a deep professional blue (`#0037B0` / `#1D4ED8`) for primary actions, paired with a dedicated deep navy sidebar (`#0B1636`) and semantic status tokens for financial clarity: green (`success`) for PAID, amber (`warning`) for PARTIAL / DEBT, and red (`error`) for UNPAID.

- **Primary & Primary Container:** Drives active buttons, language switcher active state, and key focus indicators.
- **Sidebar Tokens:** Deep navy surface (`#0B1636`) with crisp white and muted slate-blue navigation text, and a luminous blue active pill (`#1D4ED8`).
- **Status Tokens:** Semantic green, amber, and red with high-contrast container tints for badges and table indicators.

```yaml
colors:
  sidebar: "#0B1636"
  on-sidebar: "#F0F4FF"
  sidebar-muted: "#94A3B8"
  sidebar-hover: "#16244F"
  sidebar-active: "#1D4ED8"
  on-sidebar-active: "#FFFFFF"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#FFFFFF"
    secondary: "#4D5B94"
    on-secondary: "#FFFFFF"
    secondary-container: "#DCE1FF"
    on-secondary-container: "#1D2C63"
    tertiary: "#7F2500"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFDBCF"
    on-tertiary-container: "#5C1900"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8FAFC"
    on-background: "#1A1B23"
    surface: "#F8FAFC"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F5F9"
    surface-container: "#E8EEF5"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#E2E8F0"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#CBD5E1"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#B7C4FF"
    shadow: "#0F172A"
    scrim: "#0F172A"
  dark:
    primary: "#B7C4FF"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#FFFFFF"
    secondary: "#B7C4FF"
    on-secondary: "#1D2C63"
    secondary-container: "#35437B"
    on-secondary-container: "#DCE1FF"
    tertiary: "#FFB59C"
    on-tertiary: "#5C1900"
    tertiary-container: "#832700"
    on-tertiary-container: "#FFDBCF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0B1120"
    on-background: "#E2E8F0"
    surface: "#0F172A"
    surface-dim: "#0B1120"
    surface-bright: "#1E293B"
    surface-container-lowest: "#0B1120"
    surface-container-low: "#1E293B"
    surface-container: "#26334A"
    surface-container-high: "#334155"
    surface-container-highest: "#475569"
    on-surface: "#F1F5F9"
    surface-variant: "#334155"
    on-surface-variant: "#CBD5E1"
    outline: "#94A3B8"
    outline-variant: "#334155"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#1D4ED8"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

SchoolPay pairs **Red Hat Text** for clean geometric headings and KPI figures with **Radio Canada Big** for high-legibility body copy, table cells, and form labels, and **Source Code Pro** for currency amounts, dates, and reference IDs. Both Uzbek Latin (`UZ`) and Uzbek Cyrillic (`ЎЗ`) characters are supported cleanly.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Red Hat Text"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Radio Canada Big"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Radio Canada Big"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Radio Canada Big"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Radio Canada Big"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

SchoolPay uses a **Desktop-First Responsive App Shell** with a fixed `260px`–`280px` left navy sidebar on desktop (`lg:` and above), collapsible on tablet, and accessible via a slide-over drawer on mobile (`< 1024px`). The main workspace uses a 12-column fluid grid with consistent `8px` base rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Cards and data tables sit on `surface-container-lowest` (`#FFFFFF` in light mode) with subtle `1px` `outline-variant` borders and soft ambient shadows (`0 1px 3px rgba(15, 23, 42, 0.05), 0 4px 12px rgba(15, 23, 42, 0.03)`). The live date/time information bar below the header uses a translucent glassmorphism surface (`bg-light-surface-bright/80 backdrop-blur-md`) with a crisp hairline border.

## Shapes

Rounded corners are clean and measured across the interface: `8px` (`DEFAULT`) for buttons and inputs, `12px` (`md`) for cards, table wrappers, and sidebar active items, and `9999px` (`full`) for status badges and avatars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Hover states, active sidebar switches, and language toggle transitions complete in `150ms`, while modals and drawers enter in `220ms` with a smooth deceleration curve.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is direct, administrative, and accurate. All financial amounts are formatted in **UZS** with space-separated thousands (e.g., `150 000 UZS`) and `tabular-nums`. Dates follow `DD/MM/YYYY`. Statuses use clear uppercase badges (`PAID`, `PARTIAL`, `UNPAID` in English/UZ/ЎЗ depending on active language). Every screen supports live toggling between Uzbek Latin (`UZ`) and Uzbek Cyrillic (`ЎЗ`) via the header switcher.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
