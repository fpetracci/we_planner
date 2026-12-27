// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invertChanges, paintRange, stayByDay, weekendStats, type StayChanges } from './stays.ts'
import type { Stay } from './model.ts'

let n = 0
const id = () => `new${++n}`

function apply(stays: Stay[], start: string, end: string, cat: string | null): Stay[] {
  return applyChanges(stays, paintRange(stays, start, end, cat, id))
}
function applyChanges(stays: Stay[], { remove, put }: StayChanges): Stay[] {
  const putIds = new Set(put.map((s) => s.id))
  return [...stays.filter((s) => !remove.includes(s.id) && !putIds.has(s.id)), ...put].sort((a, b) => a.start.localeCompare(b.start))
}
const brief = (ss: Stay[]) => ss.map((s) => `${s.categoryId}:${s.start}..${s.end}`)

test('paints into empty calendar', () => {
  assert.deepEqual(brief(apply([], '2026-12-05', '2026-12-06', 'mine')), ['mine:2026-12-05..2026-12-06'])
})

test('reversed range is normalised', () => {
  assert.deepEqual(brief(apply([], '2026-12-06', '2026-12-05', 'mine')), ['mine:2026-12-05..2026-12-06'])
})

test('splits a stay painted in the middle', () => {
  const base: Stay[] = [{ id: 'a', start: '2026-12-01', end: '2026-12-10', categoryId: 'holidays' }]
  assert.deepEqual(brief(apply(base, '2026-12-04', '2026-12-05', 'hers')), [
    'holidays:2026-12-01..2026-12-03',
    'hers:2026-12-04..2026-12-05',
    'holidays:2026-12-06..2026-12-10',
  ])
})

test('trims overlaps and removes covered stays', () => {
  const base: Stay[] = [
    { id: 'a', start: '2026-12-01', end: '2026-12-03', categoryId: 'mine' },
    { id: 'b', start: '2026-12-05', end: '2026-12-06', categoryId: 'hers' },
    { id: 'c', start: '2026-12-08', end: '2026-12-12', categoryId: 'mine' },
  ]
  assert.deepEqual(brief(apply(base, '2026-12-03', '2026-12-09', 'elsewhere')), [
    'mine:2026-12-01..2026-12-02',
    'elsewhere:2026-12-03..2026-12-09',
    'mine:2026-12-10..2026-12-12',
  ])
})

test('merges adjacent same category and keeps note', () => {
  const base: Stay[] = [{ id: 'a', start: '2026-12-05', end: '2026-12-06', categoryId: 'hers', note: 'Bologna' }]
  const out = apply(base, '2026-12-07', '2026-12-08', 'hers')
  assert.deepEqual(brief(out), ['hers:2026-12-05..2026-12-08'])
  assert.equal(out[0].note, 'Bologna')
})

test('clearing a range', () => {
  const base: Stay[] = [{ id: 'a', start: '2026-12-01', end: '2026-12-10', categoryId: 'mine' }]
  assert.deepEqual(brief(apply(base, '2026-12-01', '2026-12-05', null)), ['mine:2026-12-06..2026-12-10'])
})

test('undo restores split, trimmed and merged stays', () => {
  const base: Stay[] = [
    { id: 'a', start: '2026-12-01', end: '2026-12-10', categoryId: 'holidays', note: 'trip' },
    { id: 'b', start: '2026-12-12', end: '2026-12-13', categoryId: 'hers' },
    { id: 'c', start: '2026-12-20', end: '2026-12-21', categoryId: 'mine' },
  ]
  for (const [start, end, cat] of [['2026-12-04', '2026-12-05', 'hers'], ['2026-12-09', '2026-12-11', 'hers'], ['2026-12-01', '2026-12-31', null]] as const) {
    const changes = paintRange(base, start, end, cat, id)
    const painted = applyChanges(base, changes)
    assert.deepEqual(applyChanges(painted, invertChanges(base, changes)), base)
  }
})

test('stayByDay clips to window', () => {
  const m = stayByDay([{ id: 'a', start: '2026-11-28', end: '2026-12-02', categoryId: 'mine' }], '2026-12-01', '2026-12-31')
  assert.deepEqual([...m.keys()], ['2026-12-01', '2026-12-02'])
})

test('weekendStats counts saturdays', () => {
  const s = weekendStats([{ id: 'a', start: '2026-12-05', end: '2026-12-06', categoryId: 'hers' }], 2026)
  assert.equal(s.byCategory.get('hers'), 1)
  assert.equal(s.total, 52)
  assert.equal(s.unplanned, 51)
})
