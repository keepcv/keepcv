import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { newUuid } from "@keepcv/core";
import { expect, it } from "vitest";
import { publishedResumes } from "./published-resumes.js";

it("serves the reviewed bytes at a stable local link, survives a reopen and revokes the file", async () => {
  const directory = await mkdtemp(join(tmpdir(), "keepcv-published-pdf-"));
  const owner = newUuid();
  const resumeId = newUuid();
  const ids = [newUuid(), newUuid()];
  const base = "/v1/published-resumes";
  const now = new Date().toISOString();
  const browser = process.env["KEEPCV_TEST_CHROMIUM"];
  const generate = browser
    ? undefined
    : () => Promise.resolve(Buffer.from("%PDF-1.7\nsynthetic\n%%EOF"));
  const authenticate = (request: Request) =>
    Promise.resolve(request.headers.has("x-keepcv-session") ? owner : undefined);
  const api = (request: Request) => {
    const [, , , id, leaf] = new URL(request.url).pathname.split("/");
    if (!ids.some((value) => value === id)) return new Response(null, { status: 404 });
    const name = id === ids[0] ? "Approved Version" : "Updated Version";
    if (leaf === "document") {
      return Response.json({
        schemaVersion: 1,
        meta: { resumeName: name, generatedAt: now, locale: "en" },
        header: { fullName: name, contacts: [] },
        sections: [],
      });
    }
    return Response.json({
      id,
      resumeId,
      seq: 1,
      createdAt: now,
      trigger: "manual_save",
      restoredFromVersionId: null,
      manifestHash: "0".repeat(64),
      manifest: {
        schemaVersion: 1,
        resume: { name, targetCompany: null, targetRole: null, targetUrl: null, appliedOn: null },
        profile: {
          fullName: null,
          headline: null,
          pronouns: null,
          location: null,
          summaryRevisionId: null,
          contacts: [],
        },
        sections: [],
      },
    });
  };
  const open = () =>
    publishedResumes(directory, authenticate, api, browser ?? process.execPath, generate);
  let handler = open();
  const call = async (path: string, method = "GET", body?: object, signedIn = true) => {
    const url = new URL(path, "http://localhost");
    const response = await handler(
      new Request(url, {
        method,
        headers: {
          origin: url.origin,
          "content-type": "application/json",
          ...(signedIn ? { "x-keepcv-session": "local-test" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
      url.pathname,
    );
    if (!response) throw new Error("Expected a publication route");
    return response;
  };

  const publish = async (versionId: string | undefined) => {
    const preview = await call(`${base}/preview`, "POST", { versionId });
    expect(preview.status).toBe(200);
    const body = Buffer.from(await preview.arrayBuffer());
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");
    const payload = { previewId: preview.headers.get("x-preview-id") };
    expect((await call(base, "POST", payload, false)).status).toBe(401);
    const response = await call(base, "POST", payload);
    expect(response.status).toBe(200);
    expect((await call(base, "POST", payload)).status).toBe(409);
    const link = (await response.json()) as { url: string };
    const publicPdf = await call(link.url, "GET", undefined, false);
    expect(publicPdf.headers.get("content-type")).toBe("application/pdf");
    expect(publicPdf.headers.get("x-robots-tag")).toBe("noindex, noarchive");
    expect(Buffer.from(await publicPdf.arrayBuffer())).toEqual(body);
    return link;
  };
  try {
    const first = await publish(ids[0]);
    handler = open();
    expect((await call(first.url, "HEAD", undefined, false)).status).toBe(200);
    const replacement = await publish(ids[1]);
    expect(replacement.url).toBe(first.url);
    expect(replacement).toMatchObject({ resumeId, versionId: ids[1] });
    expect((await call(`${base}?resumeId=${resumeId}`, "DELETE")).status).toBe(200);
    expect((await call(first.url, "GET", undefined, false)).status).toBe(404);
    expect(await readdir(join(directory, "published-resumes"))).toEqual(["index.json"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 60000);
