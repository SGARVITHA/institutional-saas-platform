# Step 9: Landing Page (Design Description, Workflow, Prompts)

Design it in Stitch once the design system from step 4 exists. Build the code after step 8, because the request-access form posts to the public endpoint from step 8.

## 1. Purpose and rules

One job: make an institution understand the product in a minute and request access. Beta rules: no pricing, no testimonials, no fake numbers, no company logos, no features that are not built, no AI claims, no compliance badges. Do not use the RMKEC name or logo without permission from the college. Photography must be your own (with permission) or from a source whose licence allows this use.

## 2. Page structure (top to bottom)

**A. Header (sticky, 64px).** Logo and name on the left. Links: Platform, Modules, How it works, Trust. Right: secondary button **Log in**, primary button **Request access**. Mobile: logo, Request access, menu button.

**B. Hero.** Asymmetric: text left (about 45%), large photograph right with soft blend into ivory, tree branches framing the top, as in your reference.
- Headline in Cormorant Garamond, two lines, italic emphasis on the last word in terracotta: "One workspace. / Every part of campus." (or your own line; avoid promises you cannot keep).
- Sub-copy, DM Sans, 18px, max 480px wide: "Attendance, events, student activities, faculty workflows and placements, together in one private workspace for your institution."
- Buttons: primary **Request access**, secondary **See how it works** (scrolls).
- Under a thin divider, three small facts, each with an outline icon: "7 modules" (update to the real count), "5 role-based views", "Private to your institution". Only true facts.

**C. The problem (one band).** Short heading "Campus work is scattered." Three columns of plain text with outline icons: spreadsheets for attendance, chat groups for events, separate tools for placements. One line below: "CampusOps brings them into one place." (use your final product name.)

**D. Role views (interactive).** Heading "A view for everyone who uses it." Tabs: Student, Faculty, HOD, Placement Officer, Admin. Each tab shows a static preview card built from the dashboard designs (mark it "Preview"), with a two-line description of what that person does there.

**E. Modules.** Grid of 7 cards (Institution operations, Attendance, Events, Student activities, Faculty workflow, Placements, Analytics). Each: outline icon, name, one sentence. Keep the grid asymmetric: two wider cards and five regular ones.

**F. How it works.** Four numbered steps in a row with thin connecting line: 1 Request access. 2 We set up your institution. 3 Upload your people from a CSV. 4 Everyone claims their account by email.

**G. Trust.** Heading "Private by design." Four short points, no badges: each institution's data is isolated from every other; people see only what their role allows; only people you invite, from your email domain, can join; important actions are recorded in an audit log.

**H. Request access (the conversion section).** Left: short heading and two lines of reassurance ("We reply within [your promise]"). Right: the form card.
Fields: Institution name (required), Your name (required), Work email (required), Your role (select: Principal or Dean, Administrator, Placement officer, Faculty, Student, Other), Approximate number of students (select ranges), Message (optional, 500 characters), a required consent checkbox with a link to the privacy notice, and a hidden honeypot field.
States to design: default, focus, field error, submitting (button disabled with spinner), success ("Thanks. We will contact you at the email you gave."), server error with retry.

**I. Footer.** Logo, links (Log in, Privacy notice, Contact email), copyright. Nothing else.

**Also needed:** a Privacy notice page (plain text is fine) before any real data is collected, a 404 page, and `/login` styled to match.

## 3. Visual specification

- Background ivory `#FFFCF7`. Sections alternate between ivory and surface-2 `#F8F4EC`. Champagne only as small tints. Charcoal only in the footer and the hero photo's overlay if needed.
- Grid: 12 columns, max width 1200px, 24px gutters, 96px vertical rhythm between sections on desktop, 64px on mobile.
- Type: hero 64/68 desktop, 40/44 mobile. Section titles 40/44 Cormorant Garamond. Body DM Sans 16 to 18.
- Buttons: terracotta-600, warm white text, 8px radius, 44px height on the landing page.
- Photography: one hero image, optionally one wide banner above the footer. Soft daylight, warm grade, 20px radius, consistent crop.
- Motion: fade and rise on scroll, 200ms at most, disabled for reduced-motion users. No parallax.
- Accessibility: all text at least 4.5:1, visible focus rings, labels tied to inputs, skip-to-content link, descriptive alt text, form errors announced to screen readers.
- Performance: hero image as AVIF or WebP under about 250 KB with responsive sizes, lazy-load everything below the fold, `font-display: swap`.
- Responsive: desktop two-column hero; tablet stacks the image above the text at reduced height; mobile single column, role tabs become a horizontal scroll list, form full width.

