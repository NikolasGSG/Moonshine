# Moonshine

A two-person organizer for projects, calendar, schedules, tasks, school,
work and daily life. Available as a universal macOS desktop app, with a
phone-friendly web app (PWA) sharing the same interface.

Features include: a Today dashboard, calendar (day / week / month / agenda),
tasks with subtasks, dependencies and recurrence, projects with milestones
and time/money tracking, school (assignments, exams, grades from 0–20,
attendance, study planning), habits, checklists, bills and goals, shared
views with per-item privacy (full / busy / private), offline storage with
sync, reminder emails and an in-app inbox, trash with undo and change
history, backups, and light / dark / custom themes in English and European
Portuguese.

## Tech stack

| Part | Technology |
| --- | --- |
| Desktop app | [Tauri 2](https://tauri.app), React, TypeScript |
| Phone app | PWA (static hosting) |
| Local storage | SQLite (desktop), IndexedDB (phone) |
| Sync / accounts | Supabase (Postgres, Auth, Storage) |
| Reminder emails | Google Apps Script (`appsscript/Code.gs`) |

See `docs/data-model.md` for the data model. Interface text is localised —
no hard-coded strings in components (`src/i18n.ts`).

## Prerequisites

- macOS 13 or later
- Node.js (LTS) and npm
- Rust (for the Tauri desktop build) — follow the
  [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/)

## Development

```sh
npm install
npm run dev          # web preview on http://localhost:1420
npm run tauri dev    # desktop app in development mode
```

Run the checks:

```sh
npm test             # unit tests (Node built-in runner)
npm run lint
npm run build        # type-check + production web build into dist/
```

## Build the macOS app

Build locally (no CI minutes are used):

```sh
npm run tauri build -- --target universal-apple-darwin --bundles app,dmg
```

This produces a universal binary (Intel + Apple silicon) at
`src-tauri/target/universal-apple-darwin/release/bundle/`.

The bundle identifier is `com.moonshine.app`.

## Phone app (PWA)

```sh
npm run build
```

Deploy the contents of `dist/` to any static host (for example Cloudflare
Pages). The PWA works offline after the first load.

## Sync setup (Supabase)

Sync is optional — the app works fully offline without it.

1. Copy `.env.example` to `.env` and fill in your Supabase project URL and
   anon key (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`). Never commit
   `.env` or any secret key; it is git-ignored.
2. In the Supabase SQL editor, run `supabase/schema.sql`.
3. In Auth settings, disable public sign-ups and create the user accounts.
4. Insert a `profiles` row for each account mapping its auth UUID to its
   display name.
5. Rebuild the app (`npm run build`, or rebuild the desktop bundle).

Reminder emails run from Google Apps Script — see the setup instructions at
the top of `appsscript/Code.gs`. The service-role key belongs only in the
script's properties, never in this repository.

## Project structure

```
src/              React UI (components/), localisation, and lib/ (data, sync, planner)
src-tauri/        Rust desktop shell, migrations, capabilities (tauri.conf.json)
supabase/         Database schema with row-level security
appsscript/       Reminder-email script for Google Apps Script
public/           PWA manifest, service worker, icons, fonts
docs/             Data model and design-system assets
tests/            Unit tests (npm test)
```

## Licence

Private project — all rights reserved. Third-party fonts are used under the
SIL Open Font License 1.1 (see `docs/design/stage3/fonts/`).
