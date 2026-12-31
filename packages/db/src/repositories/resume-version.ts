import {
  type AppendedVersion,
  contentHash,
  type JsonValue,
  manifestRefs,
  NotFoundError,
  type ResumeVersionRepository,
} from "@keepcv/core";
import type {
  ContentHash,
  ContentRefKind,
  ResumeManifest,
  ResumeSnapshot,
  ResumeVersion,
  Uuid,
  VersionRef,
} from "@keepcv/schema";
import { resumeSnapshotSchema, resumeVersionSchema, versionRefSchema } from "@keepcv/schema";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "../database.js";
import { currentOwnerId } from "../owner-scope.js";
import { resume, resumeContentRef, resumeSnapshot, resumeVersion } from "../schema/index.js";
import {
  type Changes,
  insertOwned,
  live,
  owned,
  requireOwned,
  standardDto,
  toTimestamp,
  updateOwned,
} from "./owned-row.js";

type VersionRow = typeof resumeVersion.$inferSelect;
type SnapshotRow = typeof resumeSnapshot.$inferSelect;
type ResumeRow = typeof resume.$inferSelect;

// `owned` takes a table with `archived_at`, and an immutable one has none.
function ownedVersion() {
  return eq(resumeVersion.ownerId, currentOwnerId());
}

export function manifestHashOf(manifest: ResumeManifest): ContentHash {
  return contentHash(manifest as unknown as JsonValue);
}

function toVersion(row: VersionRow): ResumeVersion {
  return resumeVersionSchema.parse({
    id: row.id,
    createdAt: toTimestamp(row.createdAt),
    resumeId: row.resumeId,
    seq: row.seq,
    trigger: row.trigger,
    restoredFromVersionId: row.restoredFromVersionId,
    manifest: row.manifest,
    manifestHash: row.manifestHash,
    ...(row.deletedAt === null
      ? {}
      : {
          deletion: {
            deletedAt: toTimestamp(row.deletedAt),
            purgeAfter: row.purgeAfter === null ? null : toTimestamp(row.purgeAfter),
          },
        }),
  });
}

function toSnapshot(row: SnapshotRow): ResumeSnapshot {
  return resumeSnapshotSchema.parse({
    ...standardDto(row),
    resumeVersionId: row.resumeVersionId,
    label: row.label,
    note: row.note,
    starredAt: toTimestamp(row.starredAt),
  });
}

