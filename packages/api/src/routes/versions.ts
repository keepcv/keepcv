import { createRoute } from "@hono/zod-openapi";
import {
  ConstraintViolationError,
  captureManifest,
  diffManifests,
  documentContentHash,
  manifestRefs,
  NotFoundError,
  type Repositories,
  type RestorePlan,
  renderManifest,
  restorePlan,
  type UnitOfWork,
} from "@keepcv/core";
import {
  contentHashSchema,
  manifestDiffSchema,
  type PhrasingRevision,
  type ResumeManifest,
  restoredResumeSchema,
  resumeDocumentSchema,
  resumeSnapshotInputSchema,
  resumeSnapshotPatchSchema,
  resumeSnapshotSchema,
  resumeVersionSchema,
  type Uuid,
  uuidSchema,
  versionRefSchema,
  versionTriggerSchema,
} from "@keepcv/schema";
import type { Context } from "hono";
import { z } from "zod";
import { ExportChangedError, mutate } from "../problems.js";
import { forRequest } from "../request-unit-of-work.js";
import { jsonResponse, problemResponse, router, sessionRequired } from "../router.js";
import { archivedQuery, collectionRoutes, idParam, jsonBody } from "./collection.js";
import { applyCompositionPlan } from "./composition-plan.js";

const versionsPath = "/v1/resume-versions";
const noVersion = problemResponse("no resume version of this owner has that id");

const listVersions = createRoute({
  method: "get",
  path: versionsPath,
  tags: ["resume versions"],
  summary: "List resume versions, oldest first",
  request: {
    query: z.object({ resumeId: uuidSchema.optional(), deleted: z.literal("only").optional() }),
  },
  responses: {
    ...sessionRequired,
    200: jsonResponse(
      z.object({ items: z.array(resumeVersionSchema) }),
      "the versions, by resume then sequence",
    ),
  },
});

const captureVersion = createRoute({
  method: "post",
  path: versionsPath,
  tags: ["resume versions"],
  summary: "Capture what a resume says right now",
  description:
    "The manifest is captured by the store, not supplied: a version records what the resume said. Answers 200 with the current version, unchanged, when nothing has moved since it was captured.",
  request: {
    body: jsonBody(
      z.object({
        id: uuidSchema,
        resumeId: uuidSchema,
        trigger: versionTriggerSchema,
        expectedDocumentHash: contentHashSchema.optional(),
        locale: z.string().min(2).optional(),
        restoredFromVersionId: uuidSchema.nullable().default(null),
      }),
    ),
  },
  responses: {
    ...sessionRequired,
    200: jsonResponse(resumeVersionSchema, "the current version, because the manifest matched it"),
    201: jsonResponse(resumeVersionSchema, "the version as stored"),
    404: problemResponse("no resume of this owner has that id"),
    409: problemResponse("the id is already taken, or the exported preview no longer matches"),
  },
});

// Declared before the parameterised route below: `diff` is a screen, not an id.
const diffVersions = createRoute({
  method: "get",
  path: `${versionsPath}/diff`,
  tags: ["resume versions"],
  summary: "Compare what two versions say",
  description:
    "Only what differs, with the pinned wordings resolved, so nothing has to be fetched to read the answer.",
  request: { query: z.object({ a: uuidSchema, b: uuidSchema }) },
  responses: {
    ...sessionRequired,
    200: jsonResponse(manifestDiffSchema, "the changes, with `b` as the newer side"),
    404: noVersion,
  },
});

const readVersion = createRoute({
  method: "get",
  path: `${versionsPath}/{id}`,
  tags: ["resume versions"],
  summary: "Read one version and the manifest it pinned",
  request: { params: idParam },
  responses: {
    ...sessionRequired,
    200: jsonResponse(resumeVersionSchema, "the version"),
    404: noVersion,
  },
});

