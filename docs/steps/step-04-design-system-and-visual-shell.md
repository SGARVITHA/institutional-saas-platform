# Step 4: Design System and Static Visual Shell

Goal: a React app with your tokens, a shared component set, the layout (sidebar, top bar, page frame) and a static home dashboard per role using **fake data**. No login yet.

## 1. What I changed from your UI prompt, and why

I measured contrast (WCAG AA needs 4.5:1 for normal text, 3:1 for large text and form borders).

| Your prompt | Used instead | Reason |
|---|---|---|
| Buttons and active nav `#B96E56` | `#A35A44` (terracotta-600) | Warm white on `#B96E56` is 3.56:1. On `#A35A44` it is 4.71:1 |
| `#B96E56` as an accent | Kept for icons, chart fills, decoration | Fine when no text sits on it |
| Secondary text `#77716A` | `#6F685F` | 4.01:1 on champagne cards vs 4.57:1 |
| Muted text `#A49B90` | Disabled or decorative only | 2.68:1 on ivory. Too faint for content |
| Input borders `#EAE4DA` | `#8A8277` | Form controls need 3:1. The light border is for cards only |
| Sage and gold as text | Never | 2.5:1 and 2.3:1. Fine for chart fills |

All of this is already in `docs/design/tokens.css`.

## 2. What to build, from your reference image

| Reference screen | Beta | Notes |
|---|---|---|
| Dashboard: 4 metric cards, performance chart, upcoming events, recent activity | **Yes** | Drop the Nexus Intelligence panel and the promo banner |
| Students > Profile | **Partly, later** | CGPA, skills and placement readiness are not in the beta data model. Build only name, department, batch, attendance, events |
| Analytics overview | **Yes** | Drop the "Predictive Analytics" tab and the AI insight text |
| Events and Activities | **Yes** | Image-led event card needs real photos or a neutral placeholder |
| Placements dashboard | **Yes** | Placement rate, trend bars, top recruiters as **text names** (do not scrape company logos) |
| Nexus Intelligence | **No, post-beta** | AI features are out of beta scope. Hide the nav item too |
| Institution switcher in the sidebar | **No** | One user belongs to one institution. Show the institution name only |

The product name in the reference is "CampusOps". I have not checked whether it is free to use. Treat it as a placeholder until you decide.

## 3. Components to build (all in `apps/web/src/shared/`)

Layout: AppShell, Sidebar (expanded 240px, collapsed 72px, drawer on mobile), Topbar (64px: search, notifications, avatar menu), PageHeader, Breadcrumb.
Inputs: Button (primary, secondary, ghost), TextInput, Select, SearchInput, Checkbox, FormField with validation message.
Display: Card, MetricCard (icon, value, label, trend, optional sparkline), Badge, Avatar, Tabs, DataTable, ActivityRow, EventCard, EmptyState, Skeleton, Toast, Modal.
Charts (use Recharts or similar): LineArea, Bar, Donut with the muted chart palette: olive, sage, terracotta-500, rose, gold, charcoal. Thin gridlines, small legends.

Every component needs hover, focus, disabled, loading and error states where they apply.

## 4. Typography scale

Cormorant Garamond for hero and page titles only: 56/60, 40/44, 32/36. DM Sans for everything else: body 14/20, small 12/16, section title 16/24 medium, metric number 28/32 with tabular numerals. Inputs 16px on mobile. Check that DM Sans actually renders tabular figures; if not, drop the claim and keep the layout stable with fixed-width containers.

## 5. Workflow

**A. Stitch (design)**
1. Create a Stitch project. Upload your reference image.
2. Paste the **Stitch prompt** below. Generate the design system first and read it.
3. Compare Stitch's colours to `tokens.css`. Where they differ, tokens.css wins.
4. Iterate **one change at a time** (navbar first, then fonts, then colours).
5. Export the design system as `DESIGN.md` and save it to `docs/design/DESIGN.md`. Save screenshots to `docs/design/screens/`.

