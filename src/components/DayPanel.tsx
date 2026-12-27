import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { newId, type Activity, type Category, type ISODate, type Place, type Stay } from '../model.ts'
import { repo } from '../data/repo.ts'
import { Sheet } from './Sheet.tsx'
import type { UndoAction } from './UndoToast.tsx'

interface Props {
  date: ISODate
  stay?: Stay
  category?: Category
  activities: Activity[]
  places: Place[]
  onUndoable: (action: UndoAction) => void
  onClose: () => void
}

export function DayPanel({ date, stay, category, activities, places, onUndoable, onClose }: Props) {
  const placeById = new Map(places.map((p) => [p.id, p]))
  const sorted = [...activities].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))

  return (
    <Sheet title={format(parseISO(date), 'EEEE d MMMM yyyy')} onClose={onClose}>
      <section>
        {stay && category ? (
          <>
            <div className="chip static" style={{ '--cat': category.color } as React.CSSProperties}>
              {category.name} · {format(parseISO(stay.start), 'd MMM')} – {format(parseISO(stay.end), 'd MMM')}
            </div>
            <input
              key={stay.id}
              className="full"
              placeholder="Note for this stay (e.g. Bologna trip)"
              defaultValue={stay.note ?? ''}
              onBlur={(e) => e.target.value !== (stay.note ?? '') && repo.updateStay(stay.id, { note: e.target.value })}
            />
          </>
        ) : (
          <p className="muted">No plan yet. Select days in the calendar to color them.</p>
        )}
      </section>

      <section>
        <h3>Activities</h3>
        {sorted.length === 0 && <p className="muted">Nothing planned.</p>}
        <ul className="activities">
          {sorted.map((a) => {
            const place = a.placeId ? placeById.get(a.placeId) : undefined
            return (
              <li key={a.id} className={a.done ? 'done' : ''}>
                <input type="checkbox" checked={a.done} onChange={() => repo.saveActivity({ ...a, done: !a.done })} />
                <div className="grow">
                  <div>
                    {a.time && <span className="time">{a.time}</span>} {a.title}
                  </div>
                  {place && (
                    <div className="muted small">
                      📍 {place.link ? <a href={place.link} target="_blank" rel="noreferrer">{place.name}</a> : place.name}
                      {place.address && ` · ${place.address}`}
                    </div>
                  )}
                  {a.notes && <div className="muted small">{a.notes}</div>}
                </div>
                <button className="ghost icon" aria-label="Delete" onClick={async () => onUndoable({ message: `Deleted "${a.title}"`, undo: await repo.deleteActivity(a.id) })}>🗑</button>
              </li>
            )
          })}
        </ul>
        <AddActivity date={date} places={places} />
      </section>
    </Sheet>
  )
}

function AddActivity({ date, places }: { date: ISODate; places: Place[] }) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [place, setPlace] = useState('')
  const [notes, setNotes] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const placeId = await repo.placeByName(place)
    await repo.saveActivity({ id: newId(), date, title: title.trim(), time: time || undefined, placeId, notes: notes.trim() || undefined, done: false })
    setTitle(''); setTime(''); setPlace(''); setNotes('')
  }

  return (
    <form className="add" onSubmit={submit}>
      <div className="row">
        <input className="grow" placeholder="Add activity…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <div className="row">
        <input className="grow" list="places" placeholder="Place (optional)" value={place} onChange={(e) => setPlace(e.target.value)} />
        <datalist id="places">{places.map((p) => <option key={p.id} value={p.name} />)}</datalist>
      </div>
      <div className="row">
        <input className="grow" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button type="submit" disabled={!title.trim()}>Add</button>
      </div>
    </form>
  )
}