const readVersionDocument = createRoute({
  method: "get",
  path: `${versionsPath}/{id}/document`,
  tags: ["resume versions"],
  summary: "Compile what a version said into the document every renderer binds to",
  description:
    "The wordings are the ones the version pinned, not the ones the store holds now, so a resume sent in March goes on saying what it said.",
  request: {
    params: idParam,
    query: z.object({ locale: z.string().min(2).optional() }),
  },
  responses: {
    ...sessionRequired,
    200: jsonResponse(resumeDocumentSchema, "the compiled document"),
    404: noVersion,
  },
});

const removeVersion = createRoute({
  method: "delete",
  path: `${versionsPath}/{id}`,
  tags: ["resume versions"],
  summary: "Move a saved version to Recently deleted",
  description:
    "The version can be recovered for 30 days. Snapshots and restore history protect the versions they reference.",
  request: { params: idParam },
  responses: {
    ...sessionRequired,
    204: { description: "the saved version was moved to Recently deleted" },
    404: noVersion,
    422: problemResponse("this version is still referenced"),
  },
});

const trashVersion = createRoute({
  ...removeVersion,
  method: "post",
  path: `${versionsPath}/{id}/trash`,
});

const recoverVersion = createRoute({
  method: "post",
  path: `${versionsPath}/{id}/recover`,
  tags: ["resume versions"],
  summary: "Return a deleted version to the timeline",
  request: { params: idParam },
  responses: {
    ...sessionRequired,
    200: jsonResponse(resumeVersionSchema, "the recovered version"),
    404: problemResponse("the version is unavailable or its recovery window has ended"),
    422: problemResponse("recovering the version would exceed a resource limit"),
  },
});

const restoreVersion = createRoute({
  method: "post",
  path: `${versionsPath}/{id}/restore`,
  tags: ["resume versions"],
  summary: "Put a version's selection back over the working composition",
  description:
    "Never rewinds: the older selection is written back and a new version records that it happened. Records and wordings are untouched, because a version pins the selection rather than the words. The id in the body is the version this appends; the one in the path is the version it comes from.",
  request: { params: idParam, body: jsonBody(z.object({ id: uuidSchema })) },
  responses: {
    ...sessionRequired,
    201: jsonResponse(restoredResumeSchema, "the version it appended, and what it could not place"),
    404: noVersion,
    409: problemResponse("the composition changed while this was being applied"),
  },
});

const snapshots = collectionRoutes({
  path: "/v1/resume-snapshots",
  tag: "resume snapshots",
  noun: "resume snapshot",
  dto: resumeSnapshotSchema,
  input: resumeSnapshotInputSchema,
  patch: resumeSnapshotPatchSchema,
  query: archivedQuery.extend({ resumeId: uuidSchema.optional() }),
});

// Nested under what is being asked about: the answer is a list of versions, not
// a collection of its own. Generic in the path, like `collectionRoutes`: a
// `string` here collapses the whole typed client into one route.
function usageRoute<Path extends string>(path: Path, tag: string, subject: string) {
  return createRoute({
    method: "get",
    path,
    tags: [tag],
    summary: `List the versions a ${subject} is printed in`,
    request: { params: idParam },
    responses: {
      ...sessionRequired,
      200: jsonResponse(
        z.object({ items: z.array(versionRefSchema) }),
        "the versions that pinned it, oldest first",
      ),
      404: problemResponse(`no ${subject} of this owner has that id`),
    },
  });
}

const pointUsage = usageRoute("/v1/points/{id}/usage", "points", "point");
const recordUsage = usageRoute("/v1/records/{id}/usage", "records", "record");

// The manifests pin text by reference, so both sides of a diff and every
// selection a restore puts back need the revisions they name.
async function revisionsFor(
  repositories: Repositories,
  manifests: readonly ResumeManifest[],
): Promise<PhrasingRevision[]> {
  const ids = manifests.flatMap((manifest) =>
    manifestRefs(manifest)
      .filter((ref) => ref.refKind === "phrasing_revision")
      .map((ref) => ref.refId),
  );
  return await repositories.phrasings.listRevisions({ ids });
}

