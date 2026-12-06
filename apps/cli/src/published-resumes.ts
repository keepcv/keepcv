import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import type { Authenticate } from "@keepcv/api";
import { renderHtml } from "@keepcv/render";
import { resumeDocumentSchema, resumeVersionSchema, uuidSchema } from "@keepcv/schema";
import { chromium } from "playwright-core";
import { z } from "zod";

const base = "/v1/published-resumes";
const maxPdfBytes = 4 * 1024 * 1024;
const slugSchema = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
const publication = z.strictObject({
  resumeId: uuidSchema,
  versionId: uuidSchema,
  slug: slugSchema,
  file: z.uuid(),
});
const registry = z.array(publication);
const previewRequest = z.strictObject({ versionId: uuidSchema });
const publishRequest = z.strictObject({ previewId: z.uuid() });

type Publication = z.infer<typeof publication>;
type Draft = {
  id: string;
  resumeId: Publication["resumeId"];
  versionId: Publication["versionId"];
  pdf: Buffer;
  expires: number;
};

async function requestJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return undefined;
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const value: unknown = chunk.value;
      if (!(value instanceof Uint8Array)) return undefined;
      size += value.length;
      if (size > 1024) return undefined;
      chunks.push(value);
    }
  } catch {
    return undefined;
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

async function renderPdf(html: string, executablePath: string) {
  const browser = await chromium.launch({ executablePath, chromiumSandbox: true, timeout: 10000 });
  const deadline = setTimeout(() => void browser.close().catch(() => undefined), 15000);
  try {
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
    const page = await context.newPage();
    await page.setContent(html, { timeout: 10000, waitUntil: "load" });
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    if (pdf.length > maxPdfBytes || pdf.subarray(0, 5).toString() !== "%PDF-")
      throw new Error("Invalid generated PDF");
    return pdf;
  } finally {
    clearTimeout(deadline);
    await browser.close();
  }
}

export function publishedResumes(
  dataDir: string,
  authenticate: Authenticate,
  fetchApi: (request: Request) => Response | Promise<Response>,
  binary: string | undefined,
  generate = renderPdf,
) {
  const directory = join(dataDir, "published-resumes");
  if (binary !== undefined && !isAbsolute(binary))
    throw new Error("Set an absolute Chromium executable path.");
  const index = join(directory, "index.json");
  const drafts = new Map<string, Draft>();
  let rendering = false;
  let write = Promise.resolve();

  async function readIndex() {
    const body = await readFile(index, "utf8").catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return "[]";
      throw error;
    });
    return registry.parse(JSON.parse(body));
  }

  function update<T>(mutate: (current: Publication[]) => Promise<T>) {
    const result = write.then(async () => await mutate(await readIndex()));
    write = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function save(items: Publication[]) {
    const temporary = join(directory, `${randomUUID()}.tmp`);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(temporary, JSON.stringify(items), { flag: "wx", mode: 0o600 });
    try {
      await rename(temporary, index);
    } finally {
      await rm(temporary, { force: true });
    }
  }

  function describe({ resumeId, versionId, slug }: Publication) {
    return { resumeId, versionId, url: `/r/${slug}.pdf` };
  }

  const pdfPath = (file: string) => join(directory, `${file}.pdf`);
  const error = (status: number, reason: string) =>
    Response.json({ error: reason }, { status, headers: { "Cache-Control": "no-store" } });
  const json = (value: unknown) =>
    Response.json(value, { headers: { "Cache-Control": "no-store" } });

  async function publicPdf(request: Request, path: string) {
    const slug = slugSchema.safeParse(path.slice(3, -4));
    if (!["GET", "HEAD"].includes(request.method) || !path.endsWith(".pdf") || !slug.success)
      return error(404, "not_found");
    const item = (await readIndex()).find(({ slug: value }) => value === slug.data);
    if (!item) return error(404, "not_found");
    const pdf = await readFile(pdfPath(item.file)).catch((cause: NodeJS.ErrnoException) => {
      if (cause.code === "ENOENT") return undefined;
      throw cause;
    });
    if (!pdf) return error(404, "not_found");
    return new Response(request.method === "HEAD" ? null : new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="resume.pdf"',
        "Content-Length": String(pdf.length),
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, noarchive",
      },
    });
  }

  async function preview(request: Request, owner: string) {
    if (!binary) return error(503, "pdf_renderer_unavailable");
    const input = previewRequest.safeParse(await requestJson(request));
    if (!input.success) return error(400, "invalid_version");
    if (rendering) return error(429, "renderer_busy");
    rendering = true;
    try {
      const path = `/v1/resume-versions/${input.data.versionId}`;
      const get = (suffix: string) =>
        fetchApi(new Request(new URL(path + suffix, request.url), { headers: request.headers }));
      const version = await get("");
      const document = await get("/document");
      if (!version.ok || !document.ok) return error(404, "version_not_found");
      const { resumeId } = resumeVersionSchema.parse(await version.json());
      const pdf = await generate(
        renderHtml(resumeDocumentSchema.parse(await document.json())),
        binary,
      );
      const id = randomUUID();
      drafts.set(owner, {
        id,
        resumeId,
        versionId: input.data.versionId,
        pdf,
        expires: Date.now() + 300000,
      });
      return new Response(new Uint8Array(pdf), {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "no-store",
          "X-Preview-Id": id,
        },
      });
    } finally {
      rendering = false;
    }
  }

  async function publish(request: Request, owner: string) {
    const parsed = publishRequest.safeParse(await requestJson(request));
    if (!parsed.success) return error(400, "invalid_preview");
    return await update(async (current) => {
      const draft = drafts.get(owner);
      if (!draft || draft.id !== parsed.data.previewId || draft.expires < Date.now())
        return error(409, "preview_expired");
      const previous = current.find((item) => item.resumeId === draft.resumeId);
      const next: Publication = {
        resumeId: draft.resumeId,
        versionId: draft.versionId,
        file: draft.id,
        slug: previous?.slug ?? randomBytes(24).toString("base64url"),
      };
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(pdfPath(next.file), draft.pdf, { flag: "wx", mode: 0o600 });
      try {
        await save([...current.filter((item) => item !== previous), next]);
      } catch (cause) {
        await rm(pdfPath(next.file), { force: true });
        throw cause;
      }
      if (drafts.get(owner) === draft) drafts.delete(owner);
      if (previous) await rm(pdfPath(previous.file), { force: true });
      return json(describe(next));
    });
  }

  async function unpublish(request: Request) {
    const id = uuidSchema.safeParse(new URL(request.url).searchParams.get("resumeId"));
    if (!id.success) return error(400, "invalid_resume");
    return await update(async (current) => {
      const previous = current.find(({ resumeId }) => resumeId === id.data);
      if (previous) {
        await save(current.filter((item) => item !== previous));
        await rm(pdfPath(previous.file), { force: true });
      }
      return json({ status: "unpublished" });
    });
  }

  return async (request: Request, path: string): Promise<Response | undefined> => {
    if (path.startsWith("/r/")) return await publicPdf(request, path);
    if (path !== base && path !== `${base}/preview`) return undefined;
    const owner = await authenticate(request);
    if (!owner) return error(401, "unauthorized");
    if (request.method === "GET" && path === base)
      return json({ items: (await readIndex()).map(describe), available: Boolean(binary) });
    // The existing launcher Host/Origin check runs before these routes.
    if (
      !request.headers.has("origin") ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return error(403, "invalid_origin");
    const length = Number(request.headers.get("content-length"));
    if (length > 1024 || request.headers.has("transfer-encoding"))
      return error(413, "request_too_large");
    if (request.method === "POST")
      return path === base ? await publish(request, owner) : await preview(request, owner);
    if (request.method === "DELETE" && path === base) return await unpublish(request);
    return error(405, "method_not_allowed");
  };
}