**B. Antigravity (build)**
1. Put `AGENTS.md` in the repo root and `tokens.css` in `docs/design/`.
2. Open the repo in Antigravity. Use planning mode and read the `implementation_plan` it produces before approving it.
3. Paste the **Antigravity prompt**. Run `npm run dev`, then check the result against your screenshots.

## 6. Stitch prompt (paste into Stitch with the reference image attached)

```
Design a responsive web application UI called "CampusOps" for an institutional management platform used by colleges. Use the attached reference image as the strict visual direction.

Style: premium editorial and architectural minimalism. Light ivory workspace (#FFFCF7), cards in #FFFDF9 with thin #EAE4DA borders and soft warm shadows, 12px card radius, 8px control radius. Compact charcoal sidebar (#211F1D) with outline icons, warm-white labels (#F9F5EE), and a terracotta (#A35A44) active item. Primary buttons terracotta (#A35A44) with warm white text. Charts muted: olive #777D58, sage #A1A38A, terracotta #B96E56, rose #C98D7B, gold #C8A46A, charcoal. Text colours: #302A27 primary, #6F685F secondary.
Typography: Cormorant Garamond for page titles only; DM Sans for everything else with tabular numerals for numbers.
Accessibility: all text at least 4.5:1 contrast; never use sage, gold or light grey for readable text; form borders #8A8277.

First generate the design system (colours, type scale, spacing in 4px steps, buttons, inputs, cards, tables, tabs, badges, charts). Then generate these screens for desktop, and a mobile version of the home screen:
1. Institution Admin home: greeting, 4 metric cards (Total Students, Faculty Members, Attendance, Placement Rate) each with a small trend and mini line chart; Institution Performance line/area chart; Upcoming Events list; Recent Activity list.
2. Student home: attendance percentage with shortage warning, upcoming events, open placement drives, club notices.
3. Faculty home: today's classes with a one-tap Mark Attendance button, pending leave approvals, upcoming events.
4. Analytics overview: attendance trend by department line chart with department filter and a "This Semester" selector.
5. Events and Activities: tabs (All, Technical, Cultural, Sports), one large featured event card with a date block, a list of smaller events.
6. Placements dashboard: placement rate with trend, top recruiters as plain text names, yearly placement bar chart.

Do not include any AI, "intelligence" or predictive features, institution switchers, fake testimonials or company logos. Use realistic but obviously synthetic data (Demo Student, Demo Faculty).
```

## 7. Antigravity prompt (paste after attaching your Stitch export or screenshots)

```
Read AGENTS.md and docs/design/tokens.css first. Follow them strictly.

Task: create the web app in apps/web (Vite, React, TypeScript, React Router, Tailwind CSS v4) and build the design system and a static visual shell. No login, no API calls yet. Use fake data from apps/web/src/shared/fakeData.ts.

1. Set up the project with npm workspaces, ESLint and Prettier, and import docs/design/tokens.css as the only source of colours, fonts, radii and shadows. Load Cormorant Garamond and DM Sans.
2. Build the shared components listed in docs/steps/step-04-design-system-and-visual-shell.md section 3, in apps/web/src/shared/components/. Each one has hover, focus-visible, disabled, loading and error states where relevant.
3. Build AppShell with a collapsible Sidebar (drawer below the lg breakpoint) and a Topbar, matching the Stitch screens in docs/design/screens/.
4. Build a static home page for each role (institution_admin, hod, faculty, student, placement_officer) under apps/web/src/modules/dashboard/, using a temporary role switcher in the Topbar that is clearly marked DEV ONLY and easy to delete.
5. Add a /design page that shows every component in every state.

Constraints: no hard-coded colours, no AI or "intelligence" features, no company logos, readable text meets 4.5:1 contrast. First write an implementation plan and wait for my approval. When done, run lint, typecheck and the build, run an accessibility check on /design, and produce a walkthrough.
```

## Done when

- `/design` shows every component in every state, all using tokens only.
- Each of the five role homes renders on desktop, tablet and phone without horizontal scroll.
- Keyboard navigation works across the shell and focus is always visible.
- No readable text fails 4.5:1.
