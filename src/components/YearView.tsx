import { eachDayOfInterval, endOfMonth, format, getISODay, startOfMonth } from 'date-fns'
import type { Category, Stay } from '../model.ts'
import { stayByDay, toISO, weekendStats } from '../stays.ts'

interface Props {
  year: number
  stays: Stay[]
  categories: Category[]
  catById: Map<string, Category>
  onPickMonth: (m: Date) => void
}

export function YearView({ year, stays, categories, catById, onPickMonth }: Props) {
  const byDay = stayByDay(stays, `${year}-01-01`, `${year}-12-31`)
  const stats = weekendStats(stays, year)

  return (
    <div>
      <div className="stats">
        {categories.map((c) => (
          <div key={c.id} className="stat" style={{ '--cat': c.color } as React.CSSProperties}>
            <b>{stats.byCategory.get(c.id) ?? 0}</b> {c.name}
          </div>
        ))}
        <div className="stat muted"><b>{stats.unplanned}</b> unplanned</div>
      </div>
      <div className="year">
        {Array.from({ length: 12 }, (_, m) => {
          const first = new Date(year, m, 1)
          const days = eachDayOfInterval({ start: startOfMonth(first), end: endOfMonth(first) })
          return (
            <button key={m} className="mini" onClick={() => onPickMonth(first)}>
              <div className="mini-title">{format(first, 'MMMM')}</div>
              <div className="mini-grid">
                {Array.from({ length: getISODay(first) - 1 }, (_, i) => <span key={`pad${i}`} />)}
                {days.map((d) => {
                  const cat = catById.get(byDay.get(toISO(d))?.categoryId ?? '')
                  const wk = getISODay(d) >= 6
                  return <span key={d.getDate()} className={wk ? 'wk' : ''} style={cat ? { background: cat.color } : undefined} />
                })}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
