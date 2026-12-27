// Local storage (IndexedDB via Dexie). When going online, add a Supabase-backed
// repo with the same functions as repo.ts and swap the import in the hooks.
import Dexie, { type EntityTable } from 'dexie'
import { DEFAULT_CATEGORIES, type Activity, type Category, type Place, type Stay } from '../model.ts'

class PlannerDB extends Dexie {
  categories!: EntityTable<Category, 'id'>
  stays!: EntityTable<Stay, 'id'>
  places!: EntityTable<Place, 'id'>
  activities!: EntityTable<Activity, 'id'>

  constructor() {
    super('weekend-planner')
    this.version(1).stores({
      categories: 'id, order',
      stays: 'id, start, end, categoryId',
      places: 'id, name',
      activities: 'id, date, placeId',
    })
    this.on('populate', (tx) => tx.table('categories').bulkAdd(DEFAULT_CATEGORIES))
  }
}

export const db = new PlannerDB()
