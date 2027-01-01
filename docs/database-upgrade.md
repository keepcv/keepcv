# Upgrading to the database baseline

The database package now installs the current schema in one initial migration.
If you used an older version of KeepCV, ordinary startup refuses the old
migration history and leaves the store in place.

## Local launcher

1. Stop KeepCV. With your previous version, run
   `keepcv backup --data-dir OLD --out keepcv-backup.json`. Keep a separate copy
   of the stopped data directory, including its settings.
2. With the new version, run `keepcv upgrade-store --data-dir OLD`. If the
   database has the complete previous migration history and the expected schema,
   this records the baseline without changing your career data or settings.
3. Start KeepCV with `--data-dir OLD` and verify your data before removing the
   backup. If adoption refuses the store, use the new version to run
   `keepcv restore --from keepcv-backup.json --data-dir NEW` into a new directory.
   Configure sign-in and launcher settings for the new directory.

The JSON backup carries the native career archive. Retain the original directory
to recover launcher settings or local data outside that archive.

## Database package

Use `store.migrate()` for new and current stores. To adopt a terminal legacy
PostgreSQL or PGlite database, stop writers, take and verify a restorable backup,
and call `store.migrate({ adoptLegacy: true })` with the migration role. This
checks the previous migration receipts and the career schema before changing
the ledger. Databases with partial, unknown, or modified histories are refused.
The last complete legacy history ends at `0018_resume_version_trash` and is
available in source at commit `dda79085c60e04df7ef48e2d7d9ebc7b61794135`.
For databases on an earlier history, finish that chain with a build from that
revision or use the application's supported backup and restore procedure.

Use a restored pre-upgrade backup when rolling back to an earlier application
version. Keep both the backup and a copy of any data written after the upgrade.
