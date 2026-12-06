import { useEffect, useState } from "react";

type Version = {
  id: string;
  seq: number;
  createdAt: string;
  resumeId: string;
  manifest: { resume: { name: string } };
};
type Link = { resumeId: string; versionId: string; url: string };
type Preview = { id: string; url: string };

const endpoint = "/v1/published-resumes";
const button =
  "rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold disabled:opacity-50";
const primary =
  "rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand disabled:opacity-50";

function request(path: string, token?: string, method = "GET", body?: object) {
  return fetch(path, {
    method,
    cache: "no-store",
    headers: {
      ...(token ? { "x-keepcv-session": token } : {}),
      ...(method !== "GET" ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

export function PublishPage({ token }: { token: string | undefined }) {
  const [links, setLinks] = useState<Link[]>();
  const [available, setAvailable] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [version, select] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirm, setConfirm] = useState<string>();

  useEffect(() => {
    let mounted = true;
    void Promise.all([request(endpoint, token), request("/v1/resume-versions", token)])
      .then(async ([published, saved]) => {
        if (!published.ok || !saved.ok) throw new Error();
        const listing: { items: Link[]; available: boolean } = await published.json();
        const history: { items: Version[] } = await saved.json();
        if (!mounted) return;
        setLinks(listing.items);
        setAvailable(listing.available);
        setVersions(history.items.toReversed());
      })
      .catch(() => {
        if (mounted) setError("Published resumes could not be loaded.");
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );

  async function act(work: () => Promise<void>, refusal: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch {
      setError(refusal);
    } finally {
      setBusy(false);
    }
  }

  const selected = versions.find(({ id }) => id === version);
  const replacing = links?.some(({ resumeId }) => resumeId === selected?.resumeId);
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-5 py-9 text-text">
      <header>
        <a href="/resumes" className="text-brand-text underline">
          Back to resumes
        </a>
        <h1 className="mt-3 text-3xl font-semibold">Published resumes</h1>
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="grid gap-4 rounded-xl border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold">Publish a saved Version</h2>
        {!links && !error && <p role="status">Loading saved Versions...</p>}
        {links && !available && <p>Set KEEPCV_PDF_CHROMIUM on the launcher to generate PDFs.</p>}
        {links && available && versions.length === 0 && (
          <p>Save a Version from a resume before publishing.</p>
        )}
        {available && versions.length > 0 && (
          <>
            <label className="grid gap-2">
              Resume Version
              <select
                className={button}
                value={version}
                disabled={busy}
                onChange={(event) => {
                  select(event.target.value);
                  setPreview(undefined);
                  setReviewed(false);
                }}
              >
                <option value="">Choose a Version</option>
                {versions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.manifest.resume.name} · Version {item.seq} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button
                type="button"
                className={button}
                disabled={!version || busy}
                onClick={() =>
                  void act(async () => {
                    setPreview(undefined);
                    setReviewed(false);
                    const response = await request(`${endpoint}/preview`, token, "POST", {
                      versionId: version,
                    });
                    const id = response.headers.get("x-preview-id");
                    if (!response.ok || !id) throw new Error();
                    setPreview({ id, url: URL.createObjectURL(await response.blob()) });
                  }, "The PDF could not be generated. Check the renderer and try again.")
                }
              >
                Generate PDF preview
              </button>
            </div>
          </>
        )}
        {preview && (
          <div className="grid gap-3">
            <a
              className="text-brand-text underline"
              href={preview.url}
              target="_blank"
              rel="noreferrer"
            >
              Open PDF preview in a new tab
            </a>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={reviewed}
                disabled={busy}
                onChange={(event) => setReviewed(event.target.checked)}
              />
              I reviewed the PDF and understand that anyone with the link can download it.
            </label>
            <div>
              <button
                type="button"
                className={primary}
                disabled={!reviewed || busy}
                onClick={() =>
                  void act(async () => {
                    const response = await request(endpoint, token, "POST", {
                      previewId: preview.id,
                    });
                    if (!response.ok) throw new Error();
                    const link: Link = await response.json();
                    setLinks((items) => [
                      ...(items ?? []).filter(({ resumeId }) => resumeId !== link.resumeId),
                      link,
                    ]);
                    setPreview(undefined);
                    setReviewed(false);
                    setNotice(replacing ? "Published PDF updated." : "Resume PDF published.");
                  }, "The PDF was not confirmed as published. Generate a fresh preview and try again.")
                }
              >
                {replacing ? "Update published PDF" : "Publish PDF"}
              </button>
            </div>
          </div>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Live links</h2>
        {links?.length === 0 && <p>No published resumes.</p>}
        {links?.map((link) => {
          const active = versions.find(({ id }) => id === link.versionId);
          return (
            <article
              key={link.resumeId}
              className="grid gap-3 rounded-xl border border-line bg-surface p-5"
            >
              <h3 className="font-semibold">
                {active?.manifest.resume.name ?? "Published resume"}
              </h3>
              {active && <p>Version {active.seq}</p>}
              <a
                className="break-all text-brand-text underline"
                href={link.url}
                target="_blank"
                rel="noreferrer"
              >
                Open live PDF
              </a>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    void act(async () => {
                      await navigator.clipboard.writeText(
                        new URL(link.url, window.location.origin).href,
                      );
                      setNotice("Link copied.");
                    }, "The link could not be copied. Use Open live PDF to copy it.")
                  }
                >
                  Copy link
                </button>
                {confirm === link.resumeId ? (
                  <>
                    <button
                      type="button"
                      className={button}
                      disabled={busy}
                      onClick={() =>
                        void act(async () => {
                          const response = await request(
                            `${endpoint}?resumeId=${link.resumeId}`,
                            token,
                            "DELETE",
                          );
                          if (!response.ok) throw new Error();
                          setLinks((items) =>
                            items?.filter(({ resumeId }) => resumeId !== link.resumeId),
                          );
                          setConfirm(undefined);
                          setNotice("Resume unpublished.");
                        }, "Unpublishing could not be confirmed.")
                      }
                    >
                      Confirm unpublish
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={busy}
                      onClick={() => setConfirm(undefined)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={button}
                    disabled={busy}
                    onClick={() => setConfirm(link.resumeId)}
                  >
                    Unpublish
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
