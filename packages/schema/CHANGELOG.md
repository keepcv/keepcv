# @keepcv/schema

## 0.7.0

### Minor Changes

- fdf2dcb: Move deleted saved Versions to Recently deleted for 30 days and allow recovery
  without changing the working resume. Keep deleted Versions in native backups.
  The launcher removes expired Versions in bounded batches and drains maintenance
  tasks before closing the store.

## 0.6.0

### Minor Changes

- 68202c1: Ask for sharing consent on the first send without losing the intended draft.
  Bind acknowledgment to the connected session and current processing scope.
  Support finite host containers, labeled host destinations/actions and structured
  failure recovery with server Retry-After. Advertise and enforce effective
  attachment-generation formats separately from stored originals. Export a shared
  SVG favicon and exercise installed hosted consumers.

## 0.5.0

### Minor Changes

- c3c0ef1: Add separately approved public page reads and explicit bounded external search
  and fetch engines. Require reported tool execution, observe external calls
  separately from tokens, and retain requested-page provenance on interrupted
  conversations. Document provider-side confinement limits and deployment
  limitations. Add a composer Web search toggle, capability availability and a
  per-turn switch that removes the search tool when disabled. Ordinary editing
  and export remain independent.

## 0.4.0

### Minor Changes

- Show assistant tool names and their purpose directly in the chat during execution and in saved replies. Preserve this optional activity in conversation history and native archives, including interrupted replies. Existing messages and custom model adapters remain compatible.

  Clarify that adding a Point creates its phrasing set, so the model does not propose creating the same set twice.
  Identify attached text files as source material so replies can attribute their contents correctly.
  Separate narration across tool steps into paragraphs in both live and saved messages.

## 0.3.0

### Minor Changes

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

## 0.2.0

### Minor Changes

- ce781cd: Add versioned Default and HTML template definitions, a bounded data-binding
  language, checked HTML/CSS/local assets and a source-file builder with selected
  resume data discovery. Ship Studio, Signal and Folio system templates, including
  two creative layouts. Keep system templates read-only and owned copies editable.

  Render HTML previews and exports in cancellable browser workers. Preserve legacy
  templates and pinned history, migrate native archives to v2 without rewriting
  manifests, and retain unavailable future types for source recovery and backups.

  Ignore initial blank iframe loads before printing and keep the print frame
  script-free.

## 0.1.3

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

## 0.1.2

### Patch Changes

- Publish the complete package set under the @keepcv organization, with the launcher named @keepcv/cli and its executable still named keepcv. Use fresh matching internal versions after the library-only 0.1.1 publication.

## 0.1.1

### Patch Changes

- Publish the complete package set with matching internal dependencies after the partial 0.1.0 publication. Validate all existing registry versions against the reviewed tarballs before publication, and wait for registry propagation after each publish.

## 0.1.0

### Minor Changes

- d47dc1b: Add the shared primitive vocabulary (`uuid`, `timestamp`, `partialDate`,
  `contentHash`, `richText`), the versioned export document with its forward
  migration registry, and the JSON Schema emitted from it.
- 9b4555f: Add the DTOs the rest of the store is written against: the profile, contact
  channels, organisations, records and their kind-specific fields, points,
  phrasings, tags, custom sections, role profiles, templates, resumes and their
  history. `ResumeDocument` is here too - the one shape that crosses every layer
  unchanged - alongside the `Intake` union a reader answers.
