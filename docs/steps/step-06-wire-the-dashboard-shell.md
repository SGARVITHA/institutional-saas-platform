# Step 6: Wire the Shell to Real Roles (6b)

Goal: replace the DEV ONLY role switcher from step 4 with the real logged-in role, drive navigation from role, and give modules a slot system for widgets.

## 1. Role navigation (single config file)

`apps/web/src/shared/navigation.ts` holds one array. The sidebar renders only the items whose `roles` include the user's role.

| Role | Navigation |
|---|---|
| institution_admin | Home, People, Academic Structure, Modules, Analytics, Settings |
| hod | Home, Department, Faculty, Students, Analytics |
| faculty | Home, My Classes, Attendance, Leave, Events |
| student | Home, Attendance, Events, Clubs, Placements, Profile |
| placement_officer | Home, Drives, Companies, Applications, Analytics |
| platform_admin | Admin (separate area, step 8) |

Items for modules that do not exist yet render as a disabled "Coming soon" entry, or are hidden. Pick one and keep it consistent.

## 2. Role home routing

`/` redirects to the home page for the user's role. A role that opens another role's URL gets a clear 403 screen, not a blank page.

## 3. Widget slot contract (the interface teammates will plug into)

```ts
// apps/web/src/shared/widgets/registry.ts
type Role = 'institution_admin' | 'hod' | 'faculty' | 'student' | 'placement_officer';
interface WidgetDefinition {
  id: string;               // unique, e.g. "attendance.today"
  title: string;
  roles: Role[];            // who sees it
  slot: 'home';             // more slots later
  order: number;            // sort order within the slot
  size: 'compact' | 'wide';
  component: React.LazyExoticComponent<React.ComponentType>;
}
export function registerWidget(def: WidgetDefinition): void;
```

The home page renders every registered widget whose `roles` include the user's role, sorted by `order`, each wrapped in a card with its own loading, empty and error state, and an error boundary so one failing widget never breaks the page. A module adds a widget by calling `registerWidget` from its own folder. **No edits to the shell.**

The four static metric cards and charts from step 4 become widgets owned by you until the modules exist.

## 4. Antigravity prompt

```
Read AGENTS.md first and follow it strictly.

Task: implement docs/steps/step-06-wire-the-dashboard-shell.md.
1. Remove the DEV ONLY role switcher. Take the role from the AuthProvider.
2. Create shared/navigation.ts with the role navigation table and make the Sidebar render from it.
3. Make "/" redirect to the right role home. Show a 403 page when a role opens a route it should not.
4. Implement the widget registry exactly as specified, with an error boundary and loading/empty/error states per widget. Convert the existing static home cards into registered widgets.
5. Write tests: each role sees only its navigation items, and a widget registered for faculty never renders for a student.
First write an implementation plan and wait for my approval. Afterwards run lint, typecheck and tests and give me a walkthrough logged in as each demo role.
```

## Done when

- Logging in as each demo user shows only that role's navigation and home.
- A teammate can add a widget from their own folder without touching shell code. Prove it with a throwaway test widget.
- One widget that throws does not break the page.
