# LeavePlanner

**Daylight** is a team leave planner. People mark full or half days off on a two-week working-day grid, and managers can see when their team is out.

## Features

- Mark leave as a full day, AM or PM. Leave is booked immediately, with no approval step.
- Role-based visibility, enforced as database query constraints.
- Team coverage indicator for managers and admins: a day is "Good" when more than 40% of the team is available (the default threshold).
- CSV export of the leave you are allowed to see.
- Overview, Leave planner, Team, Help center and Settings pages.
- Payload admin panel at `/admin`.

| Role | Can see and edit leave of |
|---|---|
| Member | Themselves |
| Manager | Themselves and everyone below them in the reporting tree |
| Admin | Everyone |

## Tech stack

Next.js 16 (App Router), React 19, Payload 3, SQLite, Tailwind CSS v4 and TypeScript.

## Getting started

You need Node `^22.23.5`, `^24.22.3` or `>=26.13.1`.

```bash
cd daylight
npm install
cp .env.example .env
```

Edit `.env`:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `file:./daylight.db` (replace the MongoDB URL in the example file; the app uses SQLite) |
| `PAYLOAD_SECRET` | A long random string |
| `SEED_PASSWORD` | Password for all demo accounts, at least 10 characters |
| `APP_TIME_ZONE` | Optional IANA time zone for "today", such as `Europe/London` |

Then seed the demo data and start the app:

```bash
npm run seed   # wipes people and leave, then recreates the demo organisation
npm run dev    # http://localhost:3000
```

Sign in as `alex.morgan` (manager), `maya.chen` (member) or `taylor.nguyen` (admin) with your `SEED_PASSWORD`. The full account list is in [daylight/README.md](daylight/README.md#demo-accounts).

## Checks

Run these from `daylight/`:

```bash
npm test                 # tests
npm run verify:access    # access rule checks on the seeded database; run `npm run seed` afterwards
npx tsc --noEmit         # type check
npm run lint
npm run build
```

## Project layout

| Path | Contents |
|---|---|
| [daylight/](daylight/) | The application |
| [specification.md](specification.md) | Product specification |
| [implementation-plan.md](implementation-plan.md) | Implementation plan |

See [daylight/README.md](daylight/README.md) for the source layout and notes on moving the app into the Figma Make template.