async function applyPlan(repositories: Repositories, plan: RestorePlan): Promise<void> {
  const resumes = repositories.resumes;
  if (plan.resume !== null) {
    await resumes.update(plan.resume.id, plan.resume.patch, plan.resume.expectedUpdatedAt);
  }

  await applyCompositionPlan(repositories, plan);

  for (const row of plan.contacts) {
    await resumes.setContactChannel(row.resumeId, row.contactChannelId, row.isVisible);
  }
  for (const id of plan.revertedContacts) await resumes.clearContactChannel(plan.resumeId, id);
}

export function versionRoutes(unitOfWork: UnitOfWork) {
  const readSnapshot = async (c: Context, id: Uuid) =>
    await forRequest(unitOfWork, c).run(async (r) => await r.versions.getSnapshot(id));

  async function trash(c: Context, id: Uuid) {
    try {
      await forRequest(unitOfWork, c).run(async (r) => await r.versions.remove(id));
    } catch (error) {
      if (error instanceof ConstraintViolationError && error.kind === "foreignKey") {
        const detail =
          error.constraint === "resume_snapshot_version_fk"
            ? "A Snapshot still uses this version."
            : error.constraint === "resume_version_restored_from_fk"
              ? "A later restore references this version."
              : "Another saved item still uses this version.";
        return c.json(
          {
            type: "about:blank",
            title: "Version still in use",
            detail,
            status: 422,
            instance: c.req.path,
            constraint: error.constraint,
          },
          422,
          { "content-type": "application/problem+json" },
        );
      }
      throw error;
    }
    return c.body(null, 204);
  }

  return router()
    .openapi(listVersions, async (c) => {
      const { resumeId, deleted } = c.req.valid("query");
      const items = await forRequest(unitOfWork, c).run(
        async (r) => await r.versions.list({ resumeId, deleted }),
      );
      return c.json({ items }, 200);
    })
    .openapi(captureVersion, async (c) => {
      const input = c.req.valid("json");
      const appended = await forRequest(unitOfWork, c).run(async (r) => {
        const store = await r.store.readCurrent();
        const manifest = captureManifest(store, input.resumeId);
        if (manifest === undefined) throw new NotFoundError("resume", input.resumeId);
        if (input.expectedDocumentHash !== undefined) {
          const document = renderManifest(manifest, store.phrasingRevisions, {
            generatedAt: new Date().toISOString(),
            ...(input.locale === undefined ? {} : { locale: input.locale }),
          });
          if (documentContentHash(document) !== input.expectedDocumentHash)
            throw new ExportChangedError();
        }
        return await r.versions.append({ ...input, manifest });
      });
      return appended.created ? c.json(appended.version, 201) : c.json(appended.version, 200);
    })
    .openapi(diffVersions, async (c) => {
      const { a, b } = c.req.valid("query");
      const diff = await forRequest(unitOfWork, c).run(async (r) => {
        const left = await r.versions.get(a);
        const right = await r.versions.get(b);
        const revisions = await revisionsFor(r, [left.manifest, right.manifest]);
        return diffManifests(left.manifest, right.manifest, revisions);
      });
      return c.json(diff, 200);
    })
    .openapi(readVersion, async (c) => {
      const { id } = c.req.valid("param");
      return c.json(
        await forRequest(unitOfWork, c).run(async (r) => await r.versions.get(id)),
        200,
      );
    })
    .openapi(removeVersion, async (c) => await trash(c, c.req.valid("param").id))
    .openapi(trashVersion, async (c) => await trash(c, c.req.valid("param").id))
    .openapi(recoverVersion, async (c) => {
      const { id } = c.req.valid("param");
      const version = await forRequest(unitOfWork, c).run(
        async (r) => await r.versions.recover(id),
      );
      return c.json(version, 200);
    })
    .openapi(readVersionDocument, async (c) => {
      const { id } = c.req.valid("param");
      const { locale } = c.req.valid("query");
      const document = await forRequest(unitOfWork, c).run(async (r) => {
        const version = await r.versions.get(id);
        const revisions = await revisionsFor(r, [version.manifest]);
        return renderManifest(version.manifest, revisions, {
          generatedAt: new Date().toISOString(),
          ...(locale === undefined ? {} : { locale }),
        });
      });
      return c.json(document, 200);
    })
    .openapi(restoreVersion, async (c) => {
      const { id } = c.req.valid("param");
      const { id: appendedId } = c.req.valid("json");

      const restored = await forRequest(unitOfWork, c).run(async (r) => {
        const version = await r.versions.get(id);
        const revisions = await revisionsFor(r, [version.manifest]);
        const plan = restorePlan(
          await r.store.readCurrent(),
          version.resumeId,
          version.manifest,
          revisions,
        );
        if (plan === undefined) throw new NotFoundError("resume", version.resumeId);
        await applyPlan(r, plan);

        // Captured again rather than copied: what the timeline records is what
        // the resume says now, which is the manifest minus whatever it omitted.
        const manifest = captureManifest(await r.store.readCurrent(), version.resumeId);
        if (manifest === undefined) throw new NotFoundError("resume", version.resumeId);
        const appended = await r.versions.append({
          id: appendedId,
          resumeId: version.resumeId,
          trigger: "restore",
          restoredFromVersionId: version.id,
          manifest,
        });
        return { version: appended.version, omissions: plan.omissions };
      });

      return c.json(restored, 201);
    })

    .openapi(snapshots.list, async (c) => {
      const { archived, resumeId } = c.req.valid("query");
      const items = await forRequest(unitOfWork, c).run(
        async (r) =>
          await r.versions.listSnapshots({ resumeId, includeArchived: archived === "include" }),
      );
      return c.json({ items }, 200);
    })
    .openapi(snapshots.create, async (c) => {
      const input = c.req.valid("json");
      return c.json(
        await forRequest(unitOfWork, c).run(async (r) => await r.versions.star(input)),
        201,
      );
    })
    .openapi(snapshots.read, async (c) => {
      return c.json(await readSnapshot(c, c.req.valid("param").id), 200);
    })
    .openapi(snapshots.update, async (c) => {
      const { id } = c.req.valid("param");
      const { patch, expectedUpdatedAt } = c.req.valid("json");
      const updated = await mutate(
        async () =>
          await forRequest(unitOfWork, c).run(
            async (r) => await r.versions.updateSnapshot(id, patch, expectedUpdatedAt),
          ),
        async () => await readSnapshot(c, id),
      );
      return c.json(updated, 200);
    })
    .openapi(snapshots.archive, async (c) => {
      const { id } = c.req.valid("param");
      const { expectedUpdatedAt } = c.req.valid("json");
      const unstarred = await mutate(
        async () =>
          await forRequest(unitOfWork, c).run(
            async (r) => await r.versions.archiveSnapshot(id, expectedUpdatedAt),
          ),
        async () => await readSnapshot(c, id),
      );
      return c.json(unstarred, 200);
    })
    .openapi(snapshots.restore, async (c) => {
      const { id } = c.req.valid("param");
      const { expectedUpdatedAt } = c.req.valid("json");
      const restored = await mutate(
        async () =>
          await forRequest(unitOfWork, c).run(
            async (r) => await r.versions.restoreSnapshot(id, expectedUpdatedAt),
          ),
        async () => await readSnapshot(c, id),
      );
      return c.json(restored, 200);
    })

    .openapi(pointUsage, async (c) => {
      const { id } = c.req.valid("param");
      const items = await forRequest(unitOfWork, c).run(async (r) => {
        await r.points.get(id);
        return await r.versions.usage("point", id);
      });
      return c.json({ items }, 200);
    })
    .openapi(recordUsage, async (c) => {
      const { id } = c.req.valid("param");
      const items = await forRequest(unitOfWork, c).run(async (r) => {
        await r.records.get(id);
        return await r.versions.usage("record", id);
      });
      return c.json({ items }, 200);
    });
}
