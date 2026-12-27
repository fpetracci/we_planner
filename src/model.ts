/** Calendar day as 'yyyy-MM-dd'. Strings compare correctly with < and >. */
export type ISODate = string

/** Where you spend the time: one of your homes, elsewhere, holidays... */
export interface Category {
  id: string
  name: string
  color: string // hex, e.g. '#4f8cff'
  order: number
}

/** A colored range of days. Stays never overlap (enforced by paintRange). */
export interface Stay {
  id: string
  start: ISODate
  end: ISODate // inclusive
  categoryId: string
  note?: string
}

export interface Place {
  id: string
  name: string
  address?: string
  link?: string // e.g. Google Maps URL
}

export interface Activity {
  id: string
  date: ISODate
  title: string
  time?: string // 'HH:mm'
  placeId?: string
  notes?: string
  done: boolean
}

export interface Backup {
  version: 1
  categories: Category[]
  stays: Stay[]
  places: Place[]
  activities: Activity[]
}

export const DEFAULT_CATEGORIES: Category[] = [
  // Ids are kept from the first version so old backups still import. Rename in Settings.
  { id: 'mine', name: 'Home A', color: '#4f8cff', order: 0 },
  { id: 'hers', name: 'Home B', color: '#ff5c8a', order: 1 },
  { id: 'elsewhere', name: 'Somewhere else', color: '#2bb673', order: 2 },
  { id: 'holidays', name: 'Holidays', color: '#ffb020', order: 3 },
]

export function newId(): string {
  // crypto.randomUUID needs a secure context (https/localhost); fall back for LAN testing.
  return globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
}
