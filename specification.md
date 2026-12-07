# Daylight Leave Planner: Specification

Version 0.3 · 7 Dec 2026 · updated with Abhay's second round of answers
Source: "Plan time away" screenshot + project Agents.md (Next.js App Router, React 19, Payload via `@payloadcms/figma`, Tailwind v4, Figma Make).

> **About the source.** The screenshot is low resolution. Anything marked **[inferred]** was read from a blurry area or guessed. Anything marked **[proposed]** is my default where no design or answer exists yet. Remaining open questions are in section 13 (`Q1`…).

### Decisions so far (v0.3)
| Topic | Decision |
|---|---|
| Coverage | A day is **Good** when **more than 40%** of the team is available that day. |
| Approval | None. Marking a day books it immediately. |
| Login | **Username + password** for the demo. LDAP later, so auth is kept behind one adapter. |
| Half days | AM + PM on the same day by the same person becomes a Full day. |
| Balances | Not maintained. Balances may go below zero; no blocking. |
| Scope | Build Overview, Team, Help center and Settings as well as the Leave planner. |
| Visibility | Members see only their own leave. Managers see their own plus **everyone below them** in the reporting tree (direct and indirect reports). Admins see everyone. |
| Editing others | Managers can mark leave for anyone below them; admins for anyone. |
| Members and coverage | Members get **no** team coverage card. |
| Usernames | Match the future LDAP IDs (e.g. `alex.morgan`). |

---

## 1. Purpose and scope

A leave planner where a signed-in person can mark their own leave (full day, morning, afternoon) on a two-week working-day grid, see the leave of the people they are allowed to see, check team coverage, and export leave.

**v1 screens:** Login, Overview, Leave planner, Team, Help center, Settings. Only the Leave planner has a design; the others are **[proposed]** in section 4 using the same visual language (Q3).

## 2. Roles and visibility

App roles live on the `users` collection (`role` field). They are separate from the CMS `admins` collection, which stays for `/admin` editors only (Agents.md).

| Role | Sees leave of | Can edit leave of | Export |
|---|---|---|---|
| `member` | Self only | Self | Self |
| `manager` | Self + everyone below them (direct and indirect reports) | Self + everyone below them | Self + everyone below them |
| `admin` | Everyone | Everyone | Everyone |

"Team" for a manager = the manager + everyone below them. A manager with a deep tree gets a **People filter**: "All my reports" or "Direct reports of <name>" for any manager inside their tree. Admins get the same filter with "Everyone" at the top. Members have no team view and no coverage figure.

Every leave entry records who booked it (`bookedBy`), so it's visible when a manager or admin marked leave for someone else.

Visibility is enforced in Payload collection `access` (query constraints), not only in the UI. All user-facing Local API calls use `overrideAccess: false` with the signed-in `user`.

## 3. Routes

| Route | Purpose | Rendering |
|---|---|---|
| `/login` | Username + password sign-in | Static shell + client form |
| `/` | Redirect to `/overview` (signed in) or `/login` | Dynamic redirect |
| `/overview` | Personal dashboard | Dynamic per request |
| `/leave-planner?start=YYYY-MM-DD&people=…` | Main grid (the design) | Dynamic per request |
| `/leave-planner/export?start=…&end=…` | Download leave as CSV | Route handler, authenticated |
| `/team` | People list the viewer may see | Dynamic per request |
| `/team/[username]` | One person's leave summary (only if visible to viewer, else `notFound()`) | Dynamic per request |
| `/help` | Static help/FAQ | Static |
| `/settings` | Profile, password, preferences | Dynamic per request |

All signed-in routes sit in a protected `(app)` route group whose layout redirects signed-out visitors to `/login?next=…`.

## 4. Screens and components

### 4.1 App shell (`AppSidebar`), from the design
- Brand: dark navy/indigo square logo tile with white four-point sparkle + "Daylight".
- Primary nav: Overview (grid icon), Leave planner (calendar icon), Team (people icon). Active item bold with a darker icon.
- Secondary nav (bottom): Help center (question-circle), Settings (gear).
- Account block: initials avatar (black rounded square), name, and username/email under it **[inferred]**; "…" opens a menu with **Profile & settings** and **Sign out** **[proposed]**.

