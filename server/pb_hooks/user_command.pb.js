/// <reference path="../pb_data/types.d.ts" />
// Adds a console command to create app users (or reset their password), like the built-in
// `pocketbase superuser upsert`:
//
//   docker compose exec planner pocketbase user upsert EMAIL PASSWORD
//
// Handy because there is no public sign-up, and password managers often fill the
// dashboard form in a way it doesn't notice.

$app.rootCmd.addCommand(
  new Command({
    use: 'user',
    short: 'Manage app users',
  }),
)

$app.rootCmd.commands().find((c) => c.name() === 'user').addCommand(
  new Command({
    use: 'upsert',
    short: 'Create an app user, or update the password if the email exists: user upsert EMAIL PASSWORD',
    run: (cmd, args) => {
      if (args.length !== 2) return console.error('usage: user upsert EMAIL PASSWORD')
      const [email, password] = args
      let record
      try {
        record = $app.findAuthRecordByEmail('users', email)
      } catch {
        record = new Record($app.findCollectionByNameOrId('users'))
        record.setEmail(email)
      }
      record.setPassword(password)
      record.setVerified(true)
      $app.save(record)
      console.log(`Saved user "${email}"`)
    },
  }),
)
