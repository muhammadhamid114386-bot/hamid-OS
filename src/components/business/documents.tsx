"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Upload, Download } from "lucide-react";
import { useBusinessPage } from "./provider";
import { BusinessHeading, BusinessStatus } from "./crm";
import { BusinessDialog } from "./forms";
import type { BusinessPage } from "@/lib/business/domain";
const resources: Record<string, string> = {
  client: "clients",
  lead: "leads",
  project: "projects",
  quote: "quotes",
  invoice: "invoices",
  payment: "payments",
  expense: "expenses",
  profile: "profiles",
};
export function DocumentsPage() {
  const params = useSearchParams(),
    initial = Object.keys(resources).find((k) => params.get(k)),
    [type, setType] = useState(initial ?? "client"),
    [entityId, setEntity] = useState(initial ? params.get(initial)! : ""),
    [create, setCreate] = useState(false),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    filters: Record<string, string | boolean> = entityId
      ? { entityType: type, entityId }
      : {},
    result = useBusinessPage("documents", undefined, query, filters, page);
  return (
    <div className="business-page">
      <BusinessHeading
        title="Private documents"
        description="Client files, contracts, receipts and sender logos, available only inside your account."
      >
        <button className="primary" onClick={() => setCreate(true)}>
          <Upload size={15} /> Upload file
        </button>
      </BusinessHeading>
      <section className="glass workspace-panel">
        <div className="business-toolbar">
          <input
            aria-label="Search file names"
            value={query}
            placeholder="Search file name…"
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          {entityId && (
            <button onClick={() => setEntity("")}>Clear record filter</button>
          )}
        </div>
        <BusinessStatus
          loading={result.loading}
          error={result.error}
          retry={result.retry}
        />
        {result.data?.rows.map((d) => (
          <div className="business-related-row" key={d.id}>
            <span>
              <strong>{d.name}</strong>
              <small>
                {String(d.entity_type)} · {String(d.state)} ·{" "}
                {Math.ceil(Number(d.size_bytes) / 1024)} KB
              </small>
            </span>
            {d.state === "Ready" ? (
              <a href={"/api/business/files?id=" + d.id}>
                <Download size={16} /> Download
              </a>
            ) : (
              <span>
                {d.state === "Failed" ? "Upload failed" : "Upload pending"}
              </span>
            )}
          </div>
        ))}
        {!result.loading && !result.error && !result.data?.rows.length && (
          <p className="empty-state">No files uploaded for this view.</p>
        )}
        <div className="business-pagination">
          <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button
            disabled={!result.data?.next}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      </section>
      {create && result.data && (
        <UploadDialog
          page={result.data}
          initialType={type}
          initialId={entityId}
          onClose={() => setCreate(false)}
          onSaved={() => {
            result.retry();
            setCreate(false);
          }}
          setFilter={(t, id) => {
            setType(t);
            setEntity(id);
          }}
        />
      )}
    </div>
  );
}
function UploadDialog({
  page,
  initialType,
  initialId,
  onClose,
  onSaved,
  setFilter,
}: {
  page: BusinessPage;
  initialType: string;
  initialId: string;
  onClose: () => void;
  onSaved: () => void;
  setFilter: (type: string, id: string) => void;
}) {
  const [type, setType] = useState(initialType),
    [entityId, setEntity] = useState(initialId),
    [search, setSearch] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [id, setId] = useState(crypto.randomUUID()),
    records = useBusinessPage(resources[type], undefined, search);
  return (
    <BusinessDialog
      title="Upload private evidence"
      dirty={!!file}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!file) return;
          setBusy(true);
          try {
            const body = new FormData();
            body.set("id", id);
            body.set(
              "revision",
              String(records.data?.revision ?? page.revision),
            );
            body.set("entityType", type);
            body.set("entityId", entityId);
            body.set("file", file);
            const response = await fetch("/api/business/files", {
                method: "POST",
                body,
                cache: "no-store",
              }),
              result = await response.json();
            if (!response.ok) throw Error(result.error ?? "Upload failed.");
            setFilter(type, entityId);
            onSaved();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Upload failed.");
            setId(crypto.randomUUID());
            records.retry();
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Attach to
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setEntity("");
              setSearch("");
            }}
          >
            {Object.keys(resources).map((k) => (
              <option key={k} value={k}>
                {k[0].toUpperCase() + k.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Find record
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search records…"
          />
        </label>
        <label>
          Record
          <select
            required
            value={entityId}
            onChange={(e) => setEntity(e.target.value)}
          >
            <option value="">Choose record</option>
            {records.data?.rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <BusinessStatus
          loading={records.loading}
          error={records.error}
          retry={records.retry}
        />
        <label>
          File · up to 3 MB
          <input
            required
            type="file"
            accept="application/pdf,image/png,image/jpeg,text/plain"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <p>
          PDF, PNG, JPEG or UTF-8 text. Upload a new file to preserve earlier
          evidence. Downloads require an active owner session.
        </p>
        {type === "profile" && (
          <p>
            After uploading a PNG/JPEG, select it as the logo in the sender
            profile editor.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !file || !entityId}>
          {busy ? "Uploading…" : "Upload private file"}
        </button>
      </form>
    </BusinessDialog>
  );
}
