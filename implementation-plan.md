# Daylight Leave Planner: Implementation Plan

Version 0.3 · 7 Dec 2026 · companion to `specification.md` v0.3

Phases follow the Agents.md workflow: inspect, schema first, lifecycle decision before UI, seed through `payload-content`, verify with `figma make verify-deploy`. Work can start on the **[proposed]** defaults in the spec; the only open questions that would change the schema are spec Q1 (coverage ring number, a one-function change) and Q2 (public holidays, which adds one collection). Everything else only affects UI.

Skills to load: `payload-framework` (always), `payload-data-modeling` (phase 1), `payload-auth` (phase 2), `nextjs-docs` (phases 3–7), `payload-content` (phase 8).

---

## Tech stack

Taken from the Figma Make template described in Agents.md. Exact versions are whatever the template's `package.json` and `.mise.toml` pin; phase 0 confirms them. No new dependencies are planned; anything marked **[optional]** is added only if the template lacks it, and only with `pnpm install`.

| Layer | Choice | How it's used here |
|---|---|---|
| Language | TypeScript | Everywhere; Payload generates `src/payload-types.ts` automatically |
| Framework | Next.js App Router | Pages in `src/app/(frontend)/`; protected `(app)` route group; Server Components by default |
| UI library | React 19 | Client Components only for interactive parts (grid rows, Mark-as control, menus, forms); `useTransition` + `router.refresh()` for writes |
| Server logic | Next.js Server Actions + one route handler | Actions for marking leave and settings; route handler for CSV export |
| Backend / data / admin | Payload CMS (4.x, per Agents.md) via `@payloadcms/figma` | Collections `users`, `leave-entries`, global `leave-settings`; access rules and hooks; `/admin` for managing people. Queried with `getPayload({ config })` and the Local API (`overrideAccess: false`) |
| Config | `buildFigmaConfig()` in `src/payload.config.ts` | Unchanged; no `db`, `secret`, adapters or migrations |
| Database, file storage, hosting | Figma Cloud (platform-provided) | Nothing to set up; deploy via `.figma/make/deploy` |
| App login (now) | Payload built-in auth on `users`, username + password | Wrapped in `src/lib/auth/` so it can be swapped |
| App login (later) | LDAP | Replaces the `src/lib/auth/` adapter with a server-side LDAP bind (e.g. `ldapts` **[optional, later]**), mapped to `users` by username. Directory URL and bind credentials go in Make environment variables, server-only |
| CMS editor login | Existing `admins` collection (Figma SSO) | Untouched |
| Styling | Tailwind CSS v4 | Utilities in JSX; design tokens as `@theme` variables in `src/app/(frontend)/styles.css`; Make Kit / design-system package takes precedence if installed |
| Images | `next/image` with the template's `figma-image-loader.ts` | Avatars from the `media` upload collection via `media.url` |
| Icons | Inline SVG components, or `lucide-react` **[optional]** | Sidebar, stat cards, export button |
| Dates | Native `Date` / `Intl.DateTimeFormat` with `YYYY-MM-DD` strings | No date library unless the template already has one |
| CSV export | Small in-house serializer | Escaping and formula-injection guard; no dependency |
| Seed data | Payload data tooling via the `payload-content` skill | No seed scripts or raw DB access |
| Testing | The template's test runner if present; otherwise typecheck + manual role checks | Unit tests for `dates.ts` and `calc.ts` |
| Tooling | pnpm, Node.js via `.mise.toml` | Dev server always running on `$PORT` |
| Verification | `figma make verify-deploy` | Route table check and production smoke tests (phase 9) |

## Phase 0: Inspect (no edits)
- Read `src/payload.config.ts`, `src/collections/`, `src/lib/payload.ts`, `src/app/(frontend)/`, `package.json`. Confirm `buildFigmaConfig()`, existing `admins` + `media`, Tailwind v4 setup, any Make Kit / design-system package.
- **Done when:** schema-affecting defaults are recorded in the spec.

