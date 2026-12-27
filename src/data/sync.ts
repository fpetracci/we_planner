// Keeps the local copy (db.ts) and the PocketBase server in step.
//
// Writes:  repo -> putRows/deleteRows -> local table + outbox -> push() sends the outbox
// Reads:   pull() downloads everything and replaces the local copy (data for two people is tiny),
//          realtime events apply the other person's changes as they happen.
// Conflicts: the last change to reach the server wins, per record. A local change that is
// still waiting in the outbox is never overwritten by server data.
import { useSyncExternalStore } from 'react'
import { ClientResponseError, type RecordModel } from 'pocketbase'
import { db, TABLES, type OutboxEntry, type TableName } from './db.ts'
import { pb } from './pb.ts'

type Row = { id: string } & Record<string, unknown>

/** Fields stored on the server for each table (must match server/pb_migrations). */
const FIELDS: Record<TableName, string[]> = {
  categories: ['name', 'color', 'order'],
  stays: ['start', 'end', 'categoryId', 'note'],
  places: ['name', 'address', 'link'],
  activities: ['date', 'title', 'time', 'placeId', 'notes', 'done'],
}

/** Server -> local: keep our fields only, and turn PocketBase's empty strings back into "not set". */
function fromServer(table: TableName, r: RecordModel): Row {
  const row: Row = { id: r.id }
  for (const f of FIELDS[table]) if (r[f] !== '' && r[f] != null) row[f] = r[f]
  return row
}

/** Local -> server: send every field, so clearing one locally (undefined) also clears it on the server. */
function toServer(table: TableName, row: Row): Record<string, unknown> {
  const body: Record<string, unknown> = { id: row.id }
  for (const f of FIELDS[table]) body[f] = row[f] ?? ''
  return body
}

// ---- Writes (called by repo.ts) ----------------------------------------------------------

/** Save rows locally and queue them for the server. Joins the caller's transaction if there is one. */
export async function putRows<T extends { id: string }>(table: TableName, rows: T[]) {
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).bulkPut(rows)
    await queue(table, rows.map((r) => ({ id: r.id, op: 'put', record: toServer(table, r as unknown as Row) })))
  })
  requestSync()
}

/** Delete rows locally and queue the deletes for the server. */
export async function deleteRows(table: TableName, ids: string[]) {
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    await db.table(table).bulkDelete(ids)
    await queue(table, ids.map((id) => ({ id, op: 'delete' })))
  })
  requestSync()
}

async function queue(table: TableName, items: Pick<OutboxEntry, 'id' | 'op' | 'record'>[]) {
  const keys = items.map((i) => `${table}/${i.id}`)
  const existing = await db.outbox.bulkGet(keys)
  await db.outbox.bulkPut(items.map((i, n) => ({ ...i, key: keys[n], table, rev: (existing[n]?.rev ?? 0) + 1 })))
}

// ---- Talking to the server ---------------------------------------------------------------

const BATCH_SIZE = 100 // must not exceed batch.maxRequests on the server

async function push() {
  const entries = await db.outbox.toArray()
  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const chunk = entries.slice(i, i + BATCH_SIZE)
    try {
      await sendBatch(chunk)
    } catch (err) {
      // A batch is all-or-nothing, so one bad entry fails it (e.g. deleting a record the
      // other person already deleted). Unless we're offline, retry the entries one by one.
      if (!(err instanceof ClientResponseError) || err.status === 0 || err.status === 401) throw err
      for (const entry of chunk) await sendOne(entry)
    }
    await db.transaction('rw', db.outbox, async () => {
      // Only remove entries that weren't changed again while we were sending them.
      const now = await db.outbox.bulkGet(chunk.map((e) => e.key))
      await db.outbox.bulkDelete(chunk.filter((e, n) => now[n]?.rev === e.rev).map((e) => e.key))
    })
  }
}

function sendBatch(entries: OutboxEntry[]) {
  const batch = pb.createBatch()
  for (const { table, id, op, record } of entries) {
    if (op === 'delete') batch.collection(table).delete(id)
    else batch.collection(table).upsert(record ?? {})
  }
  return batch.send()
}

