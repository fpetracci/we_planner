import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import type { Category, ISODate } from '../model.ts'

interface Props {
  selection: { a: ISODate; b: ISODate }
  categories: Category[]
  onPaint: (categoryId: string | null) => void
  onDetails: () => void
  onCancel: () => void
}

export function SelectionBar({ selection, categories, onPaint, onDetails, onCancel }: Props) {
  const single = selection.a === selection.b
  const days = differenceInCalendarDays(parseISO(selection.b), parseISO(selection.a)) + 1
  const label = single
    ? format(parseISO(selection.a), 'EEE d MMM')
    : `${format(parseISO(selection.a), 'd MMM')} – ${format(parseISO(selection.b), 'd MMM')} · ${days} days`

  return (
    <div className="bar">
      <div className="bar-head">
        <strong>{label}</strong>
        <span className="hint">{single ? 'Tap another day to select a range, or tap again for details' : ''}</span>
      </div>
      <div className="chips">
        {categories.map((c) => (
          <button key={c.id} className="chip" style={{ '--cat': c.color } as React.CSSProperties} onClick={() => onPaint(c.id)}>
            {c.name}
          </button>
        ))}
        <button className="chip ghost" onClick={() => onPaint(null)}>Clear</button>
      </div>
      <div className="bar-actions">
        {single && <button onClick={onDetails}>Day details</button>}
        <button className="ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
