"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, FileDown, ArrowUpRight, Trash2 } from "lucide-react";
import { useBusiness, useBusinessPage } from "./provider";
import { BusinessDialog, CurrencyField } from "./forms";
import { BusinessHeading, BusinessStatus } from "./crm";
import {
  businessCommandSchema,
  type BusinessCommand,
  type BusinessPage,
  type BusinessRecord,
  type CommercialDraft,
} from "@/lib/business/domain";
import {
  calculateDocument,
  money,
  type CommercialLine,
  type Currency,
} from "@/lib/business/money";
export function businessDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function ConfirmAction({
  title,
  description,
  page,
  onClose,
  command,
  reasonRequired = true,
}: {
  title: string;
  description: string;
  page: BusinessPage;
  onClose: () => void;
  command: (reason: string) => BusinessCommand;
  reasonRequired?: boolean;
}) {
  const { mutate, busy, error } = useBusiness(),
    [reason, setReason] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  return (
    <BusinessDialog title={title} dirty={!!reason} onClose={onClose}>
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (confirmed && (await mutate(command(reason), page.revision)))
            onClose();
        }}
      >
        <p>{description}</p>
        <label>
          Reason / review evidence
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required={reasonRequired}
            maxLength={2000}
          />
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={confirmed}
            required
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          I have reviewed this record and approve this change.
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          {busy ? "Saving…" : title}
        </button>
      </form>
    </BusinessDialog>
  );
}
const labels: Record<string, string> = {
  quotes: "Quotations",
  invoices: "Invoices",
  credits: "Credit notes",
};
export function CommercialList({
  resource,
}: {
  resource: "quotes" | "invoices" | "credits";
}) {
  const params = useSearchParams(),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(0),
    [create, setCreate] = useState(false),
    [currency, setCurrency] = useState("");
  const { data, loading, error, retry } = useBusinessPage(
    resource,
    undefined,
    query,
    {
      ...(params.get("client") ? { clientId: params.get("client")! } : {}),
      ...(status ? { status } : {}),
      ...(currency ? { currency } : {}),
    },
    page,
  );
  return (
    <div className="business-page">
      <BusinessHeading
        title={labels[resource]}
        description={
          resource === "quotes"
            ? "Scope, pricing and explicit acceptance. Every issued version stays intact."
            : resource === "invoices"
              ? "Draft, review and issue. Payment status comes from verified allocations."
              : "Document a reduction against an issued invoice."
        }
      >
        <button className="primary" onClick={() => setCreate(true)}>
          <Plus size={16} /> New draft
        </button>
      </BusinessHeading>
      <section className="glass workspace-panel">
        <div className="business-toolbar">
          <input
            aria-label="Search documents"
            placeholder="Search document or scope…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <select
            aria-label="Document status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {(resource === "quotes"
              ? [
                  "Draft",
                  "Issued",
                  "Accepted",
                  "Rejected",
                  "Expired",
                  "Superseded",
                ]
              : ["Draft", "Issued", "Voided"]
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Currency filter"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All currencies</option>
            {[
              "USD",
              "PKR",
              "EUR",
              "GBP",
              "AED",
              "SAR",
              "CAD",
              "AUD",
              "JPY",
              "KWD",
              "BHD",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {resource === "invoices" && (
            <Link href="/business/credits">Credit notes</Link>
          )}
        </div>
        <BusinessStatus loading={loading} error={error} retry={retry} />
        <div
          className="business-table"
          role="table"
          aria-label={labels[resource]}
        >
          {data?.rows.map((r) => (
            <Link
              className="business-table-row"
              role="row"
              href={"/business/" + resource + "/" + r.id}
              key={r.id}
            >
              <div>
                <strong>{r.name}</strong>
                <small>
                  {data.options.clients.find((c) => c.id === r.client_id)
                    ?.name ?? "Client"}{" "}
                  · {String(r.date)}
                </small>
              </div>
              <div>
                <span className="status-pill">{String(r.status)}</span>
                <small>
                  {resource === "quotes"
                    ? "Version " + String(r.version)
                    : String(r.paymentState ?? r.invoice_type)}
                </small>
              </div>
              <div>
                <strong>
                  {money(String(r.grand_total), r.currency as Currency)}
                </strong>
                {r.balance !== undefined && (
                  <small>
                    {money(String(r.balance), r.currency as Currency)}{" "}
                    outstanding {r.overdue ? "· Overdue" : ""}
                  </small>
                )}
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
        {!loading && !error && !data?.rows.length && (
          <p className="empty-state">
            No {labels[resource].toLowerCase()} yet. Start with a genuine client
            and sender profile.
          </p>
        )}
        <div className="business-pagination">
          <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button disabled={!data?.next} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </div>
      </section>
      {create && data && (
        <DocumentEditor
          kind={
            resource === "quotes"
              ? "quote"
              : resource === "credits"
                ? "credit_note"
                : "invoice"
          }
          page={data}
          clientId={params.get("client") ?? undefined}
          onClose={() => setCreate(false)}
        />
      )}
    </div>
  );
}
function blankLine(): CommercialLine {
  return {
    id: crypto.randomUUID(),
    serviceId: null,
    description: "",
    quantity: "1",
    unit: "service",
    unitPrice: "0",
    lineDiscount: "0",
    taxRate: "0",
  };
}
export function DocumentEditor({
  kind,
  page,
  row,
  items,
  preset,
  clientId,
  onClose,
}: {
  kind: CommercialDraft["kind"];
  page: BusinessPage;
  row?: BusinessRecord;
  items?: CommercialLine[];
  preset?: Partial<CommercialDraft>;
  clientId?: string;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    router = useRouter(),
    [validation, setValidation] = useState(""),
    [draft, setDraft] = useState<CommercialDraft>(() => ({
      id: row?.id ?? crypto.randomUUID(),
      kind,
      profileId: String(
        row?.profile_id ??
          page.options.profiles.find((p) => p.active)?.id ??
          "",
      ),
      clientId: String(row?.client_id ?? clientId ?? ""),
      projectId: (row?.project_id as string) ?? null,
      leadId: (row?.lead_id as string) ?? null,
      sourceId: (row?.source_id as string) ?? null,
      currency: (row?.currency ??
        page.options.profiles[0]?.currency ??
        "USD") as Currency,
      date: String(row?.date ?? businessDate()),
      dueDate: String(row?.due_date ?? ""),
      discountRate: String(row?.discount_rate ?? "0"),
      items: items ?? [blankLine()],
      details: row?.details ?? {},
      invoiceType: (row?.invoice_type ??
        "Standard") as CommercialDraft["invoiceType"],
      ...preset,
    }));
  const [dirty, setDirty] = useState(false),
    set = (patch: Partial<CommercialDraft>) => {
      setDraft((d) => ({ ...d, ...patch }));
      setDirty(true);
    },
    line = (id: string, patch: Partial<CommercialLine>) =>
      set({
        items: draft.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }),
    detail = (key: string, value: string) =>
      set({ details: { ...draft.details, [key]: value } });
  const sources = useBusinessPage(
      kind === "credit_note" ? "invoices" : "quotes",
      undefined,
      "",
      {
        clientId: draft.clientId || "00000000-0000-0000-0000-000000000000",
        status: kind === "credit_note" ? "Issued" : "Accepted",
      },
    ),
    projects = page.options.projects.filter(
      (p) => p.client_id === draft.clientId && p.kind === "client",
    );
  let total: ReturnType<typeof calculateDocument> | null = null,
    calculationError = "";
  try {
    total = calculateDocument(draft.currency, draft.items, draft.discountRate);
  } catch (e) {
    calculationError = e instanceof Error ? e.message : "Check line items";
  }
  return (
    <BusinessDialog
      title={row ? "Edit draft" : "Create " + kind.replace("_", " ") + " draft"}
      dirty={dirty}
      onClose={onClose}
    >
      <form
        className="task-form business-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = businessCommandSchema.safeParse({
            action: "save_draft",
            record: draft,
          });
          if (!parsed.success) {
            setValidation(
              parsed.error.issues[0].path.join(".") +
                ": " +
                parsed.error.issues[0].message,
            );
            return;
          }
          if (calculationError) {
            setValidation(calculationError);
            return;
          }
          if (await mutate(parsed.data, page.revision)) {
            onClose();
            router.push(
              "/business/" +
                (kind === "quote"
                  ? "quotes"
                  : kind === "invoice"
                    ? "invoices"
                    : "credits") +
                "/" +
                draft.id,
            );
          }
        }}
      >
        <div className="form-grid">
          <label>
            Sender profile
            <select
              aria-label="Sender profile"
              required
              value={draft.profileId}
              onChange={(e) => {
                const p = page.options.profiles.find(
                  (p) => p.id === e.target.value,
                );
                set({
                  profileId: e.target.value,
                  currency: (p?.currency ?? draft.currency) as Currency,
                });
              }}
            >
              <option value="">Choose sender</option>
              {page.options.profiles
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Client
            <select
              aria-label="Client"
              required
              value={draft.clientId}
              onChange={(e) =>
                set({
                  clientId: e.target.value,
                  sourceId: null,
                  projectId: null,
                })
              }
            >
              <option value="">Choose client</option>
              {page.options.clients
                .filter((c) => c.status !== "Archived")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <CurrencyField
            value={draft.currency}
            onChange={(v) => set({ currency: v as Currency })}
          />
          <label>
            Project · optional
            <select
              value={draft.projectId ?? ""}
              onChange={(e) => set({ projectId: e.target.value || null })}
            >
              <option value="">Unassigned</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Document date
            <input
              required
              type="date"
              value={draft.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </label>
          <label>
            {kind === "quote" ? "Valid until" : "Due date"}
            <input
              type="date"
              min={draft.date}
              value={draft.dueDate}
              onChange={(e) => set({ dueDate: e.target.value })}
            />
          </label>
          {kind !== "quote" && (
            <label>
              {kind === "credit_note"
                ? "Source invoice · required"
                : "Accepted source quote · optional"}
              <select
                required={kind === "credit_note"}
                value={draft.sourceId ?? ""}
                onChange={(e) => set({ sourceId: e.target.value || null })}
              >
                <option value="">Choose source</option>
                {sources.data?.rows
                  .filter(
                    (d) =>
                      d.profile_id === draft.profileId &&
                      d.currency === draft.currency,
                  )
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {kind === "invoice" && (
            <label>
              Invoice type
              <select
                value={draft.invoiceType}
                onChange={(e) =>
                  set({
                    invoiceType: e.target
                      .value as CommercialDraft["invoiceType"],
                  })
                }
              >
                {["Standard", "Deposit", "Milestone", "Final", "Retainer"].map(
                  (t) => (
                    <option key={t}>{t}</option>
                  ),
                )}
              </select>
            </label>
          )}
        </div>
        {!page.options.profiles.length && (
          <p>
            Add a <Link href="/business/profiles">sender profile</Link> first.
          </p>
        )}
        {!page.options.clients.length && (
          <p>
            Add a <Link href="/business/clients">client</Link> first.
          </p>
        )}
        <h3>Line items</h3>
        {draft.items.map((i, index) => (
          <fieldset className="business-line-editor" key={i.id}>
            <legend>Item {index + 1}</legend>
            <label>
              Service template · optional
              <select
                aria-label="Service template · optional"
                value={i.serviceId ?? ""}
                onChange={(e) => {
                  const s = page.options.services.find(
                    (s) => s.id === e.target.value,
                  );
                  line(i.id, {
                    serviceId: s?.id ?? null,
                    ...(s
                      ? {
                          description:
                            s.name +
                            (s.details?.deliverables
                              ? "\n" + s.details.deliverables
                              : ""),
                          unitPrice:
                            s.currency === draft.currency
                              ? String(s.amount ?? "0")
                              : "0",
                        }
                      : {}),
                  });
                  if (s && s.currency !== draft.currency)
                    setValidation(
                      "Service currency differs. Enter an explicit price in " +
                        draft.currency +
                        ".",
                    );
                }}
              >
                <option value="">Custom line item</option>
                {page.options.services
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {String(s.currency)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Description / deliverables
              <textarea
                required
                value={i.description}
                maxLength={8000}
                onChange={(e) => line(i.id, { description: e.target.value })}
              />
            </label>
            <div className="business-line-numbers">
              {(
                [
                  "quantity",
                  "unit",
                  "unitPrice",
                  "lineDiscount",
                  "taxRate",
                ] as const
              ).map((k) => (
                <label key={k}>
                  {
                    {
                      quantity: "Quantity",
                      unit: "Unit",
                      unitPrice: "Unit price",
                      lineDiscount: "Line discount",
                      taxRate: "Tax %",
                    }[k]
                  }
                  <input
                    required
                    inputMode={k === "unit" ? "text" : "decimal"}
                    value={i[k]}
                    onChange={(e) => line(i.id, { [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={draft.items.length === 1}
              onClick={() =>
                set({ items: draft.items.filter((l) => l.id !== i.id) })
              }
            >
              <Trash2 size={14} /> Remove item
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={draft.items.length >= 100}
          onClick={() => set({ items: [...draft.items, blankLine()] })}
        >
          <Plus size={14} /> Add item
        </button>
        <label>
          Document discount %
          <input
            inputMode="decimal"
            value={draft.discountRate}
            onChange={(e) => set({ discountRate: e.target.value })}
          />
        </label>
        {total && (
          <div className="business-totals">
            <span>
              Subtotal <b>{money(total.subtotal, draft.currency)}</b>
            </span>
            <span>
              Discounts <b>{money(total.discountTotal, draft.currency)}</b>
            </span>
            <span>
              Tax <b>{money(total.taxTotal, draft.currency)}</b>
            </span>
            <strong>
              Total <b>{money(total.grandTotal, draft.currency)}</b>
            </strong>
          </div>
        )}
        {[
          "scope",
          "deliverables",
          "exclusions",
          "timeline",
          "revisions",
          "terms",
          "paymentSchedule",
        ].map((k) => (
          <label key={k}>
            {
              (
                {
                  scope: "Scope",
                  deliverables: "Deliverables",
                  exclusions: "Exclusions",
                  timeline: "Timeline",
                  revisions: "Included revisions",
                  terms: "Terms",
                  paymentSchedule: "Payment schedule",
                } as Record<string, string>
              )[k]
            }
            <textarea
              maxLength={k === "revisions" ? 1000 : 10000}
              value={String(
                draft.details[k as keyof typeof draft.details] ?? "",
              )}
              onChange={(e) => detail(k, e.target.value)}
            />
          </label>
        ))}
        <p>
          Tax rates are entered explicitly. Totals round each line to the
          currency minor unit; discount applies before tax.
        </p>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button
          className="primary"
          disabled={
            busy ||
            !page.options.profiles.length ||
            !page.options.clients.length
          }
        >
          {busy ? "Saving…" : "Save draft"}
        </button>
      </form>
    </BusinessDialog>
  );
}
export function CommercialDetail({
  resource,
  id,
}: {
  resource: "quotes" | "invoices" | "credits";
  id: string;
}) {
  const { data, loading, error, retry } = useBusinessPage(resource, id),
    { mutate, busy } = useBusiness(),
    [edit, setEdit] = useState(false),
    [transition, setTransition] = useState(""),
    [newKind, setNewKind] = useState<"invoice" | "credit_note" | null>(null),
    [convert, setConvert] = useState(false),
    router = useRouter(),
    row = data?.rows[0],
    items = (data?.detail?.items ?? []) as CommercialLine[];
  if (!row)
    return (
      <div className="business-page">
        <BusinessStatus loading={loading} error={error} retry={retry} />
        {!loading && !error && <p>Document not found.</p>}
      </div>
    );
  const isQuote = resource === "quotes",
    snapshot = row.snapshot as Record<string, unknown> | null,
    calc = snapshot?.calculation as
      ReturnType<typeof calculateDocument> | undefined,
    currency = row.currency as Currency;
  return (
    <div className="business-page">
      <BusinessHeading
        title={row.name}
        description={
          (isQuote
            ? "Quotation · Version " + row.version
            : "Commercial document") +
          " · " +
          String(row.status)
        }
      >
        <Link href={"/business/" + resource}>
          All {labels[resource].toLowerCase()}
        </Link>
        <a
          className="primary"
          href={"/api/business/pdf/" + id}
          target="_blank"
          rel="noreferrer"
        >
          <FileDown size={16} /> Preview PDF
        </a>
        <a href={"/api/business/pdf/" + id + "?download=1"}>Download</a>
        <button
          onClick={() => {
            navigator.clipboard.writeText(window.location.href).catch(() => {});
          }}
        >
          Copy private link
        </button>
      </BusinessHeading>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      <section className="glass workspace-panel">
        <div className="business-summary-grid">
          <div>
            <small>Client</small>
            <Link href={"/business/clients/" + String(row.client_id)}>
              {data!.options.clients.find((c) => c.id === row.client_id)
                ?.name ?? "Client"}
            </Link>
          </div>
          <div>
            <small>Sender</small>
            <strong>
              {String(
                (snapshot?.sender as BusinessRecord)?.name ??
                  data!.options.profiles.find((p) => p.id === row.profile_id)
                    ?.name ??
                  "Sender",
              )}
            </strong>
          </div>
          <div>
            <small>Total</small>
            <strong>{money(String(row.grand_total), currency)}</strong>
          </div>
          {row.balance !== undefined && (
            <div>
              <small>Outstanding {row.overdue ? "· Overdue" : ""}</small>
              <strong>{money(String(row.balance), currency)}</strong>
            </div>
          )}
          <div>
            <small>{isQuote ? "Valid until" : "Due"}</small>
            <strong>{String(row.due_date ?? "Not set")}</strong>
          </div>
        </div>
        <div className="routine-actions">
          {row.status === "Draft" && (
            <>
              <button onClick={() => setEdit(true)}>Edit draft</button>
              <button
                className="primary"
                onClick={() => setTransition("Issued")}
              >
                Review & issue…
              </button>
            </>
          )}
          {isQuote &&
            row.status === "Issued" &&
            ["Accepted", "Rejected", "Expired"].map((s) => (
              <button key={s} onClick={() => setTransition(s)}>
                Record {s.toLowerCase()}…
              </button>
            ))}
          {isQuote && row.status !== "Draft" && (
            <button
              disabled={busy}
              onClick={async () => {
                const id = crypto.randomUUID();
                if (
                  await mutate(
                    { action: "revise_document", id: row.id, newId: id },
                    data!.revision,
                  )
                )
                  router.push("/business/quotes/" + id);
              }}
            >
              Create revision draft
            </button>
          )}
          {isQuote && row.status === "Accepted" && (
            <>
              <button onClick={() => setNewKind("invoice")}>
                Create invoice draft
              </button>
              {data!.detail?.linkedProject ? (
                <Link
                  href={
                    "/business/projects/" + String(data!.detail.linkedProject)
                  }
                >
                  Open delivery project
                </Link>
              ) : (
                <button onClick={() => setConvert(true)}>
                  Create delivery project…
                </button>
              )}
            </>
          )}
          {resource === "invoices" && row.status === "Issued" && (
            <>
              <button onClick={() => setNewKind("credit_note")}>
                Create credit note draft
              </button>
              <Link href={"/business/payments?client=" + String(row.client_id)}>
                Record / allocate payment
              </Link>
              <button onClick={() => setTransition("Voided")}>
                Void with reason…
              </button>
            </>
          )}
          {resource === "credits" && row.status === "Issued" && (
            <button onClick={() => setTransition("Voided")}>
              Void credit with reason…
            </button>
          )}
        </div>
      </section>
      <section className="glass workspace-panel">
        <h2>Scope & line items</h2>
        {(calc?.items ?? items).map((i, index) => (
          <div className="business-document-item" key={i.id}>
            <div>
              <small>
                Item {index + 1} · {i.quantity} {i.unit} ×{" "}
                {money(i.unitPrice, currency)}
              </small>
              <p>{i.description}</p>
            </div>
            <strong>
              {money(
                "total" in i
                  ? String(i.total)
                  : calculateDocument(currency, [i], String(row.discount_rate))
                      .grandTotal,
                currency,
              )}
            </strong>
          </div>
        ))}
        <div className="business-totals">
          <span>
            Subtotal <b>{money(String(row.subtotal), currency)}</b>
          </span>
          <span>
            Discounts <b>{money(String(row.discount_total), currency)}</b>
          </span>
          <span>
            Tax <b>{money(String(row.tax_total), currency)}</b>
          </span>
          <strong>
            Total <b>{money(String(row.grand_total), currency)}</b>
          </strong>
        </div>
        {Object.entries(
          (snapshot?.details ?? row.details) as Record<string, unknown>,
        )
          .filter(([k, v]) => v && k !== "notes" && k !== "logoDocumentId")
          .map(([k, v]) => (
            <div key={k} className="business-prose">
              <h3>{k.replace(/([A-Z])/g, " $1")}</h3>
              <p>{String(v)}</p>
            </div>
          ))}
        {!!row.decision_reason && (
          <p className="business-prose">
            Recorded decision: {String(row.decision_reason)}
          </p>
        )}
      </section>
      {!!(data!.detail?.revisions as BusinessRecord[])?.length && (
        <section className="glass workspace-panel">
          <h2>Version history</h2>
          {(data!.detail!.revisions as BusinessRecord[]).map((r) => (
            <Link
              className="business-related-row"
              key={r.id}
              href={"/business/quotes/" + r.id}
            >
              {r.name} · v{String(r.version)}
              <span>{String(r.status)}</span>
            </Link>
          ))}
        </section>
      )}
      {edit && (
        <DocumentEditor
          kind={row.kind as CommercialDraft["kind"]}
          row={row}
          items={items}
          page={data!}
          onClose={() => setEdit(false)}
        />
      )}
      {transition && (
        <ConfirmAction
          title={
            transition === "Issued"
              ? "Issue document"
              : "Record " + transition.toLowerCase()
          }
          description={
            (transition === "Issued"
              ? "This freezes the sender, client, items and terms at " +
                money(String(row.grand_total), currency) +
                ". A number is assigned at issue."
              : "This records your reviewed decision. Acceptance is an internal record, not an electronic signature.") +
            " No message is sent."
          }
          page={data!}
          onClose={() => setTransition("")}
          command={(reason) => ({
            action: "document_transition",
            id,
            status: transition as "Issued",
            reason,
            confirmed: true,
          })}
        />
      )}
      {newKind && (
        <DocumentEditor
          kind={newKind}
          page={data!}
          items={items.map((i) => ({ ...i, id: crypto.randomUUID() }))}
          preset={{
            profileId: String(row.profile_id),
            clientId: String(row.client_id),
            projectId: (data!.detail?.linkedProject ??
              row.project_id ??
              null) as string | null,
            sourceId: id,
            currency,
            details: { ...row.details },
            invoiceType: "Standard",
          }}
          onClose={() => setNewKind(null)}
        />
      )}
      {convert && (
        <QuoteProjectDialog
          row={row}
          page={data!}
          onClose={() => setConvert(false)}
        />
      )}
    </div>
  );
}
function QuoteProjectDialog({
  row,
  page,
  onClose,
}: {
  row: BusinessRecord;
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    router = useRouter(),
    [name, setName] = useState("Client delivery"),
    [milestones, setMilestones] = useState(""),
    [target, setTarget] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  return (
    <BusinessDialog
      title="Create delivery project"
      dirty={!!milestones}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const id = crypto.randomUUID();
          const result = await mutate(
            {
              action: "quote_project",
              id: row.id,
              projectId: id,
              name,
              milestones: milestones
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
              target,
            },
            page.revision,
          );
          if (result) {
            onClose();
            router.push("/business/projects/" + (result.id ?? id));
          }
        }}
      >
        <p>
          Creates one project in your existing task system. The accepted
          commercial snapshot stays unchanged.
        </p>
        <label>
          Project name
          <input
            value={name}
            required
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Milestones · one per line
          <textarea
            value={milestones}
            onChange={(e) => setMilestones(e.target.value)}
          />
        </label>
        <label>
          Target date
          <input
            type="date"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          Create this project and its milestones.
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          Create project
        </button>
      </form>
    </BusinessDialog>
  );
}
