import { useCallback, useEffect, useMemo, useState } from 'react'
import { addMonths, addYears, format, startOfMonth } from 'date-fns'
import type { Activity, ISODate } from './model.ts'
import { useActivities, useCategories, usePlaces, useStays } from './data/hooks.ts'
import { repo } from './data/repo.ts'
import { useUser } from './data/pb.ts'
import { startSync, useSyncStatus } from './data/sync.ts'
import { stayByDay } from './stays.ts'
import { MonthView } from './components/MonthView.tsx'
import { YearView } from './components/YearView.tsx'
import { SelectionBar } from './components/SelectionBar.tsx'
import { DayPanel } from './components/DayPanel.tsx'
import { Settings } from './components/Settings.tsx'
import { UndoToast, type UndoAction } from './components/UndoToast.tsx'
import { Login } from './components/Login.tsx'

type Selection = { a: ISODate; b: ISODate }

export default function App() {
  const user = useUser()
  return user ? <Planner /> : <Login />
}

function Planner() {
  useEffect(startSync, [])
  const sync = useSyncStatus()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [view, setView] = useState<'month' | 'year'>('month')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [openDay, setOpenDay] = useState<ISODate | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null)

  const categories = useCategories()
  const stays = useStays()
  const places = usePlaces()
  const activities = useActivities()

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const activitiesByDay = useMemo(() => {
    const m = new Map<ISODate, Activity[]>()
    const sorted = [...activities].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title))
    for (const a of sorted) m.set(a.date, [...(m.get(a.date) ?? []), a])
    return m
  }, [activities])

  function onDayClick(d: ISODate) {
    setUndoAction(null)
    if (!selection) return setSelection({ a: d, b: d })
    if (selection.a !== selection.b) return setSelection({ a: d, b: d })
    if (d === selection.a) {
      setSelection(null)
      return setOpenDay(d)
    }
    setSelection(d < selection.a ? { a: d, b: selection.a } : { a: selection.a, b: d })
  }

  async function paint(categoryId: string | null) {
    if (!selection) return
    const undo = await repo.paint(selection.a, selection.b, categoryId)
    setSelection(null)
    setUndoAction({ message: categoryId ? `Colored as ${catById.get(categoryId)?.name}` : 'Cleared', undo })
  }

  const step = (n: number) => setMonth((m) => (view === 'month' ? addMonths(m, n) : addYears(m, n)))
  const closeDay = useCallback(() => setOpenDay(null), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const clearUndo = useCallback(() => setUndoAction(null), [])
  const openStay = openDay ? stayByDay(stays, openDay, openDay).get(openDay) : undefined

  return (
    <div className="app">
      <header className="top">
        <div className="nav">
          <button className="ghost icon" onClick={() => step(-1)} aria-label="Previous">‹</button>
          <h1 onClick={() => setMonth(startOfMonth(new Date()))} title="Go to today">
            {view === 'month' ? format(month, 'MMMM yyyy') : format(month, 'yyyy')}
          </h1>
          <button className="ghost icon" onClick={() => step(1)} aria-label="Next">›</button>
        </div>
        <div className="nav">
          <div className="toggle">
            <button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>Month</button>
            <button className={view === 'year' ? 'on' : ''} onClick={() => setView('year')}>Year</button>
          </div>
          <span className={`sync ${sync.state}`} title={sync.error}>
            {sync.state === 'offline' ? 'offline' : sync.state === 'error' ? 'sync error' : sync.state === 'syncing' ? 'syncing…' : ''}
          </span>
          <button className="ghost icon" onClick={() => setSettingsOpen(true)} aria-label="Settings">⚙</button>
        </div>
      </header>

      <div className="legend">
        {categories.map((c) => (
          <span key={c.id} style={{ '--cat': c.color } as React.CSSProperties}><i />{c.name}</span>
        ))}
      </div>

      {view === 'month' ? (
        <MonthView month={month} stays={stays} catById={catById} activitiesByDay={activitiesByDay} selection={selection} onDayClick={onDayClick} />
      ) : (
        <YearView
          year={month.getFullYear()}
          stays={stays}
          categories={categories}
          catById={catById}
          onPickMonth={(m) => { setMonth(m); setView('month') }}
        />
      )}

      {selection && view === 'month' && (
        <SelectionBar
          selection={selection}
          categories={categories}
          onPaint={paint}
          onDetails={() => { setOpenDay(selection.a); setSelection(null) }}
          onCancel={() => setSelection(null)}
        />
      )}

      {openDay && (
        <DayPanel
          date={openDay}
          stay={openStay}
          category={openStay ? catById.get(openStay.categoryId) : undefined}
          activities={activities.filter((a) => a.date === openDay)}
          places={places}
          onUndoable={setUndoAction}
          onClose={closeDay}
        />
      )}
      {settingsOpen && <Settings categories={categories} places={places} onClose={closeSettings} />}
      {undoAction && <UndoToast action={undoAction} onDone={clearUndo} />}
    </div>
  )
}
