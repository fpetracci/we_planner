// Connection to the PocketBase server. The app and the API are served from the same
// address (in dev, Vite forwards /api to PocketBase), so the base URL is just '/'.
import PocketBase from 'pocketbase'
import { useSyncExternalStore } from 'react'

export const pb = new PocketBase('/')
// The SDK cancels a request when an identical one starts; sync runs its own queue, so turn that off.
pb.autoCancellation(false)

/** The logged-in user (kept in localStorage by the SDK), or null. Re-renders on login/logout. */
export function useUser() {
  // Watch the token (a string): the SDK returns a fresh `record` object on every read,
  // which React would see as a change each time and re-render forever.
  useSyncExternalStore((onChange) => pb.authStore.onChange(onChange), () => pb.authStore.token)
  return pb.authStore.record
}