## Phase 1: Schema, access and hooks (greenfield, additive)
- `src/collections/Users.ts`: auth with `loginWithUsername`; fields `name`, `jobTitle`, `role` (member/manager/admin), `manager` (self-relationship), `directReports` (join), `managerChain` (server-computed hasMany list of everyone above the person), `annualEntitlement`, `avatar` (→ media), `avatarTint`, `preferredMarkMode`, `active`.
- `src/collections/LeaveEntries.ts`: `user`, `date`, `portion`, server-computed `days`, `leaveYear` and `bookedBy`.
- `src/globals/LeaveSettings.ts`: `coverageThresholdPercent` (40), `defaultAnnualEntitlement` (20), `leaveYearStartMonth`, `workingDays`.
- `src/access/`: `isAppAdmin`, `isCmsAdmin`, `isSelf`, `selfOrBelow` (returns a `where` constraint such as `managerChain contains me`, so lists are filtered in the database, not after). The same constraint governs read **and** write on `leave-entries`, so managers can edit anyone below them and admins anyone.
- Field-level access: `role`, `manager`, `active` writable only by admins; `managerChain`, `leave-entries.days`, `leaveYear`, `bookedBy` server-owned; `leave-entries.user` set on create only.
- Hooks:
  - `users.beforeValidate`: lowercase and validate `username` (matches the future LDAP ID); reject self-manager and reporting cycles.
  - `users.beforeChange` / `afterChange`: compute `managerChain`; when `manager` changes, recompute the chains of everyone below (batched).
  - `leave-entries.beforeValidate`: members: force `user = req.user`; managers: reject a `user` not in their tree; set `bookedBy = req.user`; normalise `date`; compute `days`, `leaveYear`.
  - `leave-entries.beforeChange`: weekdays only; one entry per user/day; AM + PM → Full (upsert the existing entry). No balance check.
- Admin sidebar groups: "People" (Users), "Leave" (Leave entries, Leave settings).
- Register in the existing `collections` / `globals` arrays; keep `admins` and `media`; let Payload regenerate `payload-types.ts`.
- **Lifecycle decision (before UI):** all signed-in routes are dynamic per request with no shared cache; writes refresh via `router.refresh()`. `/login` and `/help` static. No revalidation hooks needed because no page is static/ISR over this data.
- **Done when:** in `/admin`, a weekend entry and a duplicate day are rejected; AM then PM on the same day ends as one Full entry; a member cannot read another member's entries through the API; a manager can read and write entries of a report's report but not of someone outside their tree; moving a person to a new manager changes who can see them immediately.

## Phase 2: App login (username + password, LDAP-ready)
- Load `payload-auth`. Use Payload's built-in username/password auth on `users`; no custom password or session code. `admins` untouched.
- `src/lib/auth/` adapter: `signIn(username, password)`, `signOut()`, `getCurrentUser()`. Pages and actions call only this, so LDAP later replaces one module.
- `/login` page (static shell + client form, structured errors), sign-out in the account menu, inactive-account message.
- Protected `(app)` route group layout: redirect to `/login?next=…` when signed out.
- **Done when:** seeded member, manager and admin accounts can sign in and out in preview; signed-out visits redirect.

## Phase 3: Domain logic (pure functions)
- `src/lib/leave/dates.ts`: Monday-of-week, `start` parsing, 10 working days, range labels across months/years.
- `src/lib/leave/calc.ts`: `bookedInView`, `daysTakenThisYear`, `daysLeft` (may be negative), `availablePercentByDay`, `isGoodDay` (> threshold), `coverageSummary` (status, at-risk day count, lowest %).
- `src/lib/leave/queries.ts`: `getVisiblePeople(user, filter)`, `getPlannerData({ user, start, people })`, `getOverviewData(user)`, `getTeamData(user)` (flat or tree), `getEditablePeople(user)`. All via `getPayload({ config })` with `overrideAccess: false` and `user`. No coverage is computed for members.
- Unit tests if a runner is present; otherwise typecheck and report that.
- **Done when:** seed data gives 3.5 booked in view for Alex, and 67% lowest availability / "Good" for Mar 10–21, 2025.

## Phase 4: Server Actions
- `leave-planner/actions.ts` → `setLeave({ personId, date, portion | null })`. The viewer may set their own leave; managers anyone below them; admins anyone. Access is checked again by the collection, not only in the action.
- `settings/actions.ts` → `updateProfile`, `changePassword`, `updatePreferences`, `updateLeaveSettings` (admin).
- Each: allowlist and validate input, user from session, Local API with `overrideAccess: false`, **no `revalidatePath`**, return serializable `{ ok, data? , error? }`. Clients call `router.refresh()` after success.
- **Done when:** invalid input returns readable field errors, a member cannot change their own `role` or `manager` via a crafted request, and a manager cannot set leave for someone outside their tree.

