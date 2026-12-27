// All writes go through here. Components never touch `db` directly for writes.
// Every change is saved locally first and queued for the server (see sync.ts).
import { db, TABLES } from './db.ts'
import { deleteRows, putRows } from './sync.ts'
import { newId, type Activity, type Backup, type Category, type ISODate, type Place, type Stay } from '../model.ts'
import { dayAfter, dayBefore, invertChanges, paintRange, type StayChanges } from '../stays.ts'

/** Returned by destructive actions; call it to revert the action. */
export type Undo = () => Promise<void>

async function applyStayChanges({ remove, put }: StayChanges) {
  await deleteRows('stays', remove)
  await putRows('stays', put)
}

export const repo = {
  async paint(start: ISODate, end: ISODate, categoryId: string | null): Promise<Undo> {
    if (end < start) [start, end] = [end, start]
    const inverse = await db.transaction('rw', db.stays, db.outbox, async () => {
      // Stays overlapping or touching the range (touching ones may be merged).
      const nearby = await db.stays.where('start').belowOrEqual(dayAfter(end)).and((s) => s.end >= dayBefore(start)).toArray()
      const changes = paintRange(nearby, start, end, categoryId, newId)
      await applyStayChanges(changes)
      return invertChanges(nearby, changes)
    })
    return () => db.transaction('rw', db.stays, db.outbox, () => applyStayChanges(inverse))
  },

  async updateStay(id: string, changes: Partial<Stay>) {
    const stay = await db.stays.get(id)
    if (stay) await putRows('stays', [{ ...stay, ...changes }])
  },

  saveCategory: (c: Category) => putRows('categories', [c]),
  async deleteCategory(id: string) {
    await db.transaction('rw', db.categories, db.stays, db.outbox, async () => {
      await deleteRows('stays', (await db.stays.where('categoryId').equals(id).primaryKeys()) as string[])
      await deleteRows('categories', [id])
    })
  },

  savePlace: (p: Place) => putRows('places', [p]),
  async deletePlace(id: string) {
    await db.transaction('rw', db.places, db.activities, db.outbox, async () => {
      const activities = await db.activities.where('placeId').equals(id).toArray()
      await putRows('activities', activities.map((a) => ({ ...a, placeId: undefined })))
      await deleteRows('places', [id])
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
    await putRows('places', [{ id, name: trimmed }])
    return id
  },

  saveActivity: (a: Activity) => putRows('activities', [a]),
  async deleteActivity(id: string): Promise<Undo> {
    const old = await db.activities.get(id)
    await deleteRows('activities', [id])
    return async () => {
      if (old) await putRows('activities', [old])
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

  /** Replace everything (here and, after sync, on the server) with the backup's content. */
  async importAll(b: Backup) {
    if (b.version !== 1 || !Array.isArray(b.stays)) throw new Error('Not a valid backup file')
    await db.transaction('rw', [...TABLES.map((t) => db.table(t)), db.outbox], async () => {
      for (const table of TABLES) {
        const rows: { id: string }[] = b[table]
        const keep = new Set(rows.map((r) => r.id))
        const existing = (await db.table(table).toCollection().primaryKeys()) as string[]
        await deleteRows(table, existing.filter((id) => !keep.has(id)))
        await putRows(table, rows)
      }
    })
  },
}
