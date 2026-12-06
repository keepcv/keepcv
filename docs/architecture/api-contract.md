# API Contract

> The boundary between `apps/web` and `@keepcv/api`, and the one anything else
> that serves this store has to hold to.
> Companion: [`data-model.md`](data-model.md),
> [`application-structure.md`](application-structure.md).

---

## 1. Why this is a first-class artifact

A store people run themselves is a store whose client and server drift out of
step, so the boundary between them is designed, documented and versioned rather
than emitted as a side effect of one client's shape.

---

## 2. Conventions

**Versioning.** All routes are under `/v1/`. Mismatched client and server builds
are the normal state of self-hosted software.

**Transport.** JSON over HTTP, validated against the same Zod schemas the client
uses. An OpenAPI document is generated from those schemas and served at
`/v1/openapi.json`.

**Errors.** RFC 9457 `application/problem+json`, always:

```jsonc
{
  "type": "https://keepcv.app/problems/validation-failed",
  "title": "Validation failed",
  "status": 422,
  "detail": "phrasing.body: link nesting exceeds maximum depth",
  "instance": "/v1/phrasings/019...",
  "errors": [{ "path": "body[0].c[0].href", "code": "invalid_scheme" }]
}
```

The client renders typed problems. No string parsing, ever.

`createApi` accepts optional `reportUnexpectedError`, also the third argument
to `problemFor`. Omission retains `console.error`; `null` disables reporting;
an `UnexpectedErrorReporter` receives the original unexpected error and may
return void or a promise. Adapter errors and their causes may contain authored
content or SQL parameters, so the caller decides what to report. No request or
authentication data is added. Expected problems never invoke the reporter.
Synchronous throws and promise rejections from reporting are ignored without
falling back to console or delaying the response. Reporting does not change
generic 500 problems or expected validation, conflict, stale-write, restore and
export-change problems.

**Concurrency.** Mutations carry the `updated_at` they were based on. A mismatch
returns `409` *with the current server state*, so the UI can present a comparison
rather than discarding one side silently. It travels beside the changes rather
than among them:

```jsonc
{ "expectedUpdatedAt": "2026-03-01T09:12:44.317Z", "patch": { "title": "Engine" } }
```

Merging it into the patch would not survive a record, whose patch is a union
discriminated on `kind` and so has no single object to add a key to; and a
resource that ever gained a field of that name would shadow it. `DELETE` and
`restore` carry the token alone, having nothing to patch.

The header is deliberately not used: `If-Unmodified-Since` has second
granularity and `updated_at` is milliseconds, so half of every comparison would
match a write it should have refused.

Every token-checked mutation advances `updated_at` by at least one millisecond,
even when the application clock has not advanced. The token cannot be reused
by a second write against the earlier state.

**Idempotency.** Creates accept a client-generated UUIDv7 as the resource id, so
a retried create cannot duplicate a row - no idempotency-key header needed. It is
not silently idempotent: the second one is refused by the primary key as a
`constraint-violated` problem, because a client reusing an id with different data
is a bug, and answering with the row already there would hide it and lose the
write.

**Refused writes.** Some rules only the store can enforce - a sort key already
taken, a parent that does not exist, a column a record kind may not carry. These
come back as `constraint-violated` naming the constraint: `409` for a uniqueness
clash, since the caller resolves it by re-reading, and `422` otherwise, since the
request was already wrong when it was sent. A driver error must never reach the
client: a caller mistake reported as `500` sends everybody looking in the wrong
place.

**Partial updates.** `PATCH` with a sparse body. Absent means unchanged; an
explicit `null` clears. Load-bearing given how many nullable fields the model has
by design (data-model.md P-A).

**Pagination.** Cursor-based on `(sort_key, id)` or `(updated_at, id)`; UUIDv7's
time ordering makes the cursor stable. Most endpoints will never paginate, but a
list is `{ "items": [...] }` from the first version so `nextCursor` can arrive
alongside it rather than replacing a bare array.

**Archive vs purge.** `DELETE` archives and `POST /v1/{resource}/{id}/restore`
undoes it - restoring is not a `PATCH`, because `archived_at` belongs to the
store and no patch body may name it. Archived rows are a filter and never a
hiding place: `?archived=include` puts them back in a list, and reading one by id
ignores the flag entirely, so a link to an archived row always resolves.

Purging is `POST /v1/{resource}/{id}/purge` with explicit confirmation -
deliberately not reachable by an accidental `DELETE`.

