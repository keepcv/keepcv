# @keepcv/db

## 0.5.0

### Minor Changes

- 59de987: Allow explicit removal of an unreferenced saved resume version. Snapshots and
  restore history keep their source versions. The working resume and career
  records stay intact.
- 86a09ce: Breaking migration history change. Fresh databases use one initial migration.
  Existing databases must explicitly adopt the baseline or restore into a new
  store from a backup made with the previous KeepCV version. Back up before
  running `keepcv upgrade-store`. See the database upgrade guide.
- fdf2dcb: Move deleted saved Versions to Recently deleted for 30 days and allow recovery
  without changing the working resume. Keep deleted Versions in native backups.
  The launcher removes expired Versions in bounded batches and drains maintenance
  tasks before closing the store.

### Patch Changes

- Updated dependencies [59de987]
- Updated dependencies [fdf2dcb]
  - @keepcv/core@0.8.0
  - @keepcv/schema@0.7.0

## 0.4.3

### Patch Changes

- Updated dependencies [68202c1]
  - @keepcv/core@0.7.0
  - @keepcv/schema@0.6.0

## 0.4.2

### Patch Changes

- Updated dependencies [c3c0ef1]
  - @keepcv/schema@0.5.0
  - @keepcv/core@0.6.0

## 0.4.1

### Patch Changes

- Updated dependencies
  - @keepcv/schema@0.4.0
  - @keepcv/core@0.5.0

## 0.4.0

### Minor Changes

- 9f5deba: Add a conversational home and contextual assistant with configurable model routes,
  reviewable resource changes, bounded edit permissions and native hosted research.
  Retain conversations, receipts and original PDF, image and UTF-8 attachments in
  native backups. Existing editing and export remain usable without a model service.

### Patch Changes

- Updated dependencies [9f5deba]
- Updated dependencies [9f5deba]
- Updated dependencies [9f5deba]
  - @keepcv/core@0.4.0
  - @keepcv/schema@0.3.0

## 0.3.1

### Patch Changes

- Updated dependencies [ce781cd]
- Updated dependencies [ce781cd]
  - @keepcv/schema@0.2.0
  - @keepcv/core@0.3.0

## 0.3.0

### Minor Changes

- 11a9291: Accept an optional cancellation signal on UnitOfWork.run and forward incoming
  Request signals from API content transactions. Server PostgreSQL cancels queued
  acquisition and active backend work, refuses late statements, and cleans up
  without replaying callbacks. Preserve operation errors through rollback failure
  and distinguish confirmed commits from ambiguous disconnects. PGlite checks
  cancellation at transaction and callback boundaries; lifecycle work keeps its
  independent defaults.

### Patch Changes

- 11a9291: Bound every native archive INSERT by the emitted parameter budget for server
  PostgreSQL and PGlite, including PGlite's lower effective protocol ceiling.
  Large archives import atomically without dropping historical Revisions or
  changing native ids, canonical phrasings, current Revision pointers or the
  empty-store policy.
- Updated dependencies [11a9291]
  - @keepcv/core@0.2.0

## 0.2.2

### Patch Changes

- 3252841: Handle idle PostgreSQL pool errors without unhandled process errors or raw diagnostics. Keep checked-out disconnects within the store lifecycle, dispose of refused connections, and let later operations reconnect without replaying ambiguous transactions.

## 0.2.1

### Patch Changes

- Updated dependencies
  - @keepcv/core@0.1.4

## 0.2.0

### Minor Changes

- 07ef669: Add atomic, retry-safe owner provisioning and explicitly confirmed owner
  erasure outside the editing repositories. Preserve filled profiles on retries
  and recover from interrupted provisioning. Expose connection limits, connection
  and idle timeouts, statement timeouts and validated TLS CA configuration.
  Validate the configured TLS hostname for IP connections and prevent URL SSL
  parameters from overwriting that check.
  Run migration locking and migration SQL on the same connection, including
  single-connection pools, and make shutdown safe to await more than once.

### Patch Changes

- c0e1bf3: Revoke running password sessions when credentials change, bound concurrent
  sign-in attempts and request bodies, and keep private API responses out of caches.
  Protect launcher data and native backups with private filesystem permissions.

  Reject fetching CSS in new designs after decoding escapes, preserve older CSS
  in native archives, and omit unsafe CSS when rendering with a warning. Exported
  HTML and site files carry a Content Security Policy.

  Bound DOCX inflation and browser source files, move Word extraction to a
  cancellable worker, and update dependencies with security fixes.

- 6b46294: Exclude source and declaration maps from npm packages while retaining runnable
  JavaScript and TypeScript declarations.

  Record current-resume exports in history, reject history capture for a stale
  preview, preserve formatting through phrasing edits and recovery, and retain
  pending settings across navigation and failed saves. Add phrasing comparison
  and reapply controls and isolate repeated titles in import review.

  Validate launcher Host and Origin before routing requests, apply a same-origin
  Content Security Policy, and require a declared public origin for network binds.
  Update installation and deployment documentation for the published launcher.

- Updated dependencies [c0e1bf3]
- Updated dependencies [6b46294]
  - @keepcv/schema@0.1.3
  - @keepcv/core@0.1.3

## 0.1.2

### Patch Changes

- Publish the complete package set under the @keepcv organization, with the launcher named @keepcv/cli and its executable still named keepcv. Use fresh matching internal versions after the library-only 0.1.1 publication.
- Updated dependencies
  - @keepcv/core@0.1.2
  - @keepcv/schema@0.1.2

## 0.1.1

### Patch Changes

- Publish the complete package set with matching internal dependencies after the partial 0.1.0 publication. Validate all existing registry versions against the reviewed tarballs before publication, and wait for registry propagation after each publish.
- Updated dependencies
  - @keepcv/core@0.1.1
  - @keepcv/schema@0.1.1

## 0.1.0

### Minor Changes

- 9b4555f: Add the PostgreSQL store: the Drizzle schema for the record store, its
  vocabulary, its editor state, the composition a resume is and its history; the
  migrations that create them; and the repositories implementing the port. The
  same schema and queries run on PGlite locally and on a server PostgreSQL, and
  the contract suite runs against both. `resume_version` and `phrasing_revision`
  are append-only, each held that way by a trigger.

### Patch Changes

- Always advance concurrency tokens, including edits within one millisecond or
  after the application clock moves backward, so stale writes are refused.
- Updated dependencies [9b4555f]
- Updated dependencies [d47dc1b]
- Updated dependencies [9b4555f]
  - @keepcv/core@0.1.0
  - @keepcv/schema@0.1.0
