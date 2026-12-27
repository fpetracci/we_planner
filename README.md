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

Data lives in the browser (IndexedDB). Export a backup regularly.

## Develop

Needs Node 22+ (see `.nvmrc`).

```sh
npm ci                 # install exact versions from package-lock.json
npm run dev            # http://localhost:5173  (add --host to test from your phone on LAN)
npm run lint           # oxlint
npm test               # unit tests for range logic
npm run build          # type-check + static site in dist/
```

GitHub Actions runs lint, tests and build on every push (`.github/workflows/ci.yml`).

## Structure

```
src/model.ts            types + default categories
src/stays.ts            pure range logic (paint/split/merge, stats) — tested in stays.test.ts
src/data/db.ts          IndexedDB schema (Dexie)
src/data/repo.ts        all writes
src/data/hooks.ts       reactive reads for components
src/components/         MonthView, YearView, SelectionBar, DayPanel, Settings, Sheet, UndoToast
```

## Roadmap

1. ~~MVP: calendar, color ranges, activities, places, local storage, backup~~
2. ~~CI, undo, neutral defaults, open-source license~~
3. PocketBase backend: login + sync for two (swap `data/` implementation, keep `stays.ts`)
4. Self-host on a Raspberry Pi with Docker, reachable over Tailscale only
5. Ideas backlog, maps, iCal export, travel/cost notes

## License

Copyright (C) 2026 Francesco Petracci

[GNU AGPL v3.0 or later](LICENSE). You can use, study, change and share this code freely.
If you distribute it, or run a modified version for others over a network, you must release
your source code under the same license.
