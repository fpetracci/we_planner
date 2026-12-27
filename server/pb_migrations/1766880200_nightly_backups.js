/// <reference path="../pb_data/types.d.ts" />
// Nightly backup: at 03:00 PocketBase zips the whole database into pb_data/backups and
// keeps the last 7. On the Pi that folder is the USB disk (see deploy/compose.yaml), so a
// dead SD card doesn't take the backups with it. Restore from the dashboard: Settings → Backups.

migrate(
  (app) => {
    const settings = app.settings()
    settings.backups.cron = '0 3 * * *'
    settings.backups.cronMaxKeep = 7
    app.save(settings)
  },
  (app) => {
    const settings = app.settings()
    settings.backups.cron = ''
    app.save(settings)
  },
)