export function createResumeVersionRepository(db: Database): ResumeVersionRepository {
  async function requireVersion(id: Uuid, lock = false): Promise<VersionRow> {
    const query = db
      .select()
      .from(resumeVersion)
      .where(and(ownedVersion(), eq(resumeVersion.id, id), isNull(resumeVersion.deletedAt)))
      .limit(1);
    const [row] = await (lock ? query.for("update") : query);
    if (row === undefined) throw new NotFoundError("resume version", id);
    return row;
  }

  async function latest(resumeId: Uuid, includeDeleted: boolean): Promise<VersionRow | undefined> {
    const [row] = await db
      .select()
      .from(resumeVersion)
      .where(
        and(
          ownedVersion(),
          eq(resumeVersion.resumeId, resumeId),
          includeDeleted ? undefined : isNull(resumeVersion.deletedAt),
        ),
      )
      .orderBy(desc(resumeVersion.seq))
      .limit(1);
    return row;
  }

  return {
    async list(options) {
      const rows = await db
        .select()
        .from(resumeVersion)
        .where(
          and(
            ownedVersion(),
            options?.deleted === "include"
              ? undefined
              : options?.deleted === "only"
                ? isNotNull(resumeVersion.deletedAt)
                : isNull(resumeVersion.deletedAt),
            options?.resumeId === undefined
              ? undefined
              : eq(resumeVersion.resumeId, options.resumeId),
          ),
        )
        .orderBy(asc(resumeVersion.resumeId), asc(resumeVersion.seq));
      return rows.map(toVersion);
    },

    async get(id) {
      return toVersion(await requireVersion(id));
    },

    async remove(id) {
      const [version] = await db
        .select({ deletedAt: resumeVersion.deletedAt })
        .from(resumeVersion)
        .where(and(ownedVersion(), eq(resumeVersion.id, id)))
        .for("update");
      if (version === undefined) throw new NotFoundError("resume version", id);
      if (version.deletedAt !== null) return;
      const deletedAt = sql`date_trunc('milliseconds', statement_timestamp())`;
      await db
        .update(resumeVersion)
        .set({ deletedAt, purgeAfter: sql`${deletedAt} + interval '720 hours'` })
        .where(and(ownedVersion(), eq(resumeVersion.id, id)));
    },

    async recover(id) {
      const [row] = await db
        .update(resumeVersion)
        .set({ deletedAt: null, purgeAfter: null })
        .where(
          and(
            ownedVersion(),
            eq(resumeVersion.id, id),
            isNotNull(resumeVersion.deletedAt),
            or(
              isNull(resumeVersion.purgeAfter),
              sql`${resumeVersion.purgeAfter} > statement_timestamp()`,
            ),
          ),
        )
        .returning();
      return toVersion(row ?? (await requireVersion(id)));
    },

    async purgeExpired() {
      const restored = alias(resumeVersion, "restored_version");
      const due = db
        .select({ id: resumeVersion.id })
        .from(resumeVersion)
        .where(
          and(
            ownedVersion(),
            lte(resumeVersion.purgeAfter, sql`statement_timestamp()`),
            notExists(
              db
                .select({ id: resumeSnapshot.id })
                .from(resumeSnapshot)
                .where(
                  and(
                    eq(resumeSnapshot.ownerId, resumeVersion.ownerId),
                    eq(resumeSnapshot.resumeVersionId, resumeVersion.id),
                  ),
                ),
            ),
            notExists(
              db
                .select({ id: restored.id })
                .from(restored)
                .where(
                  and(
                    eq(restored.ownerId, resumeVersion.ownerId),
                    eq(restored.restoredFromVersionId, resumeVersion.id),
                  ),
                ),
            ),
          ),
        )
        .orderBy(asc(resumeVersion.purgeAfter), asc(resumeVersion.id))
        .limit(25)
        .for("update", { skipLocked: true });
      const removed = await db
        .delete(resumeVersion)
        .where(and(ownedVersion(), inArray(resumeVersion.id, due)))
        .returning({ id: resumeVersion.id });
      return removed.length;
    },

    async append(input): Promise<AppendedVersion> {
      await requireOwned<ResumeRow>(db, resume, "resume", input.resumeId);
      if (input.restoredFromVersionId !== null)
        await requireVersion(input.restoredFromVersionId, true);
      const manifestHash = manifestHashOf(input.manifest);
      const last = await latest(input.resumeId, true);
      const current = last?.deletedAt === null ? last : await latest(input.resumeId, false);
      // A restore is an event rather than a state, so it appends even when it
      // lands on the manifest already current.
      if (current?.manifestHash === manifestHash && input.restoredFromVersionId === null) {
        return { version: toVersion(current), created: false };
      }

      const [row] = await db
        .insert(resumeVersion)
        .values({
          id: input.id,
          ownerId: currentOwnerId(),
          resumeId: input.resumeId,
          seq: (last?.seq ?? 0) + 1,
          trigger: input.trigger,
          restoredFromVersionId: input.restoredFromVersionId,
          manifest: input.manifest,
          manifestHash,
        })
        .returning();
      if (row === undefined) throw new Error("insert into resume_version returned no row");

      const refs = manifestRefs(input.manifest);
      if (refs.length > 0) {
        await db
          .insert(resumeContentRef)
          .values(
            refs.map((ref) => ({ ownerId: currentOwnerId(), resumeVersionId: row.id, ...ref })),
          );
      }
      return { version: toVersion(row), created: true };
    },

    async listSnapshots(options) {
      const rows = await db
        .select({ snapshot: resumeSnapshot })
        .from(resumeSnapshot)
        .innerJoin(
          resumeVersion,
          and(
            eq(resumeVersion.ownerId, resumeSnapshot.ownerId),
            eq(resumeVersion.id, resumeSnapshot.resumeVersionId),
          ),
        )
        .where(
          and(
            owned(resumeSnapshot),
            live(resumeSnapshot, options?.includeArchived),
            options?.resumeId === undefined
              ? undefined
              : eq(resumeVersion.resumeId, options.resumeId),
          ),
        )
        .orderBy(asc(resumeSnapshot.starredAt), asc(resumeSnapshot.id));
      return rows.map((row) => toSnapshot(row.snapshot));
    },

    async getSnapshot(id) {
      return toSnapshot(await requireOwned<SnapshotRow>(db, resumeSnapshot, "resume snapshot", id));
    },

    async star(input) {
      await requireVersion(input.resumeVersionId, true);
      return toSnapshot(await insertOwned(db, resumeSnapshot, "resume snapshot", input));
    },

    async updateSnapshot(id, patch, expectedUpdatedAt) {
      return toSnapshot(
        await updateOwned<SnapshotRow>(
          db,
          resumeSnapshot,
          "resume snapshot",
          id,
          expectedUpdatedAt,
          patch as Changes<SnapshotRow>,
        ),
      );
    },

    async archiveSnapshot(id, expectedUpdatedAt) {
      return toSnapshot(
        await updateOwned<SnapshotRow>(
          db,
          resumeSnapshot,
          "resume snapshot",
          id,
          expectedUpdatedAt,
          {
            archivedAt: new Date(),
          },
        ),
      );
    },

    async restoreSnapshot(id, expectedUpdatedAt) {
      return toSnapshot(
        await updateOwned<SnapshotRow>(
          db,
          resumeSnapshot,
          "resume snapshot",
          id,
          expectedUpdatedAt,
          {
            archivedAt: null,
          },
        ),
      );
    },

    async usage(refKind: ContentRefKind, refId: Uuid): Promise<VersionRef[]> {
      const rows = await db
        .select({
          resumeVersionId: resumeVersion.id,
          resumeId: resumeVersion.resumeId,
          seq: resumeVersion.seq,
          createdAt: resumeVersion.createdAt,
        })
        .from(resumeContentRef)
        .innerJoin(
          resumeVersion,
          and(
            eq(resumeVersion.ownerId, resumeContentRef.ownerId),
            eq(resumeVersion.id, resumeContentRef.resumeVersionId),
          ),
        )
        .where(
          and(
            eq(resumeContentRef.ownerId, currentOwnerId()),
            eq(resumeContentRef.refKind, refKind),
            eq(resumeContentRef.refId, refId),
            isNull(resumeVersion.deletedAt),
          ),
        )
        .orderBy(asc(resumeVersion.resumeId), asc(resumeVersion.seq));
      return rows.map((row) =>
        versionRefSchema.parse({ ...row, createdAt: toTimestamp(row.createdAt) }),
      );
    },
  };
}
