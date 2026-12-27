import { newId, type Backup, type Category, type Place } from '../model.ts'
import { useLiveQuery } from 'dexie-react-hooks'
import { repo } from '../data/repo.ts'
import { db } from '../data/db.ts'
import { useUser } from '../data/pb.ts'
import { logout, syncNow, useSyncStatus } from '../data/sync.ts'
import { Sheet } from './Sheet.tsx'

interface Props {
  categories: Category[]
  places: Place[]
  onClose: () => void
}

export function Settings({ categories, places, onClose }: Props) {
  const user = useUser()
  const sync = useSyncStatus()
  const pending = useLiveQuery(() => db.outbox.count(), [], 0)

  async function logOut() {
    const warning = pending ? `${pending} change(s) haven't reached the server yet and will be lost. ` : ''
    if (confirm(`${warning}Log out?`)) await logout()
  }
  async function exportBackup() {
    const data = await repo.exportAll()
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `weekends-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importBackup(file: File) {
    if (!confirm('Replace ALL data (for both of you) with this backup?')) return
    try {
      await repo.importAll(JSON.parse(await file.text()) as Backup)
    } catch (err) {
      alert(`Import failed: ${(err as Error).message}`)
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <section>
        <h3>Account</h3>
        <p className="small">
          {user?.email}
          <br />
          <span className="muted">
            {pending ? `${pending} change(s) waiting to sync` : 'All changes synced'}
            {sync.lastSync && ` · last sync ${sync.lastSync.toLocaleTimeString()}`}
          </span>
          {sync.error && <><br /><span className="error">{sync.error}</span></>}
        </p>
        <div className="row">
          <button className="ghost" onClick={syncNow}>Sync now</button>
          <button className="ghost" onClick={logOut}>Log out</button>
        </div>
      </section>

      <section>
        <h3>Where we are</h3>
        {categories.map((c) => (
          <div key={c.id} className="row">
            <input type="color" value={c.color} onChange={(e) => repo.saveCategory({ ...c, color: e.target.value })} />
            <input className="grow" defaultValue={c.name} onBlur={(e) => e.target.value.trim() && repo.saveCategory({ ...c, name: e.target.value.trim() })} />
            <button
              className="ghost icon"
              aria-label="Delete"
              onClick={() => confirm(`Delete "${c.name}" and all days colored with it?`) && repo.deleteCategory(c.id)}
            >🗑</button>
          </div>
        ))}
        <button
          className="ghost"
          onClick={() => repo.saveCategory({ id: newId(), name: 'New place', color: '#9b6bff', order: Math.max(-1, ...categories.map((c) => c.order)) + 1 })}
        >+ Add category</button>
      </section>

      <section>
        <h3>Places</h3>
        {places.length === 0 && <p className="muted">Places you type in activities show up here.</p>}
        {places.map((p) => (
          <div key={p.id} className="place">
            <div className="row">
              <input className="grow" defaultValue={p.name} onBlur={(e) => e.target.value.trim() && repo.savePlace({ ...p, name: e.target.value.trim() })} />
              <button className="ghost icon" aria-label="Delete" onClick={() => confirm(`Delete "${p.name}"?`) && repo.deletePlace(p.id)}>🗑</button>
            </div>
            <div className="row">
              <input className="grow" placeholder="Address" defaultValue={p.address ?? ''} onBlur={(e) => repo.savePlace({ ...p, address: e.target.value || undefined })} />
              <input className="grow" placeholder="Map link" defaultValue={p.link ?? ''} onBlur={(e) => repo.savePlace({ ...p, link: e.target.value || undefined })} />
            </div>
          </div>
        ))}
        <button className="ghost" onClick={() => repo.savePlace({ id: newId(), name: 'New place' })}>+ Add place</button>
      </section>

      <section>
        <h3>Backup</h3>
        <p className="muted small">Data lives on your server; this device keeps a copy for offline use. Importing replaces everything, for both of you.</p>
        <div className="row">
          <button onClick={exportBackup}>Export JSON</button>
          <label className="button ghost">
            Import JSON
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
          </label>
        </div>
      </section>
    </Sheet>
  )
}
