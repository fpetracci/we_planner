/// <reference path="../pb_data/types.d.ts" />
// Database schema for the planner. PocketBase runs each file in pb_migrations once,
// in filename order, and records it in its own table, so changing the schema later
// means adding a new file, not editing this one.

// Every logged-in user can read and write everything: it's a shared calendar for two.
const LOGGED_IN = '@request.auth.id != ""'

// The app creates records offline, so it picks the ids itself (UUIDs, plus the
// fixed ids of the default categories). Allow those instead of PocketBase's 15-char ids.
const idField = {
  name: 'id',
  type: 'text',
  primaryKey: true,
  system: true,
  required: true,
  min: 1,
  max: 64,
  pattern: '^[a-z0-9-]+$',
  autogeneratePattern: '[a-z0-9]{15}',
}
const DATE = '^\\d{4}-\\d{2}-\\d{2}$'
const text = (name, extra = {}) => ({ name, type: 'text', max: 2000, ...extra })

const collections = [
  {
    name: 'categories',
    fields: [text('name', { required: true, max: 100 }), text('color', { required: true, pattern: '^#[0-9a-fA-F]{6}$' }), { name: 'order', type: 'number', onlyInt: true }],
  },
  {
    name: 'stays',
    fields: [text('start', { required: true, pattern: DATE }), text('end', { required: true, pattern: DATE }), text('categoryId', { required: true, max: 64 }), text('note')],
    indexes: ['CREATE INDEX idx_stays_start ON stays (start)'],
  },
  {
    name: 'places',
    fields: [text('name', { required: true, max: 200 }), text('address'), text('link')],
  },
  {
    name: 'activities',
    fields: [
      text('date', { required: true, pattern: DATE }),
      text('title', { required: true, max: 200 }),
      text('time', { pattern: '^(\\d{2}:\\d{2})?$' }),
      text('placeId', { max: 64 }),
      text('notes'),
      { name: 'done', type: 'bool' },
    ],
    indexes: ['CREATE INDEX idx_activities_date ON activities (date)'],
  },
]

const DEFAULT_CATEGORIES = [
  { id: 'mine', name: 'Home A', color: '#4f8cff', order: 0 },
  { id: 'hers', name: 'Home B', color: '#ff5c8a', order: 1 },
  { id: 'elsewhere', name: 'Somewhere else', color: '#2bb673', order: 2 },
  { id: 'holidays', name: 'Holidays', color: '#ffb020', order: 3 },
]

migrate(
  (app) => {
    for (const c of collections) {
      app.save(
        new Collection({
          type: 'base',
          name: c.name,
          listRule: LOGGED_IN,
          viewRule: LOGGED_IN,
          createRule: LOGGED_IN,
          updateRule: LOGGED_IN,
          deleteRule: LOGGED_IN,
          fields: [idField, ...c.fields],
          indexes: c.indexes ?? [],
        }),
      )
    }

    const categories = app.findCollectionByNameOrId('categories')
    for (const data of DEFAULT_CATEGORIES) {
      const record = new Record(categories)
      record.load(data)
      app.save(record)
    }

    // Accounts are created by the admin only (no public sign-up). Logins last 30 days
    // and are renewed each time the app opens, so opening it weekly keeps you logged in.
    const users = app.findCollectionByNameOrId('users')
    users.createRule = null
    users.authToken.duration = 30 * 24 * 60 * 60
    app.save(users)
  },
  (app) => {
    for (const c of [...collections].reverse()) app.delete(app.findCollectionByNameOrId(c.name))
    const users = app.findCollectionByNameOrId('users')
    users.createRule = ''
    users.authToken.duration = 7 * 24 * 60 * 60
    app.save(users)
  },
)
