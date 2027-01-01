# @keepcv/core

## 0.8.0

### Minor Changes

- 59de987: Allow explicit removal of an unreferenced saved resume version. Snapshots and
  restore history keep their source versions. The working resume and career
  records stay intact.
- fdf2dcb: Move deleted saved Versions to Recently deleted for 30 days and allow recovery
  without changing the working resume. Keep deleted Versions in native backups.
  The launcher removes expired Versions in bounded batches and drains maintenance
  tasks before closing the store.

### Patch Changes

- Updated dependencies [fdf2dcb]
  - @keepcv/schema@0.7.0

## 0.7.0

### Minor Changes

- 68202c1: Ask for sharing consent on the first send without losing the intended draft.
  Bind acknowledgment to the connected session and current processing scope.
  Support finite host containers, labeled host destinations/actions and structured
  failure recovery with server Retry-After. Advertise and enforce effective
  attachment-generation formats separately from stored originals. Export a shared
  SVG favicon and exercise installed hosted consumers.

### Patch Changes

- Updated dependencies [68202c1]
  - @keepcv/schema@0.6.0

## 0.6.0

### Minor Changes

- c3c0ef1: Add separately approved public page reads and explicit bounded external search
  and fetch engines. Require reported tool execution, observe external calls
  separately from tokens, and retain requested-page provenance on interrupted
  conversations. Document provider-side confinement limits and deployment
  limitations. Add a composer Web search toggle, capability availability and a
  per-turn switch that removes the search tool when disabled. Ordinary editing
  and export remain independent.

### Patch Changes

- Updated dependencies [c3c0ef1]
  - @keepcv/schema@0.5.0

## 0.5.0

### Minor Changes

- Show assistant tool names and their purpose directly in the chat during execution and in saved replies. Preserve this optional activity in conversation history and native archives, including interrupted replies. Existing messages and custom model adapters remain compatible.

  Clarify that adding a Point creates its phrasing set, so the model does not propose creating the same set twice.
  Identify attached text files as source material so replies can attribute their contents correctly.
  Separate narration across tool steps into paragraphs in both live and saved messages.

### Patch Changes

- Updated dependencies
  - @keepcv/schema@0.4.0

## 0.4.0

### Minor Changes

- 9f5deba: Bound process-local proposal, grant and revocation state. Reclaim committed
  admissions, expire pending review authority and grants, and retire a runtime
  instead of forgetting revoked scopes at capacity. Make close terminal while
  preserving durable receipt replay in a fresh authorized runtime.

  Report Stop against an unowned running lease as 409 with expiry guidance. Local
  cancellation never clears another process's lease or reverses committed changes;
  the editor displays that guidance without claiming completion.

- 9f5deba: Expose consumer-controlled assistant presentation, trusted authorization scopes,
  ongoing authorization and cancellation, effective file/turn limits and bounded
  provider usage reporting. Keep existing conversations, original attachments,
  ordinary editing and export accessible when generation is disabled. Preserve
  custom model compatibility and document process-local authority and commit races.

  Improve the conversation experience with readable change previews, accessible
  message/status feedback, keyboard submission, correction drafts, copy controls
  and duplicate-decision protection.

- 9f5deba: Add a conversational home and contextual assistant with configurable model routes,
  reviewable resource changes, bounded edit permissions and native hosted research.
  Retain conversations, receipts and original PDF, image and UTF-8 attachments in
  native backups. Existing editing and export remain usable without a model service.

### Patch Changes

- Updated dependencies [9f5deba]
- Updated dependencies [9f5deba]
  - @keepcv/schema@0.3.0

## 0.3.0

### Minor Changes

- ce781cd: Create reusable templates with a visual builder, explicit saving, undo/redo,
  recovery and sample or real-resume previews. Add six read-only system designs
  while preserving original templates for existing resumes and history.

  Simplify resume Design around the paper, stage template choices before Apply,
  preserve fit settings across template changes, and keep PDF export in the
  workspace header with other formats in a separate dialog. Fix preview margins
  and add zoom and page navigation.

### Patch Changes

- Updated dependencies [ce781cd]
  - @keepcv/schema@0.2.0

## 0.2.0

### Minor Changes

- 11a9291: Accept an optional cancellation signal on UnitOfWork.run and forward incoming
  Request signals from API content transactions. Server PostgreSQL cancels queued
  acquisition and active backend work, refuses late statements, and cleans up
  without replaying callbacks. Preserve operation errors through rollback failure
  and distinguish confirmed commits from ambiguous disconnects. PGlite checks
  cancellation at transaction and callback boundaries; lifecycle work keeps its
  independent defaults.

## 0.1.4

### Patch Changes

- Include default profile and record summaries in wording usage, counting live
  resumes and hidden entries while excluding removed and archived content.
- Stop requesting end dates for single-date records and languages.

## 0.1.3

### Patch Changes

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

## 0.1.2

### Patch Changes

- Publish the complete package set under the @keepcv organization, with the launcher named @keepcv/cli and its executable still named keepcv. Use fresh matching internal versions after the library-only 0.1.1 publication.
- Updated dependencies
  - @keepcv/schema@0.1.2

## 0.1.1

### Patch Changes

- Publish the complete package set with matching internal dependencies after the partial 0.1.0 publication. Validate all existing registry versions against the reviewed tarballs before publication, and wait for registry propagation after each publish.
- Updated dependencies
  - @keepcv/schema@0.1.1

## 0.1.0

### Minor Changes

- 9b4555f: Add the domain layer: `compile()` and the presenter per record kind that give
  every entry the same slots, the selectors screens read a cached store through,
  `composition()`, `search()` and `overview()`, fractional sort keys, `paginate`
  and `lengthBudget`, and `captureManifest` with `renderManifest`. It performs no
  I/O, so it runs unchanged in Node and in the browser.

### Patch Changes

- Updated dependencies [d47dc1b]
- Updated dependencies [9b4555f]
  - @keepcv/schema@0.1.0
