# Recoverable deletion proposal

The current implementation covers saved Versions and local maintenance. The
sections below also describe the dependency review for other career resources.
The editor uses Archive for mutable career resources and supports Restore.
Saved Versions have a separate deletion action because their contents are immutable and
may be referenced by Snapshots or later Versions. Changing the archive timestamp
into a purge deadline would make existing content eligible without a new user
action. Some archives also hold placements or vocabulary that the editor can
reuse.

## User flow

- Use one **Delete** action for eligible user-owned resources. A confirmation
  names the item and explains the Restore deadline and any affected references.
  Show deleted items in **Recently deleted** with an exact deadline and Restore.
- Keep existing archives recoverable. Let their owners restore them or explicitly
  move them to Recently deleted. Internal archival for composition and vocabulary
  keeps its own meaning.
- Start with eligible saved Versions. Extend to records, Points and resumes after
  testing each dependency graph. Preserve Snapshots, restored-from Versions and
  the history that depends on them. Refuse an unsafe deletion and tell the owner
  which reference blocks it. Treat deleting a resume and its entire history as
  a separate, clearly described operation until that behavior has been reviewed.
- Use 30 days for authored career content by default. Seven days reduces
  retention and fits items users routinely replace, but can expire before an
  occasional user returns. Google Drive uses a 30-day Trash window.
  [Google Drive Trash retention](https://support.google.com/drive/answer/1716222?hl=en)

## Storage and processing

1. Add explicit deletion metadata at the repository boundary. Persist the
   database-generated deletion time and deadline separately from `archivedAt`.
   Carry that state through native export and import without restarting the
   clock. Make expired imports visible for review before local cleanup.
2. Hiding and restoring an item update its deletion state transactionally. The
   worker takes the same row lock as Restore, rechecks the deadline and
   dependencies, then deletes a bounded batch. Existing archives never qualify
   solely on their age. Immutable Versions can keep deletion metadata in a
   companion row so their contents stay immutable.
3. Keep the purge operation in the persistence package. The local launcher
   invokes it after opening its data store and periodically while it runs.
   API consumers can schedule the same operation. A stopped launcher catches up
   on its next start. No purge runs against a store before migration succeeds.
4. Validate old archives, native export/import, dependent records, concurrent
   Restore and purge, cross-owner isolation, restart, and offline catch-up.
   Migrate scheduling only after the recoverable-delete flow has shipped and
   the worker has passed a preview run with synthetic data.

## Local worker ownership

Give the launcher one lifecycle for its automatic backup mirror and the future
purge task. Each task gets its own schedule and an in-flight guard. During
shutdown, stop scheduling, drain both, and finish the final mirror before
closing the store. Show mirror failures in local status so a missed backup
is visible. Preserve the same backup and restore rules for manual operations.

The assistant's in-memory expiry sweep belongs to the assistant runtime.
Template rendering and DOCX extraction run in browser Web Workers and follow
their editor operations. These tasks follow their own cancellation and
shutdown lifecycles because they depend on live requests or browser state.
