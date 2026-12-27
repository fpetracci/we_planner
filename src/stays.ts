// Pure date/range logic, independent of storage, so any backend can reuse it.
import { addDays, eachDayOfInterval, format, getDay, parseISO } from 'date-fns'
import type { ISODate, Stay } from './model.ts'

export const toISO = (d: Date): ISODate => format(d, 'yyyy-MM-dd')
export const dayAfter = (d: ISODate) => toISO(addDays(parseISO(d), 1))
export const dayBefore = (d: ISODate) => toISO(addDays(parseISO(d), -1))
const min = (a: ISODate, b: ISODate) => (a < b ? a : b)
const max = (a: ISODate, b: ISODate) => (a > b ? a : b)

export interface StayChanges {
  remove: string[]
  put: Stay[]
}

/**
 * Color [start, end] with categoryId (or clear it when null).
 * Overlapping stays are trimmed/split; adjacent stays of the same category are merged.
 */
export function paintRange(
  stays: Stay[],
  start: ISODate,
  end: ISODate,
  categoryId: string | null,
  newId: () => string,
): StayChanges {
  if (end < start) [start, end] = [end, start]
  const remove: string[] = []
  const put: Stay[] = []
  let painted: Stay | null = categoryId ? { id: newId(), start, end, categoryId } : null

  for (const s of stays) {
    const overlaps = s.start <= end && s.end >= start
    const touches = s.end === dayBefore(start) || s.start === dayAfter(end)

    if (painted && s.categoryId === categoryId && (overlaps || touches)) {
      remove.push(s.id)
      painted = { ...painted, start: min(painted.start, s.start), end: max(painted.end, s.end), note: painted.note || s.note }
      continue
    }
    if (!overlaps) continue

    const pieces: Stay[] = []
    if (s.start < start) pieces.push({ ...s, end: dayBefore(start) })
    if (s.end > end) pieces.push({ ...s, id: pieces.length ? newId() : s.id, start: dayAfter(end) })
    if (pieces.length === 0) remove.push(s.id)
    put.push(...pieces)
  }
  if (painted) put.push(painted)
  return { remove, put }
}

/** Changes that revert `changes`, given the stays as they were before (`before` must include every stay it touched). */
export function invertChanges(before: Stay[], changes: StayChanges): StayChanges {
  const touched = new Set([...changes.remove, ...changes.put.map((s) => s.id)])
  return { remove: changes.put.map((s) => s.id), put: before.filter((s) => touched.has(s.id)) }
}

/** Map each day in [from, to] to the stay covering it. */
export function stayByDay(stays: Stay[], from: ISODate, to: ISODate): Map<ISODate, Stay> {
  const map = new Map<ISODate, Stay>()
  for (const s of stays) {
    const a = max(s.start, from)
    const b = min(s.end, to)
    if (a > b) continue
    for (const d of eachDayOfInterval({ start: parseISO(a), end: parseISO(b) })) map.set(toISO(d), s)
  }
  return map
}

/** Count weekends (by Saturday, falling back to Sunday) per category for a year. */
export function weekendStats(stays: Stay[], year: number): { byCategory: Map<string, number>; unplanned: number; total: number } {
  const days = stayByDay(stays, `${year}-01-01`, `${year + 1}-01-01`)
  const byCategory = new Map<string, number>()
  let unplanned = 0
  let total = 0
  for (const d of eachDayOfInterval({ start: new Date(year, 0, 1), end: new Date(year, 11, 31) })) {
    if (getDay(d) !== 6) continue
    total++
    const sat = toISO(d)
    const stay = days.get(sat) ?? days.get(dayAfter(sat))
    if (stay) byCategory.set(stay.categoryId, (byCategory.get(stay.categoryId) ?? 0) + 1)
    else unplanned++
  }
  return { byCategory, unplanned, total }
}
