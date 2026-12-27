import { useState } from 'react'
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import type { Activity, Category, ISODate, Stay } from '../model.ts'
import { stayByDay, toISO } from '../stays.ts'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface Props {
  month: Date
  stays: Stay[]
  catById: Map<string, Category>
  activitiesByDay: Map<ISODate, Activity[]>
  selection: { a: ISODate; b: ISODate } | null
  onDayClick: (d: ISODate) => void
}

export function MonthView({ month, stays, catById, activitiesByDay, selection, onDayClick }: Props) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  })
  const byDay = stayByDay(stays, toISO(days[0]), toISO(days[days.length - 1]))
  const [today] = useState(() => toISO(new Date()))

  return (
    <div className="month">
      {WEEKDAYS.map((w, i) => (
        <div key={w} className={`weekday ${i >= 5 ? 'weekend' : ''}`}>{w}</div>
      ))}
      {days.map((d, i) => {
        const iso = toISO(d)
        const cat = catById.get(byDay.get(iso)?.categoryId ?? '')
        const selected = selection && iso >= selection.a && iso <= selection.b
        const acts = activitiesByDay.get(iso) ?? []
        const classes = [
          'day',
          i % 7 >= 5 && 'weekend',
          !isSameMonth(d, month) && 'outside',
          iso === today && 'today',
          selected && 'selected',
        ].filter(Boolean).join(' ')
        return (
          <button
            key={iso}
            className={classes}
            style={cat ? ({ '--cat': cat.color } as React.CSSProperties) : undefined}
            data-cat={cat ? '' : undefined}
            title={cat?.name}
            onClick={() => onDayClick(iso)}
          >
            <span className="num">{format(d, 'd')}</span>
            {/* Render up to 3 titles; CSS hides extras on narrow screens and picks the matching "+N". */}
            {acts.length > 0 && (
              <span className="acts">
                {acts.slice(0, 3).map((a) => (
                  <span key={a.id} className={`act ${a.done ? 'done' : ''}`}>{a.title}</span>
                ))}
                {acts.length > 1 && <span className="more narrow">+{acts.length - 1}</span>}
                {acts.length > 3 && <span className="more wide">+{acts.length - 3}</span>}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
