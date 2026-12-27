// All writes go through here. Components never touch `db` directly for writes.
import { db } from './db.ts'
import { newId, type Activity, type Backup, type Category, type ISODate, type Place, type Stay } from '../model.ts'
import { dayAfter, dayBefore, invertChanges, paintRange, type StayChanges } from '../stays.ts'

/** Returned by destructive actions; call it to revert the action. */
export type Undo = () => Promise<void>

async function applyStayChanges({ remove, put }: StayChanges) {
  await db.stays.bulkDelete(remove)
  await db.stays.bulkPut(put)
}

export const repo = {
  async paint(start: ISODate, end: ISODate, categoryId: string | null): Promise<Undo> {
    if (end < start) [start, end] = [end, start]
    const inverse = await db.transaction('rw', db.stays, async () => {
      // Stays overlapping or touching the range (touching ones may be merged).
      const nearby = await db.stays.where('start').belowOrEqual(dayAfter(end)).and((s) => s.end >= dayBefore(start)).toArray()
      const changes = paintRange(nearby, start, end, categoryId, newId)
      await applyStayChanges(changes)
      return invertChanges(nearby, changes)
    })
    return () => db.transaction('rw', db.stays, () => applyStayChanges(inverse))
  },

  updateStay: (id: string, changes: Partial<Stay>) => db.stays.update(id, changes),

  saveCategory: (c: Category) => db.categories.put(c),
  async deleteCategory(id: string) {
    await db.transaction('rw', db.categories, db.stays, async () => {
      await db.stays.where('categoryId').equals(id).delete()
      await db.categories.delete(id)
    })
  },

  savePlace: (p: Place) => db.places.put(p),
  async deletePlace(id: string) {
    await db.transaction('rw', db.places, db.activities, async () => {
      await db.activities.where('placeId').equals(id).modify({ placeId: undefined })
      await db.places.delete(id)
    })
  },
  /** Find a place by name (case-insensitive) or create it. */
  async placeByName(name: string): Promise<string | undefined> {
    const trimmed = name.trim()
    if (!trimmed) return undefined
    const all = await db.places.toArray()
    const found = all.find((p) => p.name.toLowerCase() === trimmed.toLowerCase())
    if (found) return found.id
    const id = newId()
    await db.places.add({ id, name: trimmed })
    return id
  },

  saveActivity: (a: Activity) => db.activities.put(a),
  async deleteActivity(id: string): Promise<Undo> {
    const old = await db.activities.get(id)
    await db.activities.delete(id)
    return async () => {
      if (old) await db.activities.put(old)
    }
  },

  async exportAll(): Promise<Backup> {
    const [categories, stays, places, activities] = await Promise.all([
      db.categories.toArray(),
      db.stays.toArray(),
      db.places.toArray(),
      db.activities.toArray(),
    ])
    return { version: 1, categories, stays, places, activities }
  },

  async importAll(b: Backup) {
    if (b.version !== 1 || !Array.isArray(b.stays)) throw new Error('Not a valid backup file')
    await db.transaction('rw', [db.categories, db.stays, db.places, db.activities], async () => {
      await Promise.all([db.categories.clear(), db.stays.clear(), db.places.clear(), db.activities.clear()])
      await db.categories.bulkAdd(b.categories)
      await db.stays.bulkAdd(b.stays)
      await db.places.bulkAdd(b.places)
      await db.activities.bulkAdd(b.activities)
    })
  },
}
