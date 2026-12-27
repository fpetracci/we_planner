// Local copy of the data (IndexedDB via Dexie). The UI always reads from here, so the app
// opens instantly and works offline; sync.ts keeps it in step with the server.
import Dexie, { type EntityTable } from 'dexie'
import type { Activity, Category, Place, Stay } from '../model.ts'

export const TABLES = ['categories', 'stays', 'places', 'activities'] as const
export type TableName = (typeof TABLES)[number]

/** A local change not yet sent to the server. One entry per record: newer changes overwrite older ones. */
export interface OutboxEntry {
  key: string // `${table}/${id}`
  table: TableName
  id: string
  op: 'put' | 'delete'
  record?: Record<string, unknown>
  rev: number // bumped on every change, so sync can tell if the entry changed while it was being sent
}

class PlannerDB extends Dexie {
  categories!: EntityTable<Category, 'id'>
  stays!: EntityTable<Stay, 'id'>
  places!: EntityTable<Place, 'id'>
  activities!: EntityTable<Activity, 'id'>
  outbox!: EntityTable<OutboxEntry, 'key'>

  constructor() {
    super('weekend-planner')
    this.version(1).stores({
      categories: 'id, order',
      stays: 'id, start, end, categoryId',
      places: 'id, name',
      activities: 'id, date, placeId',
    })
    // v2: data now comes from the server (default categories are created there).
    this.version(2).stores({ outbox: 'key' })
  }
}

export const db = new PlannerDB()
