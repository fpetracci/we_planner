# Weekend Planner

[![CI](https://github.com/fpetracci/we_planner/actions/workflows/ci.yml/badge.svg)](https://github.com/fpetracci/we_planner/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/fpetracci/we_planner)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/fpetracci/we_planner)](https://github.com/fpetracci/we_planner/commits/main)
![Node](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffpetracci%2Fwe_planner%2Fmain%2Fpackage.json&query=%24.engines.node&label=node&logo=nodedotjs&logoColor=white&color=5FA04E)
![TypeScript](https://img.shields.io/github/package-json/dependency-version/fpetracci/we_planner/dev/typescript?label=TypeScript&logo=typescript&logoColor=white&color=3178C6)
![React](https://img.shields.io/github/package-json/dependency-version/fpetracci/we_planner/react?label=React&logo=react&logoColor=black&color=61DAFB)
![Vite](https://img.shields.io/github/package-json/dependency-version/fpetracci/we_planner/dev/vite?label=Vite&logo=vite&logoColor=white&color=646CFF)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white)

A small installable web app (PWA) to plan weekends for a long-distance couple.
Color days by where you'll be (each of your homes / somewhere else / holidays — editable),
and add activities and places to each day.

## Use

- **Tap a day, then another**: selects a range → pick a category to color it (or *Clear*).
- **Tap the same day twice** (or *Day details*): stay note, activities, places.
- **Undo**: coloring a range or deleting an activity shows an *Undo* button for a few seconds.
- **Year** view: overview of the year + weekend counts per category.
- **⚙ Settings**: edit categories/colors, places, export/import a JSON backup.

Data lives on a small [PocketBase](https://pocketbase.io) server; each device keeps a copy
(IndexedDB) so the app opens instantly and works offline, and changes sync when back online.

## Develop

Needs Node 22+ (see `.nvmrc`) and Docker.

```sh
npm ci                       # install exact versions from package-lock.json
docker compose up -d --build # PocketBase (+ a built copy of the app) on http://localhost:8090
npm run dev                  # app with hot reload on http://localhost:5173, /api forwarded to :8090
npm run lint                 # oxlint
npm test                     # unit tests for range logic
npm run build                # type-check + static site in dist/
```

First run: create the admin account (for the dashboard at http://localhost:8090/_/) and the
app users. There is no public sign-up. To keep passwords out of shell history and quoting:

```sh
read -rs PW   # type the password, Enter
docker compose exec planner pocketbase superuser upsert admin@example.com "$PW"   # dashboard admin
docker compose exec planner pocketbase user upsert you@example.com "$PW"          # app user (also resets passwords)
unset PW
```

The database lives in the Docker volume `pb_data` (never in git). `docker compose down -v` deletes it.

GitHub Actions runs lint, tests and build on every push (`.github/workflows/ci.yml`).
On `main`, once those pass, it also publishes the Docker image (amd64 + arm64) to
`ghcr.io/fpetracci/we_planner`.

## Deploy (Raspberry Pi)

The Pi only downloads the published image; see [`deploy/compose.yaml`](deploy/compose.yaml).

```sh
# once: on the Pi
mkdir -p ~/docker/planner/pb_data          # database (owned by uid 1000)
sudo mkdir -p /mnt/storage/backups/planner  # nightly backups (03:00, last 7) on the USB disk
scp deploy/compose.yaml pi:docker/planner/  # from the laptop

# every update: on the Pi
cd ~/docker/planner && docker compose pull && docker compose up -d
```

## Structure

```
src/model.ts            types + default categories
src/stays.ts            pure range logic (paint/split/merge, stats) — tested in stays.test.ts
src/data/db.ts          local copy: IndexedDB schema (Dexie) + outbox of unsent changes
src/data/repo.ts        all writes (local first, then queued for the server)
src/data/sync.ts        push outbox / pull from server / realtime, login, logout
src/data/pb.ts          PocketBase client + current user
src/data/hooks.ts       reactive reads for components
src/components/         MonthView, YearView, SelectionBar, DayPanel, Settings, Sheet, UndoToast, Login
server/pb_migrations/   database schema (collections, access rules), applied by PocketBase on start
server/pb_hooks/        server-side extensions (the `user upsert` command)
Dockerfile, compose.yaml  one image: built app + PocketBase (local run)
deploy/compose.yaml     production compose file for the Pi
```

## Roadmap

1. ~~MVP: calendar, color ranges, activities, places, local storage, backup~~
2. ~~CI, undo, neutral defaults, open-source license~~
3. ~~PocketBase backend: login + offline-first sync for two~~
4. Self-host on a Raspberry Pi with Docker, reachable over Tailscale only
5. Ideas backlog, maps, iCal export, travel/cost notes

## License

Copyright (C) 2026 Francesco Petracci

[GNU AGPL v3.0 or later](LICENSE). You can use, study, change and share this code freely.
If you distribute it, or run a modified version for others over a network, you must release
your source code under the same license.
