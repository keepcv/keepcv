# @keepcv/interop

## 0.2.1

### Patch Changes

- Updated dependencies [59de987]
- Updated dependencies [fdf2dcb]
  - @keepcv/core@0.8.0
  - @keepcv/schema@0.7.0

## 0.2.0

### Minor Changes

- 68202c1: Ask for sharing consent on the first send without losing the intended draft.
  Bind acknowledgment to the connected session and current processing scope.
  Support finite host containers, labeled host destinations/actions and structured
  failure recovery with server Retry-After. Advertise and enforce effective
  attachment-generation formats separately from stored originals. Export a shared
  SVG favicon and exercise installed hosted consumers.

### Patch Changes

- Updated dependencies [68202c1]
  - @keepcv/core@0.7.0
  - @keepcv/schema@0.6.0

## 0.1.9

### Patch Changes

- Updated dependencies [c3c0ef1]
  - @keepcv/schema@0.5.0
  - @keepcv/core@0.6.0

## 0.1.8

### Patch Changes

- Updated dependencies
  - @keepcv/schema@0.4.0
  - @keepcv/core@0.5.0

## 0.1.7

### Patch Changes

- Updated dependencies [9f5deba]
- Updated dependencies [9f5deba]
- Updated dependencies [9f5deba]
  - @keepcv/core@0.4.0
  - @keepcv/schema@0.3.0

## 0.1.6

### Patch Changes

- Updated dependencies [ce781cd]
- Updated dependencies [ce781cd]
  - @keepcv/schema@0.2.0
  - @keepcv/core@0.3.0

## 0.1.5

### Patch Changes

- Updated dependencies [11a9291]
  - @keepcv/core@0.2.0

## 0.1.4

### Patch Changes

- Updated dependencies
  - @keepcv/core@0.1.4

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

- 9b4555f: Add the adapters for the formats other tools speak. `fromJsonResume`,
  `fromReactiveResume` and `fromRenderCv` read one in and answer an `Intake`;
  `toJsonResume`, `toDocx`, `toLatex` and `toTypst` write one out; and
  `lossOf(document, target)` counts what a given format would drop from this
  resume. The three typeset writers share one `toBlocks` seam, so a fourth adds
  a file rather than a second idea of what a resume is.

### Patch Changes

- Updated dependencies [9b4555f]
- Updated dependencies [d47dc1b]
- Updated dependencies [9b4555f]
  - @keepcv/core@0.1.0
  - @keepcv/schema@0.1.0