### 4.2 Leave planner (designed)

**Header:** breadcrumb "Workspace / Leave planner", H1 "Plan time away", subtitle "Mark your leave and see when your team is out." Right: **Export team leave** (download icon). For members the button reads **Export my leave** **[proposed]**.

**Stat cards** (three in a row):
| Card | Value | Secondary | Notes |
|---|---|---|---|
| Annual leave | "14.5 days left" | "of 20 days" | Balances aren't maintained, so this is informational: `entitlement − days taken this leave year`, may go negative and is shown in a warning tone when it does. **Keep or replace this card? (Q4)** |
| Booked in this view | "3.5 days" | "Mar 10–21" | Your leave in the visible range |
| Team coverage | "Good" / "At risk" | "More than 40% of the team available every day" | Managers and admins only; members don't see this card. Ring shows the **lowest daily availability %** in view **[proposed, Q1]** (section 7) |

For members the row has two cards (Annual leave, Booked in this view).

**Toolbar:** "‹  March 10 – 21, 2025  ›" with "2 working weeks" sub-label (moves by 14 days); for managers and admins, a People filter (section 2) **[proposed]**; right side "Mark as" segmented control `Full day | AM | PM` (default Full day).

**Grid:** header "Team member" + 10 weekday columns (weekday abbreviation over date). Rows:
- **You** row (avatar, "You", job title). Always editable.
- "TEAM SCHEDULE" section label, then one row per visible person (avatar tile with initials and a soft tint, name, job title, and for indirect reports a small "via <manager>" note **[proposed]**). For managers and admins these rows are **editable** with the same click rules as your own row. A chip booked by someone else shows a small marker and a tooltip "Booked by Alex Morgan" **[proposed]**.
- Members don't get the team section; instead a short note: "Your team's leave is visible to your manager." **[proposed]**
- Legend hint: "Click your row to mark leave" for members; "Click a row to mark leave" for managers and admins.
- Leave chips: `Full` (pale blue-grey) or `AM`/`PM` (pale warm) **[inferred colours]**.
- **Coverage strip [proposed]:** a slim row under the header that tints any day at or below 40% availability, so managers can spot the risky days. Not in the design; drop it if unwanted.

**Footer:** legend (Full day, Half day swatches, "Click your row to mark leave") and "Showing N team members".

Data visible in the screenshot (also used as seed data):
| Person | Title | Leave, Mar 10–21 2025 |
|---|---|---|
| Alex Morgan (You) | Senior Product Designer | Tue 11 Full, Wed 12 Full, Thu 13 PM, Tue 18 Full |
| Maya Chen | Product Designer | Tue 11 Full, Wed 12 Full |
| Ethan Reid | Frontend Engineer | Fri 14 half day **[inferred]**, Mon 17 Full |
| Priya Kapoor | Product Manager | Wed 19, Thu 20, Fri 21 Full |
| Leo Martins | Backend Engineer | Mon 10 AM |

Seeing teammates in the design implies Alex is a **manager** of the other five, so the seed makes Alex their manager.

### 4.3 Overview **[proposed]**
Same shell and header style ("Workspace / Overview", H1 "Good morning, Alex").
- Stat cards: days taken this leave year; next leave (date + portion); team coverage this week (managers/admins) or "Days booked this month" (members).
- **Upcoming leave** list: your next 5 booked days, grouped into ranges ("Mar 11–12 · 2 days").
- **Out today / this week** (managers and admins): avatars and names of people below them (or everyone, for admins) who are out, with portion.
- **Coverage this week** (managers and admins only): 5 small day bars showing % available, red at or below 40%.
- Shortcut button "Plan time away" → `/leave-planner`.
- Empty state: "No leave booked yet. Plan time away".

### 4.4 Team **[proposed]**
- Members: card with their manager's name and their own profile; no list of colleagues' leave.
- Managers: table of everyone below them, with a toggle between a flat list and a tree grouped by manager. Admins: table of everyone, filterable by manager and searchable by name.
- Columns: person (avatar, name, job title), manager, days taken this year, next leave, out today (badge).
- Row click → `/team/[username]`: profile header and that person's leave this year, with a link to open the planner filtered to them so the manager or admin can mark leave.
- Admin-only "Add person" is **not** in the app; people are created in `/admin` **[proposed, Q5]**.

