"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  ArrowUpRight,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useBusiness, useBusinessPage } from "./provider";
import {
  EntityEditor,
  InteractionEditor,
  entityDraft,
  CurrencyField,
} from "./forms";
import {
  LEAD_STAGES,
  businessCommandSchema,
  type BusinessRecord,
  type BusinessPage,
} from "@/lib/business/domain";
import { money, type Currency } from "@/lib/business/money";
export function BusinessHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading business-heading">
      <div>
        <div className="eyebrow">Founder business workspace</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="page-heading-actions">{children}</div>
    </div>
  );
}
export function BusinessStatus({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string;
  retry: () => void;
}) {
  return error ? (
    <div className="business-error" role="alert">
      {error} <button onClick={retry}>Retry</button>
    </div>
  ) : loading ? (
    <p className="business-loading" role="status">
      Updating business records…
    </p>
  ) : null;
}
export function BusinessList({ resource }: { resource: string }) {
  const { mutate, busy, error: saveError } = useBusiness(),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [pageIndex, setPageIndex] = useState(0),
    [sort, setSort] = useState("recent"),
    [rankingCurrency, setRankingCurrency] = useState("USD"),
    [status, setStatus] = useState(""),
    [view, setView] = useState("list"),
    [follow, setFollow] = useState(false),
    [country, setCountry] = useState(""),
    [source, setSource] = useState(""),
    [category, setCategory] = useState(""),
    [service, setService] = useState(""),
    [min, setMin] = useState(""),
    [created, setCreated] = useState("");
  const [editing, setEditing] = useState<BusinessRecord | "new" | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPageIndex(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  const filters: Record<string, string | boolean> = {};
  if (resource === "clients" && ["amount", "collected"].includes(sort)) {
    filters.financeMetric = sort === "collected" ? "collected" : "outstanding";
    filters.currency = rankingCurrency;
  }
  if (status) filters[resource === "leads" ? "stage" : "status"] = status;
  if (follow) filters.followUpDue = true;
  if (country) filters.country = country;
  if (source) filters.source = source;
  if (category) filters.category = category;
  if (service) filters.serviceId = service;
  if (min) filters.minValue = min;
  if (created) filters.createdFrom = created;
  const { data, loading, error, retry } = useBusinessPage(
      resource,
      undefined,
      query,
      filters,
      pageIndex,
      sort === "collected" ? "amount" : sort,
    ),
    rows = data?.rows ?? [];
  const labels: Record<string, [string, string]> = {
      leads: ["CRM & leads", "Keep the next conversation and next step clear."],
      clients: [
        "Your clients",
        "Relationships, delivery and commercial history in one place.",
      ],
      services: [
        "Services & pricing",
        "Reusable scope and starting prices. Issued documents keep their snapshots.",
      ],
      profiles: [
        "Business profiles",
        "Genuine sender identities, payment instructions and document prefixes.",
      ],
      expenses: ["Expenses", "Recorded costs stay separate from cash paid."],
      activity: ["Business activity", "An audit trail of actual changes."],
      contacts: [
        "Client contacts",
        "Keep people connected to the right company.",
      ],
    },
    [title, description] = labels[resource] ?? [
      resource,
      "Your business records.",
    ];
  const move = async (row: BusinessRecord, stage: string) => {
    if (stage === "Lost") {
      setEditing({ ...row, stage });
      return;
    }
    const record = entityDraft("leads", row);
    record.stage = stage;
    const p = businessCommandSchema.parse({ action: "save_leads", record });
    await mutate(p, data!.revision);
  };
  return (
    <div className="business-page">
      <BusinessHeading title={title} description={description}>
        {resource !== "activity" && (
          <button className="primary" onClick={() => setEditing("new")}>
            <Plus size={15} />{" "}
            {resource === "leads"
              ? "Quick add lead"
              : resource === "profiles"
                ? "Add business profile"
                : "Add " + resource.slice(0, -1)}
          </button>
        )}
      </BusinessHeading>
      <section className="glass workspace-panel business-list-panel">
        <div className="business-toolbar">
          <div className="filter-search">
            <Search size={16} />
            <input
              aria-label="Search business records"
              placeholder="Search name, company or reference…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="sr-only" htmlFor="business-sort">
            Sort records
          </label>
          <select
            id="business-sort"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPageIndex(0);
            }}
          >
            <option value="recent">Recently created</option>
            <option value="name">Name A–Z</option>
            <option value="amount">
              {resource === "clients" ? "Highest outstanding" : "Highest value"}
            </option>
            {resource === "clients" && (
              <option value="collected">Highest collections</option>
            )}
          </select>
          {resource === "clients" && ["amount", "collected"].includes(sort) && (
            <CurrencyField
              value={rankingCurrency}
              onChange={setRankingCurrency}
            />
          )}
          {resource === "leads" && (
            <div className="tabs">
              {["list", "board"].map((v) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  {v === "list" ? "List" : "Pipeline"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="business-filters">
          {["leads", "clients", "expenses"].includes(resource) && (
            <select
              aria-label="Filter business status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPageIndex(0);
              }}
            >
              <option value="">All statuses</option>
              {(resource === "leads"
                ? LEAD_STAGES
                : resource === "clients"
                  ? ["Active", "On hold", "Archived"]
                  : ["Unpaid", "Paid", "Reversed"]
              ).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          {["leads", "clients"].includes(resource) && (
            <>
              <label
                className="inline-choice"
                style={resource === "clients" ? { display: "none" } : undefined}
              >
                <input
                  type="checkbox"
                  checked={follow}
                  onChange={(e) => {
                    setFollow(e.target.checked);
                    setPageIndex(0);
                  }}
                />{" "}
                Follow-up due
              </label>
              <details>
                <summary>More filters</summary>
                <div className="business-filter-fields">
                  <input
                    aria-label="Country filter"
                    placeholder="Country"
                    value={country}
                    onChange={(e) => {
                      setCountry(e.target.value);
                      setPageIndex(0);
                    }}
                  />
                  <input
                    aria-label="Source filter"
                    placeholder="Source"
                    value={source}
                    onChange={(e) => {
                      setSource(e.target.value);
                      setPageIndex(0);
                    }}
                  />
                  <input
                    aria-label="Category filter"
                    placeholder="Business category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setPageIndex(0);
                    }}
                  />
                  <select
                    aria-label="Interested service filter"
                    value={service}
                    onChange={(e) => {
                      setService(e.target.value);
                      setPageIndex(0);
                    }}
                  >
                    <option value="">Any interested service</option>
                    {data?.options.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Minimum opportunity value"
                    placeholder="Minimum value"
                    inputMode="decimal"
                    value={min}
                    onChange={(e) => {
                      if (/^\d*(\.\d*)?$/.test(e.target.value)) {
                        setMin(e.target.value);
                        setPageIndex(0);
                      }
                    }}
                  />
                  <label>
                    Created from
                    <input
                      type="date"
                      value={created}
                      onChange={(e) => {
                        setCreated(e.target.value);
                        setPageIndex(0);
                      }}
                    />
                  </label>
                </div>
              </details>
            </>
          )}
        </div>
        <BusinessStatus loading={loading} error={error} retry={retry} />
        {saveError && <p role="alert">{saveError}</p>}
        {view === "board" && resource === "leads" ? (
          <div className="business-kanban" aria-label="Lead pipeline">
            {LEAD_STAGES.map((stage) => (
              <section
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const row = rows.find(
                    (r) => r.id === e.dataTransfer.getData("text/plain"),
                  );
                  if (row && !busy) void move(row, stage);
                }}
              >
                <div className="card-heading">
                  <h2>{stage}</h2>
                  <span>{rows.filter((r) => r.stage === stage).length}</span>
                </div>
                {rows
                  .filter((r) => r.stage === stage)
                  .map((row) => (
                    <article
                      key={row.id}
                      draggable={!busy}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", row.id)
                      }
                    >
                      <Link href={"/business/leads/" + row.id}>
                        <strong>{row.name}</strong>
                        <small>
                          {String(row.details?.contactName ?? "No contact yet")}
                        </small>
                      </Link>
                      <span className="business-amount">
                        {money(String(row.amount), row.currency as Currency)}
                      </span>
                      <small>
                        {row.follow_up_at
                          ? "Follow up " +
                            new Intl.DateTimeFormat("en", {
                              timeZone: "Asia/Karachi",
                              dateStyle: "medium",
                            }).format(new Date(String(row.follow_up_at)))
                          : "No follow-up scheduled"}
                      </small>
                      <label className="sr-only" htmlFor={"stage-" + row.id}>
                        Stage for {row.name}
                      </label>
                      <select
                        id={"stage-" + row.id}
                        value={String(row.stage)}
                        onChange={(e) => void move(row, e.target.value)}
                      >
                        {LEAD_STAGES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </article>
                  ))}
                {!rows.some((r) => r.stage === stage) && (
                  <p className="business-board-empty">
                    No leads in this stage.
                  </p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <div className="business-table" role="table" aria-label={title}>
            <div className="business-table-head" role="row">
              <span role="columnheader">Name / reference</span>
              <span role="columnheader">Details</span>
              <span role="columnheader">Status / value</span>
              <span />
            </div>
            {rows.map((row) => (
              <div className="business-table-row" role="row" key={row.id}>
                <div role="cell">
                  <Link
                    href={
                      ["clients", "leads"].includes(resource)
                        ? "/business/" + resource + "/" + row.id
                        : "#"
                    }
                    onClick={(e) => {
                      if (!["clients", "leads"].includes(resource)) {
                        e.preventDefault();
                        if (resource !== "activity") setEditing(row);
                      }
                    }}
                  >
                    <strong>{row.name ?? String(row.entity_type)}</strong>
                  </Link>
                  <small>
                    {String(
                      row.details?.company ??
                        row.details?.contactName ??
                        row.details?.email ??
                        row.action ??
                        "",
                    )}
                  </small>
                </div>
                <div role="cell">
                  <span>
                    {String(
                      row.stage ??
                        row.category ??
                        row.kind ??
                        row.entity_type ??
                        "",
                    )}
                  </span>
                  <small>
                    {row.follow_up_at
                      ? "Follow up " +
                        new Intl.DateTimeFormat("en", {
                          dateStyle: "medium",
                          timeZone: "Asia/Karachi",
                        }).format(new Date(String(row.follow_up_at)))
                      : String(row.billing_model ?? row.details?.country ?? "")}
                  </small>
                </div>
                <div role="cell" className="business-numeric">
                  {row.amount !== undefined && row.amount !== null ? (
                    <strong>
                      {money(String(row.amount), row.currency as Currency)}
                    </strong>
                  ) : (
                    <span>
                      {String(
                        row.status ??
                          (row.active === undefined
                            ? ""
                            : row.active
                              ? "Active"
                              : "Inactive"),
                      )}
                    </span>
                  )}
                  <small>
                    {row.created_at
                      ? new Intl.DateTimeFormat("en", {
                          dateStyle: "medium",
                          timeZone: "Asia/Karachi",
                        }).format(new Date(row.created_at))
                      : ""}
                  </small>
                </div>
                <div role="cell">
                  {resource !== "activity" && (
                    <button
                      className="icon-button"
                      aria-label={"Edit " + row.name}
                      onClick={() => setEditing(row)}
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && !error && !rows.length && (
          <div className="business-empty">
            <h3>
              {query || status || follow
                ? "No matching records"
                : "A clear start"}
            </h3>
            <p>
              {resource === "profiles"
                ? "Add your real sender details before issuing a quotation or invoice."
                : resource === "services"
                  ? "Add the services you actually offer. Prices can remain unset until a quotation."
                  : "Your real business records will appear here."}
            </p>
          </div>
        )}
        {data && (
          <div className="business-pagination">
            <span>
              {pageIndex * 50 + Math.min(rows.length, 1)}–
              {pageIndex * 50 + rows.length} of{" "}
              {String(
                (data as unknown as { total: number }).total ?? rows.length,
              )}{" "}
              records
            </span>
            <button
              aria-label="Previous business page"
              disabled={!pageIndex || loading}
              onClick={() => setPageIndex((v) => v - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Next business page"
              disabled={!data.next || loading}
              onClick={() => setPageIndex((v) => v + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>
      {editing && data && (
        <EntityEditor
          resource={resource}
          row={editing === "new" ? undefined : editing}
          page={data}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
export function RelationshipDetail({
  resource,
  id,
}: {
  resource: "clients" | "leads";
  id: string;
}) {
  const { data, loading, error, retry } = useBusinessPage(resource, id),
    { mutate, busy, error: saveError } = useBusiness(),
    [edit, setEdit] = useState(false),
    [interaction, setInteraction] = useState(false),
    [contact, setContact] = useState(false),
    [tab, setTab] = useState("Overview"),
    [convert, setConvert] = useState(false),
    [client, setClient] = useState("");
  const row = data?.rows[0],
    detail = data?.detail ?? {};
  if (!row)
    return (
      <div className="business-page">
        <BusinessStatus loading={loading} error={error} retry={retry} />
        {!loading && !error && <p>That record is no longer available.</p>}
        <Link href={"/business/" + resource}>Back to {resource}</Link>
      </div>
    );
  const interactions = (detail.interactions as BusinessRecord[]) ?? [],
    contacts = (detail.contacts as BusinessRecord[]) ?? [],
    duplicates = (detail.duplicates as BusinessRecord[]) ?? [];
  return (
    <div className="business-page">
      <Link className="subtle-link" href={"/business/" + resource}>
        ← {resource === "leads" ? "CRM & leads" : "Clients"}
      </Link>
      <BusinessHeading
        title={row.name}
        description={String(
          row.details?.company ??
            row.stage ??
            row.status ??
            "Client relationship",
        )}
      >
        <button onClick={() => setEdit(true)}>Edit profile</button>
        <button className="primary" onClick={() => setInteraction(true)}>
          Log interaction
        </button>
      </BusinessHeading>
      <div className="business-detail-tabs tabs">
        {(resource === "clients"
          ? [
              "Overview",
              "Projects",
              "Quotations",
              "Invoices",
              "Payments",
              "Activity",
              "Documents",
              "Notes",
            ]
          : ["Overview", "Activity", "Notes"]
        ).map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      {resource === "clients" && tab === "Overview" && data && (
        <ClientSummary page={data} />
      )}
      {tab === "Overview" && (
        <div className="business-detail-grid">
          <section className="glass workspace-panel">
            <h2>Relationship details</h2>
            <dl className="business-facts">
              {Object.entries(row.details ?? {})
                .filter(
                  ([key, v]) =>
                    v &&
                    [
                      "contactName",
                      "email",
                      "phone",
                      "whatsapp",
                      "website",
                      "country",
                      "city",
                      "timezone",
                      "source",
                      "preferredChannel",
                      "budgetRange",
                      "lostReason",
                      "reactivateOn",
                    ].includes(key),
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{key.replace(/([A-Z])/g, " $1")}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
            {!Object.keys(row.details ?? {}).length && (
              <p className="empty-state">
                Add contact details when you have them.
              </p>
            )}
            {resource === "leads" && (
              <>
                <p>
                  {money(String(row.amount), row.currency as Currency)}{" "}
                  potential opportunity · {String(row.stage)}
                </p>
                <p>
                  {row.follow_up_at
                    ? "Next follow-up: " +
                      new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Karachi",
                      }).format(new Date(String(row.follow_up_at)))
                    : "No follow-up scheduled."}
                </p>
                {row.client_id ? (
                  <Link href={"/business/clients/" + String(row.client_id)}>
                    Open linked client
                  </Link>
                ) : (
                  <button onClick={() => setConvert(true)}>
                    Convert to client…
                  </button>
                )}
              </>
            )}
          </section>
          <section className="glass workspace-panel">
            <div className="card-heading">
              <h2>
                {resource === "clients"
                  ? "Client contacts"
                  : "Recent conversations"}
              </h2>
              {resource === "clients" && (
                <button onClick={() => setContact(true)}>Add contact</button>
              )}
            </div>
            {resource === "clients"
              ? contacts.map((c) => (
                  <div className="business-contact" key={c.id}>
                    <strong>{c.name}</strong>
                    <small>
                      {String(c.details?.role ?? "")} ·{" "}
                      {String(c.details?.email ?? "")}
                    </small>
                  </div>
                ))
              : interactions.slice(0, 4).map((a) => (
                  <div className="business-contact" key={a.id}>
                    <strong>{a.name}</strong>
                    <small>{String(a.type)}</small>
                  </div>
                ))}
            {!(resource === "clients" ? contacts : interactions).length && (
              <p className="empty-state">No records yet.</p>
            )}
          </section>
        </div>
      )}
      {tab === "Activity" && (
        <RelationshipActivity
          resource={resource}
          id={id}
          audit={(detail.audit as BusinessRecord[]) ?? []}
        />
      )}
      {tab === "Notes" && (
        <section className="glass workspace-panel">
          <h2>Private internal notes</h2>
          <p className="business-prose">
            {String(row.details?.notes ?? "No internal notes yet.")}
          </p>
          <button onClick={() => setEdit(true)}>Edit notes</button>
        </section>
      )}
      {!["Overview", "Activity", "Notes"].includes(tab) && (
        <ClientRelatedSection tab={tab} clientId={id} />
      )}
      {convert && (
        <section className="glass workspace-panel business-conversion">
          <h2>Confirm client conversion</h2>
          <p>
            The original lead and history stay intact. Select an existing client
            or create one from these details.
          </p>
          {!!duplicates.length && (
            <p>
              Potential matches: {duplicates.map((d) => d.name).join(", ")}.
              Select the intended client to avoid duplication.
            </p>
          )}
          <label>
            Client
            <select value={client} onChange={(e) => setClient(e.target.value)}>
              <option value="">Create a new client</option>
              {data!.options.clients.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              const result = await mutate(
                {
                  action: "convert_lead",
                  id,
                  clientId: client || null,
                  newClientId: crypto.randomUUID(),
                },
                data!.revision,
              );
              if (result) setConvert(false);
            }}
          >
            Confirm conversion
          </button>
          <button onClick={() => setConvert(false)}>Cancel</button>
          {saveError && <p role="alert">{saveError}</p>}
        </section>
      )}
      {edit && data && (
        <EntityEditor
          resource={resource}
          row={row}
          page={data}
          onClose={() => setEdit(false)}
        />
      )}{" "}
      {interaction && data && (
        <InteractionEditor
          page={data}
          leadId={resource === "leads" ? id : undefined}
          clientId={resource === "clients" ? id : undefined}
          onClose={() => setInteraction(false)}
        />
      )}{" "}
      {contact && data && (
        <EntityEditor
          resource="contacts"
          clientId={id}
          page={data}
          onClose={() => setContact(false)}
        />
      )}
    </div>
  );
}
function ClientRelatedSection({
  tab,
  clientId,
}: {
  tab: string;
  clientId: string;
}) {
  const resource = (
      {
        Projects: "projects",
        Quotations: "quotes",
        Invoices: "invoices",
        Payments: "payments",
        Documents: "documents",
      } as Record<string, string>
    )[tab],
    { data, loading, error, retry } = useBusinessPage(resource, undefined, "", {
      clientId,
    });
  return (
    <section className="glass workspace-panel">
      <div className="card-heading">
        <h2>{tab}</h2>
        <Link href={"/business/" + resource + "?client=" + clientId}>
          Open {tab.toLowerCase()}
        </Link>
      </div>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      {data?.rows.map((r) => (
        <Link
          className="business-related-row"
          key={r.id}
          href={
            resource === "documents"
              ? "/api/business/files?id=" + r.id
              : "/business/" + resource + "/" + r.id
          }
        >
          <strong>{r.name}</strong>
          <span>{String(r.status ?? "")}</span>
        </Link>
      ))}
      {!loading && !error && !data?.rows.length && (
        <p className="empty-state">
          No {tab.toLowerCase()} linked to this client.
        </p>
      )}
    </section>
  );
}
function ClientSummary({ page }: { page: BusinessPage }) {
  const detail = page.detail ?? {},
    currencies = (page.summary.currencies ?? []) as Record<string, string>[];
  return (
    <section className="glass workspace-panel">
      <div className="business-summary-grid">
        <div>
          <small>Active projects</small>
          <strong>{String(detail.activeProjects ?? 0)}</strong>
        </div>
        <div>
          <small>Completed projects</small>
          <strong>{String(detail.completedProjects ?? 0)}</strong>
        </div>
        <div>
          <small>Next follow-up</small>
          <strong style={{ fontSize: 15 }}>
            {detail.nextFollowUp
              ? new Intl.DateTimeFormat("en", {
                  timeZone: page.settings.timezone,
                  dateStyle: "medium",
                }).format(new Date(String(detail.nextFollowUp)))
              : "Not scheduled"}
          </strong>
        </div>
      </div>
      {currencies.map((s) => (
        <div className="business-summary-grid" key={s.currency}>
          {[
            ["contracted", "Contracted"],
            ["invoiced", "Invoiced net credits"],
            ["collected", "Collected net refunds"],
            ["outstanding", "Outstanding"],
          ].map(([k, label]) => (
            <div key={k}>
              <small>
                {label} · {s.currency}
              </small>
              <strong>{money(s[k], s.currency as Currency)}</strong>
            </div>
          ))}
        </div>
      ))}
      {!currencies.length && (
        <p>No commercial records linked to this client.</p>
      )}
    </section>
  );
}
function RelationshipActivity({
  resource,
  id,
  audit,
}: {
  resource: "clients" | "leads";
  id: string;
  audit: BusinessRecord[];
}) {
  const [page, setPage] = useState(0),
    { data, loading, error, retry } = useBusinessPage(
      "interactions",
      undefined,
      "",
      resource === "clients" ? { clientId: id } : { leadId: id },
      page,
    );
  return (
    <section className="glass workspace-panel">
      <h2>Communication history</h2>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      {data?.rows.map((a) => (
        <article className="business-timeline-item" key={a.id}>
          <strong>{String(a.type)}</strong>
          <p className="business-prose">{a.name}</p>
          <small>
            {new Intl.DateTimeFormat("en", {
              timeZone: data.settings.timezone,
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(String(a.occurred_at)))}
          </small>
        </article>
      ))}
      {!loading && !error && !data?.rows.length && (
        <p>No interactions recorded.</p>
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
      {!!audit.length && (
        <details>
          <summary>Recent project & commercial activity</summary>
          {audit.map((a) => (
            <div className="business-timeline-item" key={a.id}>
              <strong>
                {String(a.entity_type)} · {String(a.action)}
              </strong>
              <small>
                {new Intl.DateTimeFormat("en", {
                  dateStyle: "medium",
                  timeZone: "Asia/Karachi",
                }).format(new Date(a.created_at))}
              </small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
