import { newId, type Backup, type Category, type Place } from '../model.ts'
import { repo } from '../data/repo.ts'
import { Sheet } from './Sheet.tsx'

interface Props {
  categories: Category[]
  places: Place[]
  onClose: () => void
}

export function Settings({ categories, places, onClose }: Props) {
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
    if (!confirm('Replace ALL current data with this backup?')) return
    try {
      await repo.importAll(JSON.parse(await file.text()) as Backup)
    } catch (err) {
      alert(`Import failed: ${(err as Error).message}`)
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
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
        <p className="muted small">Data is stored only in this browser. Export regularly.</p>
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