### 4.5 Help center **[proposed]**
Static page: short FAQ accordion (How do I mark a half day? How is coverage calculated? Who can see my leave? How do I export? Why can my balance go negative?) and a contact line for the admin. Content in code, not Payload, since nothing needs editing in the CMS **[proposed, Q6]**.

### 4.6 Settings **[proposed]**
- **Profile:** name, job title, avatar (upload to `media`). Username shown read-only.
- **Password:** change password (current + new + confirm), using Payload auth. Hidden later when LDAP is enabled.
- **Preferences:** default "Mark as" mode (Full / AM / PM).
- **Admins only:** coverage threshold (default 40%), default annual entitlement (default 20), leave-year start month. Stored in the `leave-settings` global.

## 5. Design tokens observed
Approximate, from a compressed screenshot; replace with Figma values (Q7).

| Token | Observed | Use |
|---|---|---|
| `--color-bg` | #FFFFFF | Page and sidebar |
| `--color-text` | ~#111827 | Headings, names |
| `--color-text-muted` | ~#6B7280 | Titles, sub-labels, breadcrumb |
| `--color-brand` | dark navy/indigo ~#1E2A78 **[inferred]** | Logo tile, primary buttons |
| `--color-ring` | very dark green / near-black **[inferred]** | Coverage ring |
| `--color-ring-track` | light grey | Ring track |
| `--color-chip-full` | pale blue-grey ~#E8EEF8 **[inferred]** | Full-day chip |
| `--color-chip-half` | pale beige **[inferred]** | AM/PM chip |
| `--color-warn` | amber/gold | Booked icon; negative balance; at-risk days |
| `--color-avatar-*` | soft tints (peach, grey, …) | Initials tiles |
| Font | geometric sans, likely Inter **[inferred]** | All text |
| Type | H1 ~28px semibold; stat value ~20px; body 13–14px; labels 11–12px; section label 10–11px uppercase tracked | |
| Radius | ~6px avatars/chips; pill for segmented selection | |
| Shadow | subtle, on the selected segment only | |

Implemented as Tailwind v4 `@theme` variables in `src/app/(frontend)/styles.css`; components use utilities.

## 6. Data model (Payload)

Per Agents.md: domain collections, explicit `access` on all private data, server-owned fields protected with field-level access, keep the generated ID type, `buildFigmaConfig()` unchanged, no db/secret/adapter config. With no approvals and no balance tracking, the model is small.

### 6.1 `users` (auth, app accounts)
Auth configured as **username + password** (`auth.loginWithUsername`, email optional).

| Field | Type | Notes |
|---|---|---|
| `username` | (auth) unique | Same value as the person's future LDAP ID (e.g. `alex.morgan`); lowercase, validated against `^[a-z0-9._-]+$` **[proposed]**. Also used in `/team/[username]`. |
| `email` | (auth) optional | |
| `name` | text, required | |
| `jobTitle` | text | |
| `role` | select `member` / `manager` / `admin`, default `member` | Field-level create/update: app admins and CMS admins only |
| `manager` | relationship → `users`, optional, indexed | Who they report to; same field-level protection as `role`. Hook rejects self-reference and cycles. |
| `directReports` | join → `users.manager` | Read-only, for admin UI and queries |
| `managerChain` | relationship → `users`, hasMany, server-computed, indexed | All managers above this person (manager, their manager, …). Set in hooks; when someone's `manager` changes, the chains of everyone below them are recomputed. Lets "everyone below me" be one indexed query: `managerChain contains me`. |
| `annualEntitlement` | number, optional | Overrides the global default (20). Informational only. |
| `avatar` | upload → `media`, optional | Falls back to initials |
| `avatarTint` | select of palette keys | |
| `preferredMarkMode` | select `full` / `am` / `pm`, default `full` | Settings page |
| `active` | checkbox, default true | Inactive users can't log in and are hidden from grids |