async function sendOne({ table, id, op, record }: OutboxEntry) {
  const collection = pb.collection(table)
  try {
    if (op === 'delete') await collection.delete(id)
    else await collection.update(id, record)
  } catch (err) {
    if (!(err instanceof ClientResponseError)) throw err
    if (err.status === 404) {
      // 404 on update: the record is new, create it. 404 on delete: already gone, nothing to do.
      if (op === 'put') await collection.create(record)
    } else if (err.status === 400) {
      // The server refused this change (invalid data): drop it rather than retry forever.
      // The pull that follows puts back the server's version.
      console.warn(`Server rejected ${table}/${id}`, err.response)
    } else throw err
  }
}

async function pull() {
  const server = await Promise.all(TABLES.map((t) => pb.collection(t).getFullList({ batch: 1000 })))
  await db.transaction('rw', [...TABLES.map((t) => db.table(t)), db.outbox], async () => {
    const pending = new Set(await db.outbox.toCollection().primaryKeys())
    for (const [i, table] of TABLES.entries()) {
      const rows = server[i].map((r) => fromServer(table, r)).filter((r) => !pending.has(`${table}/${r.id}`))
      const onServer = new Set(server[i].map((r) => r.id))
      const localIds = (await db.table(table).toCollection().primaryKeys()) as string[]
      await db.table(table).bulkDelete(localIds.filter((id) => !onServer.has(id) && !pending.has(`${table}/${id}`)))
      await db.table(table).bulkPut(rows)
    }
  })
}

/** Apply a change the other person just made (pushed to us by the server over realtime). */
async function applyRemote(table: TableName, action: string, record: RecordModel) {
  await db.transaction('rw', db.table(table), db.outbox, async () => {
    if (await db.outbox.get(`${table}/${record.id}`)) return // our unsent change wins
    if (action === 'delete') await db.table(table).delete(record.id)
    else await db.table(table).put(fromServer(table, record))
  })
}

// ---- Status, scheduling ------------------------------------------------------------------

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'offline' | 'error'
  lastSync?: Date
  error?: string
}

let status: SyncStatus = { state: 'idle' }
const listeners = new Set<() => void>()
function setStatus(changes: Partial<SyncStatus>) {
  status = { ...status, ...changes }
  listeners.forEach((l) => l())
}

export const useSyncStatus = () =>
  useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => status,
  )

let running: Promise<void> | null = null
let again = false

/** Push local changes, then pull the server's data. Safe to call any time; runs one at a time. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      await syncOnce()
    } while (again)
  })().finally(() => (running = null))
  return running
}

async function syncOnce() {
  if (!pb.authStore.record) return
  if (!navigator.onLine) return setStatus({ state: 'offline' })
  setStatus({ state: 'syncing' })
  try {
    await push()
    await pull()
    setStatus({ state: 'idle', lastSync: new Date(), error: undefined })
  } catch (err) {
    const code = err instanceof ClientResponseError ? err.status : -1
    if (code === 401) pb.authStore.clear() // session expired: log in again (local data and outbox are kept)
    if (code === 0) setStatus({ state: 'offline' }) // network error
    else setStatus({ state: 'error', error: (err as Error).message })
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
/** Sync shortly after a burst of local writes. */
export function requestSync() {
  clearTimeout(timer)
  timer = setTimeout(syncNow, 300)
}

/** Start syncing for the logged-in user. Returns a function that stops it. */
export function startSync(): () => void {
  const onVisible = () => document.visibilityState === 'visible' && syncNow()
  window.addEventListener('online', syncNow)
  document.addEventListener('visibilitychange', onVisible)

  // Renew the login (it lasts 30 days from the last renewal), then sync.
  pb.collection('users')
    .authRefresh()
    .catch((err) => err instanceof ClientResponseError && err.status === 401 && pb.authStore.clear())
    .finally(syncNow)

  const unsubscribe = Promise.all(
    TABLES.map((t) => pb.collection(t).subscribe('*', (e) => applyRemote(t, e.action, e.record))),
  ).catch(() => []) // offline: the SDK can't subscribe now; the next sync after reconnecting catches up

  return () => {
    window.removeEventListener('online', syncNow)
    document.removeEventListener('visibilitychange', onVisible)
    unsubscribe.then((fns) => fns.forEach((fn) => fn().catch(() => {})))
  }
}

export async function login(email: string, password: string) {
  await pb.collection('users').authWithPassword(email, password)
}

/** Log out and remove the local copy (the data stays on the server). */
export async function logout() {
  pb.authStore.clear()
  await Promise.all([...TABLES, 'outbox'].map((t) => db.table(t).clear()))
}
