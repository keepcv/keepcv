---
"@keepcv/schema": minor
"@keepcv/core": minor
"@keepcv/db": minor
"@keepcv/api": minor
"@keepcv/editor": minor
"@keepcv/cli": minor
---

Move deleted saved Versions to Recently deleted for 30 days and allow recovery
without changing the working resume. Keep deleted Versions in native backups.
The launcher removes expired Versions in bounded batches and drains maintenance
tasks before closing the store.
