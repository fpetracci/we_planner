# Weekend Planner

A small installable web app (PWA) to plan weekends for a long-distance couple.
Color days by where you'll be (my place / her place / somewhere else / holidays — editable),
and add activities and places to each day.

## Use

- **Tap a day, then another**: selects a range → pick a category to color it (or *Clear*).
- **Tap the same day twice** (or *Day details*): stay note, activities, places.
- **Year** view: overview of the year + weekend counts per category.
- **⚙ Settings**: edit categories/colors, places, export/import a JSON backup.

Data lives in the browser (IndexedDB). Export a backup regularly.

## Develop

```sh
npm install
npm run dev            # http://localhost:5173  (add --host to test from your phone on LAN)
npm test               # unit tests for range logic
npm run build          # static site in dist/
```

## Structure

```
src/model.ts            types + default categories
src/stays.ts            pure range logic (paint/split/merge, stats) — tested in stays.test.ts
src/data/db.ts          IndexedDB schema (Dexie)
src/data/repo.ts        all writes
src/data/hooks.ts       reactive reads for components
src/components/         MonthView, YearView, SelectionBar, DayPanel, Settings, Sheet
```

## Roadmap

1. ~~MVP: calendar, color ranges, activities, places, local storage, backup~~
2. Deploy (GitHub Pages / Netlify / Cloudflare Pages) → install on phone
3. Supabase: login + sync, share with her (swap `data/` implementation, keep `stays.ts`)
4. Ideas backlog, maps, iCal export, travel/cost notes