Access:
- read: self; managers also everyone whose `managerChain` contains them; app admins and CMS admins everyone. (Members also get their manager's name via a narrow server query for the Team page.)
- create/delete: CMS admins and app admins.
- update: self (only `name`, `jobTitle`, `avatar`, `avatarTint`, `preferredMarkMode`, password); admins all fields.
- No public sign-up.

**LDAP later:** all sign-in goes through `src/lib/auth/` (`signIn`, `signOut`, `getCurrentUser`). Swapping to LDAP means replacing that adapter with an LDAP bind that maps to the same `users` record (matched by `username`), so the rest of the app doesn't change.

### 6.2 `leave-entries` (one document per person per day)
| Field | Type | Notes |
|---|---|---|
| `user` | relationship → `users`, required, indexed | Whose leave it is. Members: forced to `req.user`. Managers: must be self or someone below them (checked in hook). Admins: anyone. Not changeable after create. |
| `bookedBy` | relationship → `users`, server-computed | Who last created or changed it; set from `req.user` |
| `date` | date, day only (`YYYY-MM-DD`), required, indexed | |
| `portion` | select `full` / `am` / `pm`, required | |
| `days` | number, server-computed (1 or 0.5) | Field-level create/update denied |
| `leaveYear` | number, server-computed | |

No `status` field (no approval). `leaveType` and `note` left out of v1 (Q8).

Rules enforced in collection hooks:
- One entry per (`user`, `date`). Writing AM when PM exists (or the reverse) **updates the entry to `full`**. Writing the same portion again is a no-op at the collection level (the UI uses "remove" for toggle-off).
- `date` must be Mon–Fri (and not a public holiday if Q2 says so).
- No balance check (balances may go negative).
- Past dates: allowed **[proposed, Q8]**.

Access:
- read, create, update, delete: own entries; managers also entries of anyone below them (`user` in "people whose `managerChain` contains me"); admins all.
- Anonymous: none.

### 6.3 Global `leave-settings`
`coverageThresholdPercent` (default 40), `defaultAnnualEntitlement` (20), `leaveYearStartMonth` (January), `workingDays` (Mon–Fri). Read: signed-in users. Update: admins.

### 6.4 Removed since v0.1
`teams` (replaced by the manager reporting line), `leave-allowances` (balances not maintained), `status` on entries (no approval). `public-holidays` only if Q2 says yes.

## 7. Calculations

View = the 10 working days `D`. `out(p,d)` = 1 for full, 0.5 for AM or PM, else 0.

- **Booked in this view** = Σ `out(you, d)`. Screenshot: 3.5.
- **Days left** (informational) = `entitlement − Σ days in current leave year`. Can be negative.
- **Coverage group** `T` (managers and admins only):
  - manager: the people shown under the current People filter (default: the manager + everyone below them);
  - admin: the group chosen in the People filter;
  - members: not computed.
- **Available % on day d** = `(|T| − Σ_p out(p,d)) / |T| × 100`.
- **Day is Good** when available % **> 40** (strictly more than, per the answer). Otherwise **At risk**.
- **Card status:** "Good" if every day in view is Good, else "At risk · N days below 40%".
- **Ring number:** lowest daily available % in the view **[proposed]**. Screenshot check: on Tue 11 Alex and Maya are both out, so 4 of 6 = 67%. The design shows 80, so the "80" in the mock is likely a placeholder. Confirm or give the formula you want shown (Q1).

## 8. Interactions and states

### 8.1 Marking leave (your row, and team rows for managers/admins)
The same rules apply to any row the viewer may edit. The server re-checks that the viewer may edit that person; the UI only hides what isn't allowed.
1. Choose "Mark as" mode (starts at your saved preference).
2. Click an empty cell → creates an entry with that portion.
3. Click a cell with the same portion → removes it.
4. Click a cell with a different portion:
   - Full ← AM/PM: becomes Full when the selected mode is Full.
   - AM on a PM day (or PM on an AM day): becomes **Full** (the rule).
   - AM/PM on a Full day: becomes that half day (splits back) **[proposed]**.
5. Optimistic chip, then confirmation; revert + toast on error.

Server Action contract (Agents.md): called inside `useTransition`; validates and allowlists `{ personId, date, portion | null }`; viewer from session, `personId` checked against what the viewer may edit; Local API with `overrideAccess: false` and `user`; **no `revalidatePath`**; returns `{ ok: true, entry } | { ok: false, error: { code, message } }`; client calls `router.refresh()` on success.

Accessibility: your cells are buttons with labels ("Tuesday 11 March, not booked. Mark full day"); arrow-key movement; segmented control is a radio group; chips carry text; ring has an `aria-label`.

### 8.2 Navigation
`‹ ›` change `?start=` by ±14 days via links. Labels handle month and year changes ("March 24 – April 4, 2025"). Invalid `start` falls back to the current week's Monday.

### 8.3 States
Loading skeleton; error boundary with retry; empty group ("No one reports to you yet"); member view without team section; negative balance in warning tone; signed-out redirect; inactive account message on login; `notFound()` for a `/team/[username]` the viewer can't see (no hint that the person exists).

## 9. Export
- CSV for the current view range, containing only people the viewer may see (member: self; manager: the current People filter within their tree; admin: current People filter).
- Columns: `name, username, job_title, manager, date, weekday, portion, days, booked_by` **[proposed, Q9]**.
- Route handler, authenticated, Local API with `overrideAccess: false`; `Content-Disposition: attachment; filename="leave-2025-03-10_2025-03-21.csv"`; values escaped to prevent CSV formula injection.

## 10. Content lifecycle and caching
All signed-in pages show private, per-user data that users change themselves. They render **dynamically per request** with no shared cache; freshness after a write comes from `router.refresh()`. `/login` and `/help` stay static. `verify-deploy` will list the signed-in routes as `ƒ (Dynamic)`, which is expected because none of them is a static or ISR page. (Not confirmed by Abhay; flagged in Q10.)

## 11. Edge cases
- AM then PM on the same day → Full; two tabs racing on the same day → hook upserts, never duplicates.
- Manager changes: the `managerChain` of the moved person and everyone below them is recomputed in the same request, so visibility follows immediately. Large moves are batched.
- Manager with no reports sees only their own row (same as a member, plus the empty-state note).
- A manager moved out of a tree loses access to that tree's leave at once; entries they booked keep their `bookedBy`.
- Two managers in the same chain editing the same person's day: last write wins, `bookedBy` shows who.
- A person's manager is inactive or missing: they still see and edit their own leave.
- Reporting cycles (A manages B manages A) rejected by hook.
- Leave across a leave-year boundary: each day counts in its own year.
- Dates are calendar dates (`YYYY-MM-DD`), never shifted by browser time zone.
- Inactive users hidden from grids; their entries are kept.
- Large admin "Everyone" view: grid scrolls with sticky header and name column; People filter keeps it manageable.

## 12. Non-goals for v1
Approval workflow, balance enforcement, LDAP (adapter seam only), email notifications, leave types other than annual, mobile-specific layout (unless Q11 says otherwise).

## 13. Open questions (still unanswered)
Blocking the data model:
1. **Coverage ring number:** Is "lowest daily availability % in the two weeks shown" the right number for the ring (the mock shows 80, but its data gives 67)?
2. **Public holidays:** Should public holidays be blocked, and if so, for which country or region?

UI only (defaults in this spec are used until answered):
3. **Designs for new screens:** Are there Figma designs for Overview, Team, Help center and Settings, or build from section 4?
4. **Annual leave card:** Keep "days left of 20" as an informational number (can go negative), or replace it with "Days taken this year"?
5. **Creating people:** Admins create users and set roles and managers in `/admin` only, rather than an in-app screen. OK?
6. **Help content:** Fixed text in code, or editable in the CMS?
7. **Design source:** Figma link or sharper export for exact colours, fonts and spacing? Any Make Kit / design-system package?
8. **Leave types / past dates:** Annual only? Can leave be added or removed in the past?
9. **Export:** CSV with the columns above for the current view, or a custom date range?
10. **Caching:** OK that signed-in pages show as Dynamic (ƒ) in verify-deploy?
11. **Mobile / leave year:** Desktop-only for the demo? Calendar-year leave year?
