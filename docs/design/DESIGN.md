---
name: "CampusOps Editorial System"
description: "Warm editorial and architectural minimalism design system for CampusOps institutional management."
---

## Overview

CampusOps is an institutional management platform for colleges designed around **premium editorial and architectural minimalism**. The interface pairs a warm light-ivory workspace (`#FFFCF7`) and crisp `#FFFDF9` cards with a grounded charcoal navigation rail (`#211F1D`) and terracotta (`#A35A44`) primary actions. The tone is calm, authoritative, and legible—free of decorative clutter, AI buzzwords, or artificial visual noise.

## Colors

The palette is anchored in warm architectural neutrals, terracotta accents, and muted botanical chart hues.

- **Workspace & Surfaces:** Light ivory (`#FFFCF7`) serves as the main canvas, with elevated cards in `#FFFDF9` framed by thin `#EAE4DA` borders and subtle warm shadows.
- **Navigation Rail:** A compact charcoal sidebar (`#211F1D`) with warm-white (`#F9F5EE`) labels and outline icons, highlighting the active destination in terracotta (`#A35A44`).
- **Typography & Accessibility:** Primary copy uses deep espresso (`#302A27`) and secondary copy uses warm taupe (`#6F685F`). All readable text meets or exceeds WCAG AA 4.5:1 contrast. **Never** use sage (`#A1A38A`), gold (`#C8A46A`), or light grey for readable text—reserve them strictly for chart series and non-text graphical accents. Form controls use `#8A8277` borders for clear 3:1+ UI boundary contrast.

```yaml
colors:
  primary: "#A35A44"
  on-primary: "#F9F5EE"
  primary-hover: "#8C4A36"
  primary-container: "#FFEDE8"
  on-primary-container: "#561F0D"

  surface: "#FFFCF7"
  on-surface: "#302A27"
  on-surface-muted: "#6F685F"
  surface-card: "#FFFDF9"
  on-surface-card: "#302A27"
  surface-subtle: "#F5EFE6"
  on-surface-subtle: "#302A27"

  sidebar: "#211F1D"
  on-sidebar: "#F9F5EE"
  sidebar-hover: "#32302E"

  border: "#EAE4DA"
  form-border: "#8A8277"

  tint-terracotta: "#FBF2EC"
  tint-olive: "#F3F5EC"
  tint-gold: "#FBF6E9"
  tint-rose: "#FBF0ED"

  chart-olive: "#777D58"
  chart-sage: "#A1A38A"
  chart-terracotta: "#B96E56"
  chart-rose: "#C98D7B"
  chart-gold: "#C8A46A"
  chart-charcoal: "#211F1D"

  success: "#444A29"
  on-success: "#FFFFFF"
  success-container: "#EFF5C8"
  on-success-container: "#191E03"

  warning: "#765A27"
  on-warning: "#FFFFFF"
  warning-container: "#FFEED9"
  on-warning-container: "#281900"

  error: "#93000A"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#410002"
```

## Typography

**Cormorant Garamond** is used exclusively for page titles (`headline-lg` and `headline-lg-mobile`) to give each view an editorial header. **DM Sans** is used for every other interface element—section headings, metrics, tables, navigation, controls, and body copy—with `tabular-nums` applied to all numerical figures, percentages, and dates.

```yaml
typography:
  headline-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.4px
  headline-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "DM Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "DM Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  metric-lg:
    fontFamily: "DM Sans"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
    fontFeature: '"tnum"'
  body-md:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "DM Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  label-lg:
    fontFamily: "DM Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label-md:
    fontFamily: "DM Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
  label-sm:
    fontFamily: "DM Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop views use a persistent compact charcoal sidebar (`220px` wide) paired with a fluid main workspace (`#FFFCF7`) padded at `32px` horizontally and `24px` vertically, with a `max-w-[1280px]` content grid. Mobile views collapse the sidebar into a clean top bar with a slide-over drawer trigger and stack cards into a single column with `16px` page padding. All spacing strictly follows `4px` increments.

```yaml
spacing:
  step-1: 4px
  step-2: 8px
  step-3: 12px
  step-4: 16px
  step-5: 20px
  step-6: 24px
  step-8: 32px
  step-10: 40px
  step-12: 48px
```

## Elevation & Depth

Hierarchy is established primarily through surface tonal contrast (`#FFFCF7` canvas vs. `#FFFDF9` cards), `1px` warm borders (`#EAE4DA`), and soft warm ambient shadows (`0 2px 10px -2px rgba(48, 42, 39, 0.04), 0 1px 3px 0 rgba(48, 42, 39, 0.02)`). Never use heavy drop shadows, glassmorphism, or backdrop blur.

## Shapes

Cards and large containers use a `12px` radius (`rounded-md`). Interactive controls—buttons, inputs, selects, tabs, and badges—use an `8px` radius (`rounded` / `DEFAULT`). Pills and status dots use `9999px` (`rounded-full`).

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and understated—limited to color, opacity, and subtle transform changes (`150ms ease-out` for hover/focus states, `200ms cubic-bezier(0.2, 0, 0, 1)` for tab switches and drawers). Never animate layout geometry.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, institutional, and calm. No AI hype, predictive claims, or promotional fluff.
- **Capitalisation:** Title Case for page titles and navigation items; Sentence case for descriptions, table cells, and notices.
- **Synthetic Data:** Use clearly synthetic placeholder identities (`Demo Student`, `Demo Faculty`, `CampusOps Admin`) and realistic academic metrics with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chart** → `@components/chart.html` — `chart-default`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`

## Do's and Don'ts

- **Do** use Cormorant Garamond exclusively for page titles (`headline-lg` / `headline-lg-mobile`), and DM Sans for all other text.
- **Do** apply `tabular-nums` to all metrics, percentages, counts, and dates.
- **Do** use `#8A8277` (`border-form-border`) on form inputs, selects, and checkboxes.
- **Don't** use sage (`#A1A38A`), gold (`#C8A46A`), or light grey for readable text.
- **Don't** include AI, "intelligence", predictive analytics, institution switchers, fake testimonials, or company logos.
