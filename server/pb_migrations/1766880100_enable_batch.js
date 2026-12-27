/// <reference path="../pb_data/types.d.ts" />
// Allow the batch API (/api/batch): the app sends all queued changes in one request,
// which the server applies all-or-nothing, so nobody sees half of a change.

migrate(
  (app) => {
    const settings = app.settings()
    settings.batch.enabled = true
    settings.batch.maxRequests = 100
    app.save(settings)
  },
  (app) => {
    const settings = app.settings()
    settings.batch.enabled = false
    app.save(settings)
  },
)