**Authentication.** `createApi` takes an `authenticate` function and knows
nothing else about it: whatever serves the API decides how a request names an
owner (#6). Route handlers see an ambient owner scope and never accept an owner
id from the caller.

`/v1/openapi.json` is the one route outside the guard. It describes the contract
rather than exposing any of the store, and the tooling that reads it has not been
handed a token yet.

---

## 3. Resources

```
GET    /v1/store                       whole-store boot payload - CURRENT state only

GET    /v1/profile                     PATCH /v1/profile
CRUD   /v1/contact-channels
CRUD   /v1/organisations
CRUD   /v1/custom-sections             headings the built-in kinds do not cover

CRUD   /v1/records                     ?kind=&tag=&archived=
GET    /v1/records/:id
GET    /v1/records/:id/usage           which resume versions printed it
GET    /v1/records/:id/tags            the tags it carries
PUT    /v1/records/:id/tags/:tagId     idempotent
DELETE /v1/records/:id/tags/:tagId

CRUD   /v1/record-links                ?recordId=&archived=  uniform, any kind
CRUD   /v1/record-fields               ?recordId=&archived=  uniform, any kind

CRUD   /v1/points                      ?recordId=&tag=&confidence=&archived=
GET    /v1/points/:id/records          the records it also relates to
PUT    /v1/points/:id/records/:recordId   secondary parent; idempotent
DELETE /v1/points/:id/records/:recordId
GET    /v1/points/:id/usage            which resume versions printed it
GET    /v1/points/:id/tags             the tags it carries
PUT    /v1/points/:id/tags/:tagId      idempotent
DELETE /v1/points/:id/tags/:tagId
CRUD   /v1/metrics                     ?pointId=&archived=
CRUD   /v1/evidence                    ?pointId=&archived=  never rendered

CRUD   /v1/phrasing-sets               created holding their first wording
PATCH  /v1/phrasing-sets/:id           canonicalPhrasingId - not purpose
CRUD   /v1/phrasings                   ?phrasingSetId=&archived=
PATCH  /v1/phrasings/:id               label, variant, sortKey - not text
POST   /v1/phrasings/:id/revisions     append; the only way text changes
GET    /v1/phrasings/:id/revisions     history

PUT    /v1/drafts/:targetKind/:targetId/:field   { body }  - no If-Match
DELETE /v1/drafts/:targetKind/:targetId/:field

CRUD   /v1/saved-filters               ?subject=&archived=
CRUD   /v1/tags                        ?archived=
POST   /v1/tags/:id/merge              { expectedUpdatedAt, intoTagId }

CRUD   /v1/role-profiles               ?archived=
GET    /v1/role-profiles/:id/tags      the words it selects by
PUT    /v1/role-profiles/:id/tags/:tagId    idempotent
DELETE /v1/role-profiles/:id/tags/:tagId
POST   /v1/role-profiles/:id/apply     { resumeId } - places what it selects

CRUD   /v1/templates                   ?archived=   the user's designs; the
                                                    shipped ones are in the build
CRUD   /v1/resumes                     ?archived=
CRUD   /v1/resume-sections             ?resumeId=&archived=
CRUD   /v1/resume-entries              ?resumeId=&resumeSectionId=&archived=
CRUD   /v1/resume-entry-points         ?resumeId=&resumeEntryId=&archived=
GET    /v1/resumes/:id/contact-channels          the overrides this resume carries
PUT    /v1/resumes/:id/contact-channels/:channelId  { isVisible }; idempotent
DELETE /v1/resumes/:id/contact-channels/:channelId  revert to the channel's default
GET    /v1/resumes/:id/document        ?locale=  compiled ResumeDocument
POST   /v1/resumes/:id/derive          { id, name } - a new resume from this one

GET    /v1/resume-versions             ?resumeId=
POST   /v1/resume-versions             { id, resumeId, trigger, expectedDocumentHash?, locale? } - the store captures the manifest
GET    /v1/resume-versions/diff        ?a=&b=  only what differs, wordings resolved
GET    /v1/resume-versions/:id         the version and the manifest it pinned
GET    /v1/resume-versions/:id/document          what it said, in the words it pinned
POST   /v1/resume-versions/:id/restore { id } - the version this appends
CRUD   /v1/resume-snapshots            ?resumeId=&archived=

GET    /v1/export                      the whole store, natively
POST   /v1/import                      all or nothing, into an empty store
POST   /v1/intake                      { intake, decisions } - a resume another tool wrote
```

### What is deliberately not a route

**If the caller already holds every input, it is a function, not a route.** A
route would ship data to the machine it came from and answer with something the
caller could have computed - and `@keepcv/core` and `@keepcv/render` run
unchanged in the browser, so there is nowhere the answer could only be reached.
This excludes six things that look like routes and are not:

| Not a route | It is | Because |
|---|---|---|
| `/v1/render` | `renderHtml(document)` in `@keepcv/render` | the app calls it on the document it compiled in the tab; `keepcv render` calls it on one compiled from the store |
| `/v1/lint` | `lint({ document, html })` in `@keepcv/ats-lint` | the caller holds both by the time it wants a verdict |
| `/v1/search` | `search(store, query)` in `@keepcv/core` | it also removes the round trip per keystroke that search-as-you-type cannot afford, so `/v1/records` takes no `?q=` either |
| `/v1/resumes/:id/composition` | `composition(store, resumeId)` | every row is in the boot payload, and the preview would otherwise resolve a resume twice, once per side |
| `/v1/store/summary` | counts, recent activity and every nudge, as selectors | the same numbers derived twice drift the first time a rule changes on one side only |
| `/v1/export?format=` | `toJsonResume`, `toDocx`, `toLatex` and `toTypst` in `@keepcv/interop`, with `lossOf(document, target)` naming what each drops | the native export is a whole-store read, genuinely the server's; the others describe a *resume*, and two answers of different shapes behind one query parameter is the wrong route either way |

**Three writes are the exception, and their plans are made server-side.**
`/v1/intake`, `/v1/resumes/:id/derive` and `/v1/role-profiles/:id/apply` each
have a pure planner in `@keepcv/core` - `importPlan`, `derivePlan` and
`roleProfilePlan(store, resumeId, roleProfileId)` - and each route re-plans
from what it was sent and applies in one transaction. A client-computed list of
rows to write is a client deciding what the store contains. Applying a role
profile answers what it *placed* rather than the resume: it is additive, never
takes anything off, and applying one twice writes nothing the second time.

**There is no `/v1/backup/*`.** `status`, `now` and `restore` would each have
handed `createApi` a filesystem, the one thing it is built not to have. The
mirror is the launcher's: `keepcv serve` writes a readable copy beside the data
directory on start, on a timer and on stop; `keepcv backup` and `keepcv restore`
do the same on demand. The app reaches it through `/v1/export` and
`/v1/import` (`application-structure.md` #5.9).

**There is no `/v1/custom-sections/:id/entries`.** What prints under a custom
heading is a `record` of kind `custom_entry`, created and listed through
`/v1/records` like every other kind; the section id is a field of the record, and
moving an entry between headings is a `PATCH` of it.

### Flat, nested, and why

**A row with an id of its own is a flat collection**, narrowed by `?pointId`,
`?recordId` or `?resumeId`: metrics, evidence, links, fields and all three levels
of a resume's composition. The store keys each by its own id alone, so a parent
in the path would be an identifier no query reads and the row could contradict -
`/v1/records/A/links/L` where `L` belongs to `B` has to mean something, and every
answer is worse than not being able to ask. It also keeps one path family per
resource instead of a nested one for the collection and a flat one for the item.

**Nesting is reserved for what has no id of its own** - a pair that *is* the row,
or an append. Those carry no body and no concurrency token, since a repeat has
nothing to change, and a `DELETE` of a pair that was never there is the same
`204`:

- `PUT /v1/points/:id/records/:recordId` - a secondary parent. Linking the record
  the point already prints under is a `409`: the primary already says it
  (data-model.md I16).
- `PUT /v1/records/:id/tags/:tagId`, `PUT /v1/points/:id/tags/:tagId`,
  `PUT /v1/role-profiles/:id/tags/:tagId` - a tag is assigned from the side that
  carries it. The tag named is a `422` when it does not exist and the subject is
  a `404`: the subject of the request is the row in the path.
- `PUT /v1/resumes/:id/contact-channels/:channelId` - an override, carrying only
  `isVisible`. `DELETE` is a revert to the channel's own `isDefaultVisible`
  rather than a hide, so clearing one that was never overridden is the same
  `204`. A channel with no row prints by its own default, which is why creating a
  resume writes none of them.
- `POST /v1/phrasings/:id/revisions` - appended to a phrasing rather than created
  in a collection.

The two nested *lists* answer `404` for a parent that does not exist: an empty
list would read as "this point relates to nothing" or "this phrasing has never
said anything", and neither is a state the store can be in.

### Notes on the rest

- **There is no `move` route.** A move is a `PATCH` of `sortKey`, which the
  sparse-patch rule already covers, and a second way to do it would be a second
  thing to keep correct. Which phrasing is canonical is a `PATCH` of the set for
  the same reason - there is no `.../canonical`.
- **A composition row is never moved between resumes.** `resumeId` - and a
  section's `kind` - are what the row was created as, and no patch schema has a
  key for them, so a body naming one has it dropped at the boundary. Moving an
  entry to another resume is adding it there and archiving it here; the two
  resumes then hold their own phrasing choices, which is the point.
- **A record patch naming the wrong kind is a `422`, not a `409`.** A kind never
  changes, so the request was already wrong when it was sent; the error points at
  `patch.kind`.
- **A point's primary parent is a `PATCH` of the point.** Setting it to a record
  that is currently a secondary link removes the link in the same transaction.
- **A tag's `slug` is derived and appears in no input.** It is the projection its
  uniqueness is enforced on, so the store computes it from the label on every
  write; a body carrying one has it dropped at the boundary. A second label
  projecting to a slug already taken is a `409` naming `tag_slug_unique`.
- **`POST /v1/tags/:id/merge` carries the concurrency token of the tag being
  merged away**, since that is the row it archives. Merging a tag into itself is
  a `422` pointing at `intoTagId` - nothing changed under the caller, and
  re-reading would not help.
- **A draft is addressed by what it drafts.** The target is its identity, so
  there is no id to put in a path, and no `GET`: every draft arrives in the boot
  payload, and an editor asking per field would be a round trip answering "no"
  nearly every time. `PUT` carries no concurrency token - the next keystrokes are
  meant to replace the last ones - and `DELETE` of a field with no draft is the
  same `204`. A target that does not exist is a `404`; a `targetKind` outside the
  vocabulary, or a `field` that is not a plain path segment, is a `422`.
- **`PATCH /v1/phrasings/:id` cannot change text**, which makes the append-only
  rule structural rather than a convention someone can forget. `POST
  .../revisions` is the only write in the whole API carrying no concurrency
  token: appending cannot conflict, two people appending different wordings must
  both keep their text, and posting text the phrasing already holds returns the
  revision that already says it.
- **Phrasing sets and phrasings are ordinary collections.** A set is created
  holding its first wording, so there is no `POST /v1/phrasing-sets/:id/phrasings`
  - a further wording is a `POST /v1/phrasings` naming the set. Creating a point
  writes its set and first wording in the same transaction, so a client never
  creates one for a point itself.
- **A resume another tool wrote arrives reviewed, at `POST /v1/intake`.** Parsers
  are lossy and the data-entry cold start makes import survival-critical, so
  silently applying a mis-parsed resume over a real store would be unforgivable:
  the body carries the `Intake` and the decision taken on every row in it, and
  the user has seen both. Parsing is not on this surface at all - the browser
  reads the file in the tab, so a resume never leaves the machine. Every write is
  a create or a put-back, so applying one file twice writes nothing the second
  time.
- **The native format is a different route and applies directly.** It is not
  parsed and it does not merge: `POST /v1/import` requires the target to be empty
  and refuses with `store-not-empty` otherwise, so there is no clash to review and
  nothing a decision would say beyond "add all of it". A document written by an
  older build is migrated forward first; one written by a newer build is refused,
  because a mismatched pair of builds is the normal state of self-hosted software
  and half-reading a file is worse than not reading it.
- **`POST /v1/resumes/:id/derive` copies the selection, not the posting.** The
  composition and the template come across; the job it was aimed at does not,
  because the reason to start from another resume is that this one is going
  somewhere else.
- **`GET /v1/resumes/:id/document` exists for server-side export**, but the
  browser compiles its own preview locally from cached data via the same
  `compile()` (`application-structure.md` #7). It returns a uniform
  `ResumeDocument` (template-model.md), not the manifest: the manifest is
  storage-shaped, the document is template-shaped, and only the latter is a
  public contract. A resume that is not there is a `404`, which is what the
  selector's `undefined` becomes at the boundary.
- **`/v1/export` is never gated** by auth or entitlement state.

### The resume timeline

- **A version has no `PATCH` and no archive**, because it is immutable. It is
  keyed by its own id and narrowed by `?resumeId=`, for the reason links and
  fields are. A snapshot is an ordinary owned row - a label on a version - so it
  is the usual six routes, and starring, relabelling and unstarring are its
  create, patch and archive rather than three verbs of their own.
- **The manifest is captured by the store, not sent by the client.** A version
  records what the resume said, which the client is in no position to assert; the
  body carries the id, the resume and the trigger only. `POST` answers `201` with
  a new version, or `200` with the current one when the manifest has not moved
  since it was captured (data-model.md #9.2) - so a client that exports twice
  gets one timeline entry and can tell which happened. **Capture does not commit
  open drafts**: turning in-progress text into history as a side effect of
  pressing Export is the surprise drafts exist to prevent.
- **`GET /v1/resume-versions/:id/document`** compiles what a version said in the
  words it pinned, so sending an old one does not mean restoring it first.
- **`GET /v1/resume-versions/diff` is declared before
  `/v1/resume-versions/{id}`**, or the parameterised route claims it and the
  whole thing answers `422` on a word that is not a uuid. It compares any two
  versions, of one resume or of two; the answer is only what differs, and both
  are immutable, so it never goes stale. The pinned wordings come back
  **resolved to text**, because a diff whose reader has to fetch two revisions
  to find out what changed has not answered the question. It is a route rather
  than a selector - the exception to the table above - because manifests are
  the one thing the boot payload deliberately does not carry.
- **`POST /v1/resume-versions/:id/restore` writes the selection back and
  appends.** It never rewinds: what happened in between stays on the timeline
  and the new entry names the version it came from. The id in the body is the
  version it appends; the one in the path is the version it comes from. It
  answers `201` with that version and with **what it could not place** - a
  manifest names rows by id, and the store may no longer hold one - rather than
  refusing whole.

  **It puts back the selection, not the words.** A version pins
  `phrasing_revision_id`s; a resume selects a `phrasing`. So a restored
  composition prints whatever that phrasing says today, and the version keeps the
  text it recorded. Restoring is not a way to undo an edit to a point - that is
  what a phrasing's own history is for.

  **It leaves the record store alone** for the same reason: the manifest pins
  whole records so that history cannot be rewritten, not so that history can
  rewrite the present. What it writes is the resume's sections, entries, points,
  contact-channel overrides and target context.

### The boot payload

**`GET /v1/store` returns current state only** - no phrasing revision history and
no version manifests, which are fetched per subject on demand. The "the whole
store is only kilobytes" assumption holds for current state; revision history
grows without bound by design and must never be in the boot payload.
`GET /v1/export` is the opposite and carries everything, history included: an
export that drops superseded wordings is a delete, and I10 would not hold.

It answers the `Store` shape, with `phrasingRevisions` narrowed to the revision
each phrasing currently points at - so every point arrives with the words it
says, and none of the words it used to say. The export wraps `Archive`, which is
that shape plus `resumeVersions` and `resumeSnapshots`: two schemas, so that a
selector cannot read history off a payload that does not carry it.

**Drafts are in it.** They are not history: there is at most one per field and it
is the newest thing the user wrote, so they are bounded and current. The editor
has to know a draft is waiting before it opens, which is why the alternative - a
`GET` per field - is not the cheaper one.

**Archived rows are in it.** "Current" means "not history", not "not archived":
the archived filter is a client-side toggle over rows it already holds, and
making it a second request would put a network round trip in front of "where did
my old entry go".

---

## 4. The repository port

Defined as interfaces in `@keepcv/core` and implemented by `@keepcv/db`, on
PGlite locally and on server PostgreSQL.

```ts
interface Repositories {
  profile:        ProfileRepository;
  organisations:  OrganisationRepository;
  // A heading the built-in kinds do not cover. Its own repository, not a part of
  // the record one: a section outlives every entry in it.
  customSections: CustomSectionRepository;
  savedFilters:   SavedFilterRepository;
  roleProfiles:   RoleProfileRepository;
  // Only the user's designs. The shipped ones are in every build.
  templates:      TemplateRepository;
  // CareerRecord, not Record: the latter shadows TypeScript's built-in in every
  // file that imports it. The table is still `record`.
  records:        CareerRecordRepository;
  points:         PointRepository;
  // Sets, phrasings and revisions together: a set is created with its first
  // phrasing and that phrasing's first text, so none is ever written alone.
  phrasings:      PhrasingRepository;
  // The vocabulary and both sides of it: a tag outlives everything carrying it,
  // and rename and merge are operations on the word rather than on the rows.
  // There is no search repository - search is a selector in core (#3).
  tags:           TagRepository;
  resumes:        ResumeRepository;
  // Append-only, and the usage index projected out of every manifest it holds.
  versions:       ResumeVersionRepository;
  // Keyed by what it drafts rather than by an id: `save` overwrites and takes no
  // token, and `discard` is the one delete the store performs.
  drafts:         DraftRepository;
  // The native export, whole: `read` returns every row the owner has including
  // archived ones and its history, `load` puts one back with its ids and
  // timestamps intact.
  store:          StoreRepository;
}

interface UnitOfWork {
  run<T>(fn: (repos: Repositories) => Promise<T>, options?: UnitOfWorkOptions): Promise<T>;
}

interface UnitOfWorkOptions {
  signal?: CancellationSignal | undefined;
}
```

`CancellationSignal` is the structural abort-event contract exported by core;
native `AbortSignal` satisfies it without adding Node or DOM globals to core.
Omitting options preserves ordinary units. The API explicitly passes each
Request's signal to every content unit, including import and planned writes.
The host must propagate transport disconnects or deadlines to that Request.
Separate units remain separate transactions, even when called from another
unit. There is no ambient cancellation inheritance; pass the same signal when
both units should cancel, and allow enough pool slots for nested acquisitions.

On server PostgreSQL, abort before acquisition runs no callback. Queued slot
waits and connection startup can be cancelled. During work, abort prevents
further statements, cancels the checked-out backend through a separate bounded
control connection, and rolls the transaction back. Pending caller code is not
replayed or forcibly stopped; its later database calls are refused after the
unit closes. Synchronous caller code must yield for an abort event to run.
The adapter waits for cancellation and transaction cleanup before disposing of
that connection. Its listener cannot target a connection reused by another unit.

The first observed callback failure or cancellation during work is retained.
A failed rollback does not replace it; constraint failures still become domain
errors. Once COMMIT is dispatched, cancellation stops taking effect. An
acknowledged commit returns success even if the signal aborted during its reply.
A lost acknowledgment rejects with a database/connection error and can mean the
work committed. Neither cancellation nor a disconnect proves rollback when
cleanup cannot be acknowledged. Re-read before deciding whether to retry.

PGlite checks cancellation before transaction entry, before the callback and
before commit. Its in-process statements and pending caller code are not
preempted; rollback waits for that callback. Owner provisioning, permanent
erasure, migration and shutdown do not inherit content-request cancellation.

Rules:

- **No repository method accepts an owner id.** Scope comes from an ambient
  request context, so "forgot to scope this query" is structurally impossible
  rather than merely discouraged.
- **Read methods filter `archived_at is null` by default.** Including archived
  rows is an explicit option, never the default.
- **Multi-table operations run inside `UnitOfWork`**, which is the only way to
  reach a repository. Creating a point writes `point`, `phrasing_set`, `phrasing`
  and `phrasing_revision` and resolves two circular foreign keys along the way
  (data-model.md #5); a partial failure would leave a point with no text. Merging
  a tag moves both sides of the vocabulary and archives a row, for the same
  reason.
- **Metrics and evidence hang off `PointRepository`**, for the reason links and
  fields hang off `CareerRecordRepository`: nothing holds one without holding the
  point it belongs to.
- **A refused write raises `ConstraintViolationError`, never a driver error.**
  The translation happens once, at `UnitOfWork.run`, so it covers every
  repository including ones not written yet. It carries the constraint name and
  whether it was a uniqueness, foreign-key or check failure, which is all the
  caller can act on; the SQL that provoked it is not.
- **Reading one row by id ignores `archived_at`.** Only lists filter. A link to
  an archived row has to resolve, or "where did it go" has no answer. Every
  collection therefore has a read-one method, including the parts that hang off an
  aggregate - `getLink`, `getField`, `getContactChannel` - which a `409` also
  needs, since re-reading the current state is the whole point of that answer.
- **Every key of a `list` option bag is `| undefined` as well as optional.**
  Under `exactOptionalPropertyTypes` those are different types, and the caller
  that forwards a filter it may not have - a route handler passing on a query
  parameter the request did not carry - has the second one.
- **`@keepcv/core` depends only on these interfaces**, never on Drizzle, never on
  a driver. Enforced by a CI dependency check.
- **Every `list` returns a total order.** Two reads of unchanged data give the
  same list, so a round trip can compare whole stores and a UI list does not
  reshuffle under the cursor. Where the natural sort is not unique - an
  organisation's name - the id breaks the tie.
- **`store.load` is the one write that bypasses the concurrency token.** It has
  to: restoring `id`, `created_at` and `updated_at` verbatim is what makes I10
  hold. It is safe because it refuses anything but an empty store.
- **`phrasings.addRevision` takes no token and does not bump one.** Appending is
  conflict-free by construction, and moving `current_revision_id` is derived state
  that no rename actually races - bumping `updated_at` there would reject an edit
  that was never in conflict.
- **`phrasings.listRevisions` narrows by `ids` as well as by phrasing.** A
  manifest names revisions, and both a diff and a restore need the ones it names
  rather than every revision of some phrasing. An empty list asks for nothing and
  answers nothing.
- **A restore adds no repository method**: it is planned in `@keepcv/core` and
  applied through `ResumeRepository`. `restorePlan(store, resumeId, manifest,
  revisions)` answers what to add, patch, toggle off and what it could not place,
  and the route applies it inside one `UnitOfWork.run`. The planning is pure, so
  the awkward parts are tested without a database, and the writing stays where
  every other write is.

**Native import loads a whole store or nothing.** It requires the target to be
empty - no rows in any collection, and a profile nobody has filled in - and
raises `StoreNotEmptyError` otherwise. Merging into a store that already holds
something is `POST /v1/intake`, where the user has reviewed every row first;
guessing which side of a clash to keep is exactly the unforgivable behaviour that
review exists to prevent.

Every native-loader INSERT, including the derived content-reference index,
is split when its emitted statement exceeds PostgreSQL's 65,535-parameter
budget on the server, or PGlite 0.5.4's effective 32,767-parameter budget.
The emitted parameter array is counted, including expressions or fixed
parameters, rather than assuming a row width. All batches, pointer restoration,
profile replacement and tables remain inside the caller's single owner-scoped
unit. A later failure rolls back earlier batches too. No archive size policy,
identifier, historical revision, format or schema changes with batching.

The envelope is not the repository's business: `schemaVersion` and `exportedAt`
belong to the file, so the caller wraps a `Store` in an `ExportDocument` on the
way out and runs `migrateDocument` on the way in.

---

## 5. Contract testing

Database lifecycle belongs to the adapter's `Store` boundary, outside this
repository port and the HTTP surface. Provisioning and permanent owner erasure
must not be reachable through an ordinary content mutation. The server adapter
accepts pool limits, connection and idle timeouts, a statement timeout, and a
TLS CA option; explicit SSL options cannot be combined with connection-string
parameters that overwrite them. Migration SQL uses the same checked-out
connection as its advisory lock. Closing drains active units and can be awaited
repeatedly.

The server store handles pool idle errors without process-wide handlers or
logging raw errors, clients, credentials or authored values. Checked-out clients
retain a local error listener for the entire unit, lifecycle operation or
migration. A rejected or disconnected unit disposes of its client. Later work
acquires another connection within the configured acquisition deadline;
PostgreSQL enforces the configured statement deadline. Closing keeps error
handling active while checked-out work drains and shares one completion promise.

Recovery never retries or replays a transaction, including a lost COMMIT reply.
Such an operation rejects even if the server committed. Callers re-read before
choosing to retry authored work; no broken unit continues on another connection.
Provisioning, erasure, migration locking and owner predicates keep their contracts.
The adapter adds no diagnostic interface: the default is silent idle recovery
and ordinary operation rejection.

Isolation continues to use ambient owner scope and composite owner predicates.
No RLS policy or transaction owner-setting hook is installed. The contract
suite tests concurrent scopes, identical imported ids and denied reads/writes;
it does not claim a database-level policy independent of those predicates.

One suite runs against every implementation of `Repositories`: `@keepcv/db` on
PGlite and `@keepcv/db` on server PostgreSQL today, and anything else that ever
implements the port. It asserts the invariants in `data-model.md` #10 rather than
the queries, so a divergent implementation fails loudly instead of subtly.

---

## 6. Serving it yourself

`createApi` takes the repository port, owner scope, `authenticate` and an optional
unexpected-error reporter: no driver, no filesystem, no port and no password.
Everything below belongs to the launcher, for the same reason the backup mirror
does.

### The three modes

| `--auth` | Who is asking | For |
|---|---|---|
| `token` (default) | a token minted per launch, in `x-keepcv-session` | one person, one machine, loopback |
| `password` | a signed cookie handed out for a password | a machine reached from a phone, a LAN or a tunnel |
| `proxy` | a header an upstream sets, from an address the launcher trusts | an instance already behind SSO, oauth2-proxy, Tailscale or a corporate gateway |

**Binding off loopback refuses `token`.** That token is minted per run, printed
to a terminal and held only in memory: it cannot survive a restart, cannot be
typed on the device reading the store, and is the entire credential for anything
that can reach the port. The launcher will not start that way.

**Nothing here is a user system.** A self-hosted store holds exactly one owner,
and all three modes answer the same owner id. Accounts, sign-up, verification and
anything that could gate a feature are not in this repository.

**Host and Origin are checked before every route, including authentication.**
The default accepts loopback hosts on the listening port. Password and proxy
deployments can declare `--origin http[s]://host[:port]`; it is required off
loopback and names the public Host and the only accepted browser Origin.
Requests without Origin still need the correct Host and route credentials.
Null, foreign and mismatched Origins are refused, and forwarded headers do not
change the declared origin. Proxy socket trust remains a separate check.
The default port is 4319; `--port` changes it.

The served app has a same-origin CSP: local scripts, connections and assets;
no objects, base URL overrides or external framing. Inline styling is allowed
for template previews and geometry, but inline scripts are not. The theme
initializer is a blocking local script before first paint. Blob workers and
frames support local parsers and exports; data images and fonts are local
content. Responses also carry `nosniff` and `no-referrer`. Protected API
responses carry `Cache-Control: no-store`, including refusals.

**The password mode.** `keepcv set-password` writes `auth.json` into the data
directory, mode `0600`, holding a scrypt hash and a signing secret. The file is
replaced atomically. Password authentication reads it for every request; missing
or malformed credentials refuse access. Running instances observe a password
change without a restart. Sign-in also rechecks the signing secret after password
verification before minting its cookie. The parameters are `N=2^14, r=8, p=1` -
about 16MB and a tenth of a second - and are
recorded in the stored string so raising them later does not lock anybody out.
Node's own `scrypt` rather than argon2id, which is the better function and the
only reason the launcher would take a native dependency; the cost of being wrong
is bounded by the throttle and by the attacker having to reach the port at all.

A session is `<ownerId>.<expiry>.<hmac-sha256>` in a `keepcv.session` cookie -
`HttpOnly`, `SameSite=Strict`, thirty days. Stateless, so a restart does not end
a session and there is no session table to keep; revocation is rotating the
secret, which is what setting a password does. The cookie uses `Secure` when
the declared public origin is HTTPS; a proxy terminates TLS because the launcher
serves HTTP. Sign-in reserves an attempt before reading the body, and pending
attempts count toward the five-attempt limit. Success clears completed refusals
while preserving other pending attempts. Verification uses asynchronous scrypt.
Sign-in bodies are limited to 8 KiB, including chunked requests, and must finish
within ten seconds. Passwords have at most 1024 characters; setting a longer
password is refused too. Sign-in is throttled to five refusals a minute, since
scrypt at a tenth of a second on its own leaves room for tens of thousands of
guesses an hour.

The launcher protects its data directory and native backups. POSIX directories
use mode `0700` and files use `0600`; Windows ACLs allow the current user, SYSTEM
and Administrators, without inherited access. Temporary files are protected
before content is written and atomically renamed into place. Existing mirrors
have their access repaired even when their content is unchanged. An explicitly
chosen backup's existing parent directory keeps its own access; the backup file
itself is private. Storage paths used for access changes must not be symlinks.

**The proxy mode.** `--auth proxy --proxy-header X-Forwarded-User` reads the user
the upstream named. `--proxy-from` is the only address that header is read from,
default `127.0.0.1`, and a request from anywhere else is refused before it
reaches a route - otherwise anyone who can reach the port sets the header
themselves. `--proxy-user` pins the one value that header may carry.

This is deliberately not an OIDC client. One here would be a second thing to keep
correct with no way to test it against the providers people actually use; a proxy
is what those deployments already have in front of everything else they
self-host.

### The launcher's own routes

Outside `/v1`, so they are invisible to `createApi` and to the OpenAPI document.

| Route | |
|---|---|
| `GET /auth/mode` | `{ mode, signedIn }`, no credential required |
| `POST /auth/sign-in` | password mode only; `{ password }` in, `Set-Cookie` out; `404` where there is no password |
| `POST /auth/sign-out` | clears the cookie |

`/auth/mode` takes no credential because the app has to know which of three
screens to render before it has anything to send, and `signedIn` is on it because
the cookie is `HttpOnly` and only the launcher can say whether it is still good.
`{ mode, signedIn }` is the whole of it: those two answer all three screens, and a
field neither screen reads would be a field the launcher has to keep true.

The web app asks once, before the first render. No token in token mode is the
landing page; no session in password mode is the sign-in screen; no user in proxy
mode is a message saying the upstream let the request through without naming one,
which is a misconfiguration rather than something to retry. The router never
mounts in any of the three.

### Template type validation

Template create/update schemas accept legacy visual specs or versioned
`{type, version, payload}` definitions. `createApi` optionally accepts an installed
`templateTypes` catalog; its validators refine ordinary template writes and report
422 problems. Built-ins support Default and HTML. Unsupported type/version
writes are refused, while native archive import preserves bounded unknown JSON
without executing it. Owner scope and optimistic concurrency remain unchanged.
System definitions are shipped code/data and have no writable collection rows.
Native export writes archive v2; v1 imports retain embedded historical shapes.

## Conversational assistance

createApi accepts an optional injected agent runtime. The API never discovers
provider credentials. /v1/agent serves capabilities, owned conversations, turns,
attachments, proposal decisions, cancellation and bounded task grants. All routes
are authenticated and declared with shared Zod schemas. Turns stream application
events; reconnect reads persisted state and never repeats inference automatically.
An event has type text, status, error, done or tool and a text payload. Error
events may additionally carry a safe Problem and Retry-After value; older text-only
events remain valid. No event name or native archive vocabulary changes. A tool
event's text encodes a validated name/summary pair. These record an invocation,
not its success, and remain in the reply's optional toolCalls history field.
They contain no raw arguments, tool results or provider credentials.
Provider, model, credential, base URL and engine overrides are not accepted.

Original attachments upload through a bounded authenticated endpoint and enter
external processing only after explicit disclosure acknowledgment. Existing local
resume import remains browser-parsed. No PDF extraction engine runs in the API.

Provider failures are normalized from SDK error instances as well as response
bodies; raw SDK request/error logging is disabled. Failover is allowed before
text or application tool calls. Output limits, interrupted streams, exhausted
tool steps and empty answers fail with retained partial text and receipts.


### Consumer control of assistance

createApi optionally accepts agentLimits and agentScope. agentScope(request,
ownerId) resolves a trusted origin scope once per turn, grant or decision request;
it is passed to the runtime, never accepted in JSON or sent to a provider. Existing
consumers may omit it. Authentication remains the caller's injected boundary.
Omitting the agent leaves authenticated conversation creation, attachment storage,
history and export/import routes enabled; only runtime operations are unavailable.
A consumer restricting storage must guard those requests or its unit of work too.

GET /v1/agent/capabilities returns generation available separately from
historyAvailable (true for these storage routes), disclosure and AgentLimits:
maxFileBytes, maxTextFileBytes, maxTurnBytes, maxAttachments, maxTextCharacters.
Defaults retain 16 MiB, 1 MiB, 32 MiB, five files and 32000 characters respectively.
API and built-in runtime limits may be lowered at startup; the response reports
the minimum and admission enforces it. Legacy custom runtimes may omit new limits.
Attachment metadata includes decoded sizeBytes without the original data field.
Limits apply to new uploads and generation selections, not historical downloads
or exports. maxAttachments=0 disables generation selections without disabling
attachment storage. External request/rate and total storage policies stay outside
the reusable packages. Presentation configuration does not enforce authority.

The built-in runtime's optional async authorize hook receives owner, conversation,
trusted scope, signal, generate/read/propose/apply phase and known typed operations.
It checks before history/attachment access, before and after model resource reads,
before proposal admission, and inside the locked application transaction before
each operation and receipt. Throw/rejection fails closed and invalidates current
conversation authority. Model and unit-of-work wrappers remain supported; they
alone do not govern pending admission, temporary grants or hosted calls. Built-in
adapters also call optional ModelRequest.authorize before every external step.
Custom models retain their required interface and should honor signal and invoke
that callback before additional external calls. API storage reads and turn
preflight use ordinary request authentication and the caller's unit of work;
additional read restrictions belong at those boundaries.

cancel(owner, conversation) invalidates local pending admissions and grants and
signals any active controller for that owned conversation. The built-in runtime
returns true when a local controller was signalled and false otherwise; legacy
custom runtimes may return void, which cannot confirm a local stop. revoke(owner, scope) additionally refuses all future work
in that scope for this runtime instance. Reauthorization uses a new scope. Refusal
and revocation do not expose private policy errors. Cancellation stops waiting
for an uncooperative model; its late reads/proposals fail. It cannot retract an
already admitted external request or undo a committed change. The built-in unit
of work checks the abort signal before commit; cancellation observed by that check
rolls back edits and receipt together. Cancellation between the last check and
COMMIT may lose the race. Consumers requiring stricter serialization must supply
it at their own authority/transaction boundary. Cleanup retains interrupted history
without further generation authority. Stale tokens and duplicate receipt replay
remain governed by the existing locked atomic application transaction.

The built-in adapter's optional usage observer receives bounded call and run
completion events. Calls cover conversation tool steps, retries/failover, document
analysis and hosted research. Each started step reports once, including failed or
interrupted calls when counts exist. Only safe nonnegative provider token counts
are reported; absent counts are null with unknown source, never synthesized zero.
Run completion does not assert that every provider count was returned. Metadata
contains configured routing labels, random call ID, optional turn ID, attempt,
step, kind and outcome; it contains no prompt, response, file, tool payload,
credential, raw error, cost or arbitrary provider metadata. Observer exceptions
cannot affect authored state or replay inference. Async delivery is not awaited,
is not durable across crashes and has no exactly-once accounting guarantee.
Custom models own their usage reporting. Consumers own accounting and enforcement.

The OpenRouter adapter accepts an optional Fetch-compatible transport as its fourth
argument. It applies to streaming generation and direct hosted requests, including
retries. The caller owns the transport, may refuse a request before sending it,
and must preserve abort signals and response streaming when forwarding a request.

### Bounded authority and Stop recovery

The built-in runtime retains at most 128 entries in each authority collection:
pending proposals, temporary grants and revoked owner/scope pairs. A pending
review window expires thirty minutes after its originating turn starts. Operation
checks and a one-minute unreferenced sweep remove expired grants and expired or
aborted admissions. Successful decisions remove admissions after commit returns;
terminal receipts replay independently. Observing terminal status from another
runtime also removes a cached admission. Expiry/capacity cleanup never changes
proposal history or restores permission. Admission/grant capacity refuses with
503; a proposal saved before admission refusal stays pending and needs fresh
review. Expired admission refuses application with 409 until a fresh authorized
task proposes it again. Authorization is still checked inside the application
transaction and at each operation; expiry observed there rolls back content and
receipt together. The existing final-check/COMMIT race remains.

Revocations are not evicted or timed out. When a new distinct revocation would
exceed 128 entries, the instance permanently closes, aborts local controllers and
clears authority. Its capabilities become unavailable and new work/grants/decisions
refuse with 503. close is terminal too. A consumer creates a replacement with
current authorization checks; automatic replacement would forget revocation and
is not provided. History/export access does not depend on these collections.

POST /v1/agent/conversations/{id}/cancel checks ownership before calling cancel.
A 200 saved response acknowledges a local cancellation request, not completion or
lease release. If no local controller is confirmed and the stored running lease
is still valid, it returns a 409 problem explaining that the lease remains and
must expire or be stopped in its executing process. Local admissions/grants are
still invalidated. This applies conservatively to legacy void cancellation too.
The endpoint never rewrites the persisted run or clears another process's lease.
Expired leases do not block new turns; stopping a locally active task permits its
normal interrupted-history cleanup to finish before a subsequent turn. Both
admission and Stop use the same pure bounded-lease predicate: a running lease with
more than zero and at most 180000 ms remaining. Missing/expired or out-of-bound
historical leases do not block indefinitely. Cancellation never reverses committed
changes or receipts and cannot retract an already admitted external call.


Direct createAgent deadlineMs is validated at startup as an integer from 1 to
180000 ms (default 90000). This keeps every newly issued lease within the shared
bounded-lease predicate; invalid caller configuration cannot create a live task
whose lease another runtime would treat as out of bounds.


### Agent-directed web access

The current turn's webSearchEnabled flag controls both search and page reading.
When enabled, the assistant may choose/refine queries and follow result URLs
without exact-query or per-page approvals. Explicit false removes both tools.
Legacy publicResearchQuery/publicPages fields remain accepted and retained in
history; when the flag is omitted they preserve older callers' web opt-in. They
no longer restrict generated queries/URLs. Historical messages never opt in a
new turn. Engine settings, optional domain filters and credentials are server
configuration. webSearchAvailable defaults to false for legacy custom runtimes.
Custom models advertise support and honor the turn flag.

The built-in adapter preserves current owner/session checks and cancellation
before and after external calls. It verifies reported execution, observes web
usage separately from tokens, bounds calls/context/bytes/deadlines and retains
source provenance. The agent package documents its execution envelope and the
provider boundary. No shell, filesystem, credential or arbitrary HTTP tool is
added. Existing read/propose/apply checks and review remain in force.

ModelRequest.source records validated observations for interrupted history, up
to 128 per turn. AgentSource retains optional citation/requested-url provenance
and web_search/web_fetch tool names. Requested URLs are not provider citations.
Search without annotations may return findings without invented source links.
Application stream events and native archive v3 are unchanged. Legacy optional
approval fields remain readable in stored messages and archives.

### Effective generation formats

Capabilities include generationMediaTypes, a subset of the stored attachment
media vocabulary. The built-in model derives support from configured routes;
createAgent and createApi optionally narrow that set with generationMediaTypes.
No policy can add an unqualified format. Unavailable generation advertises an
empty set. Legacy/custom adapters with no metadata default to text/plain only.
API preflight and the built-in runtime check selected detected media types before
model processing. Storage, owned original downloads and native archives retain
all existing formats. No provider configuration or credentials enter capabilities.

The turn disclosure assertion remains literal true, with false/missing values
refused. It is not a durable consent receipt. First-send UI acceptance is scoped
to the connected editor and advertised processing scope; server authentication,
owner/session authorization and cancellation remain independently authoritative.


### Launcher setup and containers

`keepcv setup --data-dir <path>` is an explicit TTY-only wizard. Server, sign-in
and AI sections may be skipped, preserving existing settings. It collects all
answers before final save; cancellation writes nothing. It never calls a model
or verifies credentials remotely. `serve` stays noninteractive.

`config.json` inside the data directory holds validated launcher settings and
optional agent configuration and OpenRouter key. It uses the launcher's private,
atomic file writer. Invalid files refuse startup without echoing their contents.
String launcher options accept their documented `KEEPCV_*` environment variables.
Precedence is explicit flags, environment, saved settings, then built-in defaults.
Resolve the data directory before reading saved settings, for every command.
Blank environment options are absent; selected values use existing validation.
`--agent-config` or `KEEPCV_AGENT_CONFIG` replaces saved routes. A nonempty
environment credential overrides a saved key; an empty key allows the saved key.
The launcher does not implicitly read dotenv files or persist runtime overrides.
Password hashes remain in `auth.json`. These operational files are outside native career-data exports.
Setup offers text-only model routes; advanced capability and web qualification
remain explicit agent configuration.

The Docker image runs the same launcher as a non-root user, serves the packaged
web assets, and persists operational files, store and mirror under `/data`.
Its default command is `serve`; image environment defaults select `/data`,
0.0.0.0:4319, password authentication and http://localhost:4319.
Its network bind requires password or proxy authentication and a public origin.
Compose publishes only on host loopback by default. Release verification builds
an image from verified package tarballs and tests startup, authenticated access,
restart and graceful stop before any publication. Publication loads the tested
image artifact; it does not rebuild with registry credentials.
The launcher additionally owns the authenticated /v1/published-resumes
routes and the anonymous /r/<opaque-id>.pdf route. A preview POST accepts
a saved Version id and returns the generated PDF with an X-Preview-Id
header. A subsequent POST promotes that preview to an unlisted link.
GET lists the owner's live links and DELETE with a resumeId unpublishes.
These routes use the launcher's existing Host, Origin and session checks
for writes. Public GET and HEAD serve only a published PDF. Set
KEEPCV_PDF_CHROMIUM to an absolute path to a compatible Chromium executable
to generate previews. The launcher does not include a browser download.