## 4. Workflow

1. **Stitch.** Same project as step 4 so the design system carries over. Paste the Stitch prompt below. Generate desktop first, then a mobile version of the hero and form. Change one thing per prompt.
2. **Check.** Compare to the tokens and the contrast rules. Reject any sage, gold or light grey text.
3. **Export.** Save screenshots to `docs/design/landing/`. Update `docs/design/DESIGN.md` if the system changed.
4. **Antigravity.** After step 8, paste the Antigravity prompt. Review the plan first.
5. **Verify.** Lighthouse (performance and accessibility), an axe check, keyboard-only pass, test the form with and without the honeypot, test on a real phone.

## 5. Stitch prompt

```
Using the existing CampusOps design system and the attached reference image, design the public landing page for a multi-tenant institutional management platform used by colleges. Premium editorial style, light ivory #FFFCF7, terracotta #A35A44 primary buttons with warm white text, Cormorant Garamond for headlines and DM Sans for everything else, readable text at least 4.5:1 contrast, no sage or gold text.

Desktop page, top to bottom:
1. Sticky header: logo and name left; links Platform, Modules, How it works, Trust; right a secondary "Log in" button and a primary "Request access" button.
2. Hero, asymmetric: left, a two-line serif headline "One workspace. Every part of campus." with the last word in italic terracotta, an 18px DM Sans sub-copy "Attendance, events, student activities, faculty workflows and placements, together in one private workspace for your institution.", a primary "Request access" and secondary "See how it works" button, then under a thin divider three small facts with outline icons: "7 modules", "5 role-based views", "Private to your institution". Right, a large realistic architectural campus photograph with warm daylight and tree branches framing the top, blending softly into the ivory background.
3. A band titled "Campus work is scattered." with three columns: spreadsheets for attendance, chat groups for events, separate tools for placements.
4. "A view for everyone who uses it": tabs Student, Faculty, HOD, Placement Officer, Admin, each showing a dashboard preview card labelled "Preview".
5. A modules grid of 7 cards in an asymmetric layout (two wide, five regular): Institution operations, Attendance, Events, Student activities, Faculty workflow, Placements, Analytics, each with an outline icon and one sentence.
6. "How it works": four numbered steps with a thin connecting line: Request access, We set up your institution, Upload your people from a CSV, Everyone claims their account by email.
7. "Private by design": four short points about isolated data, role-based access, invite-only joining from your email domain, and an audit log. No badges.
8. A request-access section with a form card: Institution name, Your name, Work email, Your role (select), Approximate number of students (select), Message (optional), a consent checkbox linking to the privacy notice, and a "Request access" button. Also show the field-error, submitting and success states.
9. A minimal footer: logo, Log in, Privacy notice, Contact.

Then create a mobile version of the header, hero and form. Do not include pricing, testimonials, company logos, statistics beyond the three facts, AI features or compliance badges.
```

## 6. Antigravity prompt

```
Read AGENTS.md and docs/design/tokens.css first and follow them strictly.

Task: build the public landing page as described in docs/steps/step-09-landing-page.md, matching the Stitch screenshots in docs/design/landing/.
- Put it in apps/web/src/modules/marketing/ as the "/" route, plus /privacy (plain text placeholder I will replace) and a 404 page. Use shared components and tokens only.
- Build every section A to I. The role-view tabs use static preview components, labelled "Preview".
- The request-access form validates with the Zod schema shared in packages/shared, includes a hidden honeypot field, shows the default, error, submitting, success and server-error states, and posts to POST /api/public/access-requests.
- Add the API handler in apps/api/src/modules/public/ if it does not exist: Zod validation, honeypot check, per-IP rate limiting, insert into access_requests using the admin client only through the existing adminClient.ts.
- Performance and accessibility: responsive AVIF/WebP hero with width/height set, lazy-loaded below-the-fold images, font-display swap, skip link, labelled inputs, announced errors, prefers-reduced-motion respected.
- Do not add pricing, testimonials, company logos, AI claims or compliance badges. Use a neutral placeholder image where a photograph is needed and list where each real photo goes.
First write an implementation plan and wait for my approval. Afterwards run lint, typecheck and tests, run Lighthouse and an axe check, and give me a walkthrough with desktop and mobile screenshots.
```

## Done when

- Lighthouse accessibility and performance are at least 90 on mobile (or you have a written reason for any miss).
- The form works with and without JavaScript errors, rejects bots using the honeypot, and shows every state.
- A submission appears in `/admin` Access requests.
- No unbuilt feature or unverifiable claim appears anywhere on the page.
