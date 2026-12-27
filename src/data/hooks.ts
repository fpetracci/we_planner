// Reactive reads. Data volume for two people is tiny, so we just load everything.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'

export const useCategories = () => useLiveQuery(() => db.categories.orderBy('order').toArray(), [], [])
export const useStays = () => useLiveQuery(() => db.stays.toArray(), [], [])
export const usePlaces = () => useLiveQuery(() => db.places.orderBy('name').toArray(), [], [])
export const useActivities = () => useLiveQuery(() => db.activities.toArray(), [], [])
