---
"@keepcv/db": minor
"@keepcv/cli": minor
---

Breaking migration history change. Fresh databases use one initial migration.
Existing databases must explicitly adopt the baseline or restore into a new
store from a backup made with the previous KeepCV version. Back up before
running `keepcv upgrade-store`. See the database upgrade guide.