## Phase 5: Shared UI and Leave planner
- Tokens in `styles.css` `@theme` (Figma values when available, spec Q7).
- Shell: `AppSidebar`, `NavLink` (client, active state), `AccountMenu` (client).
- Planner: `PageHeader` + Export link, `StatCard` ×3 (×2 for members, no coverage card), `CoverageRing` (SVG), `RangeNavigator` (links), `PeopleFilter` (managers and admins), `MarkAsControl` (client radio group), `LeaveGrid` (server) with an editable `LeaveRow` (client: `useTransition`, optimistic chips, toast on error) used for your row and, for managers and admins, every team row; read-only rendering otherwise; "Booked by" marker on chips set by someone else; member note instead of team section; `Legend` footer with role-specific hint.
- `loading.tsx`, `error.tsx`, empty states.
- **Done when:** the planner matches the design at desktop width for a manager, a manager can mark leave on a report's row, the member variant has no team section or coverage card, and keyboard marking works.

## Phase 6: Other screens
- `/overview`: stat cards, upcoming leave, out today/this week and coverage-this-week bars (managers/admins).
- `/team` + `/team/[username]`: role-filtered table (managers: flat or tree of everyone below); detail page uses `findByField('users', 'username', …)` from `src/lib/payload.ts` with access applied, `notFound()` when not visible.
- `/help`: static FAQ (accordion via `<details>`, no client JS needed).
- `/settings`: profile, password, preferences, admin-only leave settings.
- **Done when:** each route renders for member, manager and admin with the right data and no runtime errors.

## Phase 7: Export
- `leave-planner/export/route.ts`: auth check, visible people only, current range, CSV with escaping (including formula-injection guard), attachment filename.
- **Done when:** member export has only their rows, manager export has self + everyone below (or the filtered sub-team), admin export follows the People filter.

## Phase 8: Seed data (via `payload-content`)
- Confirm the tooling can see the new schema, then seed:
  - `leave-settings` (40%, 20 days, January).
  - Users with LDAP-style usernames (`alex.morgan`, `maya.chen`, `ethan.reid`, `priya.kapoor`, `leo.martins`): Alex is the manager of the other four. To test the deeper tree, Priya is also a manager with one report of her own (e.g. `sam.lee`), plus a director above Alex (e.g. `jordan.blake`), one admin, and one member outside Alex's tree. Demo passwords are set through the tooling and shared with Abhay outside docs/chat files.
  - Leave entries from spec 4.2 for Mar 10–21 2025, plus 2 more days for Alex earlier in 2025 so "14.5 days left" holds, plus a few around the current date so the default view isn't empty.
- If the tooling can't reach the schema, report it and keep the frontend wired to Payload (no static fallback arrays).

## Phase 9: Verify production delivery
Kept open until all of these pass:
- Preview every route as member, manager and admin; fix runtime/build errors.
- Fastest typecheck/build.
- `figma make verify-deploy`: check the route table (`/login`, `/help` static; signed-in routes `ƒ` as agreed in spec Q10) and visit every generated public route.
- In production: mark a unique day, confirm it appears on a fresh request; edit an entry in `/admin`, confirm it appears; confirm a member cannot see a colleague's leave via page or export; confirm the director sees Alex's whole tree and Alex does not see the director's leave.
- Agents.md checklist: schema registered, types auto-generated, queries hit Payload, seeded through tooling, pages under `(frontend)`, `(payload)` untouched.

## Rough sizing
| Phase | Effort |
|---|---|
| 0 Inspect | 0.25 day |
| 1 Schema, access, hooks (incl. manager chain) | 1.5 days |
| 2 Login + adapter | 0.5–1 day |
| 3 Domain logic | 0.5 day |
| 4 Server Actions | 0.5 day |
| 5 Shell + planner (editable team rows) | 2.5 days |
| 6 Overview, Team, Help, Settings | 2 days |
| 7 Export | 0.5 day |
| 8 Seed | 0.25 day |
| 9 Verify | 0.5–1 day |
| **Total** | **about 9–10 days** of focused work |

v0.3 adds about a day over v0.2: the full reporting tree (manager chain upkeep) and letting managers and admins edit other people's rows.

## Risks
- **Visibility leaks** are the main risk with three roles and a reporting tree: enforced in collection access (not UI), and tested per role and per tree level in phase 9.
- **Stale manager chains** if a reorg update fails halfway: chain recompute runs in the same transaction where possible, and an admin-only "rebuild chains" job is available as a fallback.
- **No designs** for four screens (spec Q3): they'll follow the planner's style, but may need a revision pass once designs exist.
- **LDAP later:** the auth adapter keeps the change local, and usernames already match the LDAP IDs, so accounts won't need remapping.
