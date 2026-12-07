# Daylight leave planner

Built from `../specification.md` (v0.3) and `../implementation-plan.md` (v0.3), as a **standalone** Next.js 16 + Payload 3 + Tailwind v4 app with a local SQLite database. The Figma Make template wasn't available, so this build replaces `buildFigmaConfig()` with a plain `buildConfig()` (see "Moving into the Figma Make template").

## Run it

```bash
npm install
npm run seed         # wipes people + leave, recreates the demo org (needs SEED_PASSWORD in .env)
npm run dev          # http://localhost:3000
```

`.env` holds `DATABASE_URL`, `PAYLOAD_SECRET`, `SEED_PASSWORD` (the demo password for every account) and an optional `APP_TIME_ZONE` (IANA name used for "today"). `.env` is git-ignored.

Payload asks for Node `^22.23.5 || ^24.22.3 || >=26.13.1`.

## Demo accounts

All use `SEED_PASSWORD`.

| Username | Role | Notes |
|---|---|---|
| `jordan.blake` | manager | Director; sees Alex's whole tree and Chris |
| `alex.morgan` | manager | The "You" in the design. Reports: Maya, Ethan, Priya, Leo; Sam via Priya |
| `priya.kapoor` | manager | One report: Sam |
| `maya.chen`, `ethan.reid`, `leo.martins`, `sam.lee` | member | |
| `chris.ward` | member | Outside Alex's tree |
| `taylor.nguyen` | admin | Sees and edits everyone |

CMS editors sign in to `/admin` as `cms-admin@daylight.local` (the `admins` collection), with the same password.

Open `/leave-planner?start=2025-03-10` as Alex to see the design's data.

## Checks

```bash
npm test                 # unit tests for dates.ts and calc.ts
npm run verify:access    # 24 access/hook checks against the seeded DB (then run `npm run seed` again)
npx tsc --noEmit && npx eslint src tests && npm run build
```

## Where things are

| Path | What |
|---|---|
| `src/collections/Users.ts` | App accounts: username login, role, manager, server-computed `managerChain`, cycle check, chain recompute on moves, inactive users can't sign in |
| `src/collections/LeaveEntries.ts` | One entry per person per day; weekday-only; AM + PM → Full; `days`, `leaveYear`, `bookedBy` server-owned |
| `src/globals/LeaveSettings.ts` | Threshold (40%), default entitlement (20), leave-year start month |
| `src/access/` | `selfOrBelowUsers`, `selfOrBelowLeave`: visibility as database `where` constraints |
| `src/lib/auth/` | The auth adapter: `signIn`, `signOut`, `getCurrentUser`, `requireUser`. Replace these for LDAP |
| `src/lib/leave/` | `dates.ts`, `calc.ts` (pure), `queries.ts` (Local API, `overrideAccess: false`), `csv.ts` |
| `src/app/(frontend)/(app)/` | Protected pages: overview, leave-planner (+ `actions.ts`, `export/route.ts`), team, settings |
| `src/app/(frontend)/login`, `help` | Static pages |
| `src/proxy.ts` | Redirects signed-out visits to `/login?next=…` |
| `src/seed/` | Seed and access-check scripts |

## Moving into the Figma Make template

1. Copy `src/collections/{Users,LeaveEntries}.ts`, `src/globals/`, `src/access/`, `src/lib/`, `src/components/`, `src/proxy.ts` and `src/app/(frontend)/` into the template.
2. In its `payload.config.ts`, add `Users` and `LeaveEntries` to `collections` and `LeaveSettings` to `globals` inside `buildFigmaConfig()`. Keep the template's own `admins` and `media`, and drop this repo's `Admins.ts` / `Media.ts`. Don't bring `db`, `secret` or `sharp`.
3. Check that the template's `admins` docs carry `collection: 'admins'` (the access helpers rely on it).
4. Seed through the `payload-content` tooling instead of `src/seed/index.ts`. The data in that file is the reference.
5. Add `tailwindcss`, `@tailwindcss/postcss`, `postcss.config.mjs` and `server-only` if the template doesn't already have them.
