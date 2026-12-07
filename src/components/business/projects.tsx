"use client";
import { useState } from "react";
import Link from "next/link";
import { useBusiness, useBusinessPage } from "./provider";
import { BusinessHeading, BusinessStatus } from "./crm";
import { BusinessDialog, CurrencyField } from "./forms";
import {
  businessCommandSchema,
  type BusinessPage,
  type BusinessRecord,
} from "@/lib/business/domain";
import { money, dec, type Currency } from "@/lib/business/money";
export function ClientProjects({ id }: { id?: string }) {
  const { data, loading, error, retry } = useBusinessPage(
      "projects",
      id,
      "",
      id ? {} : { kind: "client" },
    ),
    [link, setLink] = useState(false),
    [change, setChange] = useState(false),
    [decision, setDecision] = useState<{
      row: BusinessRecord;
      status: "Proposed" | "Accepted" | "Rejected";
    } | null>(null),
    row = id ? data?.rows[0] : undefined,
    changes = (data?.detail?.changes ?? []) as BusinessRecord[];
  return (
    <div className="business-page">
      <BusinessHeading
        title={row?.name ?? "Client delivery"}
        description="The same projects, tasks and milestones, connected to commercial agreements."
      >
        {id ? (
          <Link className="primary" href={"/projects/" + id}>
            Open project & tasks
          </Link>
        ) : (
          <button className="primary" onClick={() => setLink(true)}>
            Link an existing project
          </button>
        )}
        <Link href="/business/quotes">Accepted quotes</Link>
      </BusinessHeading>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      {row ? (
        <>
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
                <small>Agreed base value</small>
                <strong>
                  {money(
                    String(row.base_contract_value ?? 0),
                    (row.contract_currency ?? "USD") as Currency,
                  )}
                </strong>
              </div>
              <div>
                <small>Accepted changes</small>
                <strong>
                  {money(
                    changes
                      .filter((c) => c.status === "Accepted")
                      .reduce((sum, c) => sum.plus(String(c.amount)), dec(0))
                      .toString(),
                    (row.contract_currency ?? "USD") as Currency,
                  )}
                </strong>
              </div>
              <div>
                <small>Delivery status</small>
                <strong>{String(row.status)}</strong>
              </div>
            </div>
            <div className="routine-actions">
              {!!row.quote_id && (
                <Link href={"/business/quotes/" + String(row.quote_id)}>
                  Original accepted quote
                </Link>
              )}
              <Link href={"/business/invoices?client=" + String(row.client_id)}>
                Client invoices
              </Link>
              <Link href={"/business/documents?project=" + row.id}>
                Project documents
              </Link>
              <button onClick={() => setChange(true)}>
                Draft scope change
              </button>
            </div>
          </section>
          <section className="glass workspace-panel">
            <h2>Milestones & deliverables</h2>
            {((data!.detail?.milestones ?? []) as BusinessRecord[]).map((m) => (
              <div className="business-related-row" key={m.id}>
                <strong>{String(m.title)}</strong>
                <span>{m.completed_at ? "Complete" : "Open"}</span>
              </div>
            ))}
            {!((data!.detail?.milestones ?? []) as unknown[]).length && (
              <p>No milestones set. Add them in the existing project editor.</p>
            )}
            <h3>Linked tasks</h3>
            {((data!.detail?.tasks ?? []) as BusinessRecord[]).map((t) => (
              <Link
                className="business-related-row"
                key={t.id}
                href={"/projects/" + id}
              >
                <span>{String(t.title)}</span>
                <span>{String(t.status)}</span>
              </Link>
            ))}
          </section>
          <section className="glass workspace-panel">
            <div className="card-heading">
              <h2>Scope change requests</h2>
              <button onClick={() => setChange(true)}>New change</button>
            </div>
            {changes.map((c) => (
              <article className="business-scope-change" key={c.id}>
                <div className="card-heading">
                  <h3>{c.name}</h3>
                  <span className="status-pill">{String(c.status)}</span>
                </div>
                <p className="business-prose">
                  {String(c.details?.scope ?? "")}
                </p>
                <p>
                  {money(String(c.amount), c.currency as Currency)} ·{" "}
                  {String(c.estimated_minutes)} min ·{" "}
                  {String(c.deadline ?? "No deadline change")}
                </p>
                {!!c.approval_reason && (
                  <p>Recorded evidence: {String(c.approval_reason)}</p>
                )}
                <div className="routine-actions">
                  {c.status === "Draft" && (
                    <button
                      onClick={() =>
                        setDecision({ row: c, status: "Proposed" })
                      }
                    >
                      Mark proposed…
                    </button>
                  )}
                  {c.status === "Proposed" && (
                    <>
                      <button
                        onClick={() =>
                          setDecision({ row: c, status: "Accepted" })
                        }
                      >
                        Approve change…
                      </button>
                      <button
                        onClick={() =>
                          setDecision({ row: c, status: "Rejected" })
                        }
                      >
                        Reject…
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
            {!changes.length && (
              <p className="empty-state">
                No changes. The original agreement remains intact.
              </p>
            )}
          </section>
        </>
      ) : (
        <section className="glass workspace-panel">
          {data?.rows.map((p) => (
            <Link
              className="business-related-row"
              href={"/business/projects/" + p.id}
              key={p.id}
            >
              <span>
                <strong>{p.name}</strong>
                <small>
                  {data.options.clients.find((c) => c.id === p.client_id)
                    ?.name ?? "Client"}{" "}
                  · {String(p.status)}
                </small>
              </span>
              <strong>
                {money(
                  String(p.base_contract_value ?? 0),
                  (p.contract_currency ?? "USD") as Currency,
                )}
              </strong>
            </Link>
          ))}
          {!loading && !error && !data?.rows.length && (
            <p className="empty-state">
              No client projects yet. Convert an accepted quote or explicitly
              link an existing project.
            </p>
          )}
        </section>
      )}
      {link && data && (
        <LinkProject page={data} onClose={() => setLink(false)} />
      )}
      {change && row && data && (
        <ChangeEditor
          project={row}
          page={data}
          onClose={() => setChange(false)}
        />
      )}
      {decision && data && (
        <ChangeDecision
          row={decision.row}
          status={decision.status}
          page={data}
          onClose={() => setDecision(null)}
        />
      )}
    </div>
  );
}
function LinkProject({
  page,
  onClose,
}: {
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [id, setId] = useState(""),
    [clientId, setClient] = useState(""),
    [currency, setCurrency] = useState(page.settings.currency),
    [amount, setAmount] = useState("0"),
    [confirmed, setConfirmed] = useState(false);
  return (
    <BusinessDialog
      title="Link existing project to client"
      dirty={!!id}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const p = businessCommandSchema.safeParse({
            action: "link_project",
            id,
            kind: "client",
            clientId,
            currency,
            amount,
          });
          if (p.success && (await mutate(p.data, page.revision))) onClose();
        }}
      >
        <label>
          Existing project
          <select value={id} required onChange={(e) => setId(e.target.value)}>
            <option value="">Choose project</option>
            {page.options.projects
              .filter((p) => !p.quote_id)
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
            value={clientId}
            required
            onChange={(e) => setClient(e.target.value)}
          >
            <option value="">Choose client</option>
            {page.options.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <CurrencyField value={currency} onChange={setCurrency} />
        <label>
          Explicit agreed base value
          <input
            required
            pattern="\d+(\.\d{1,6})?"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          Link this project without replacing its tasks or milestones.
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          Confirm link
        </button>
      </form>
    </BusinessDialog>
  );
}
function ChangeEditor({
  project,
  page,
  onClose,
}: {
  project: BusinessRecord;
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [id] = useState(crypto.randomUUID()),
    [name, setName] = useState(""),
    [scope, setScope] = useState(""),
    [amount, setAmount] = useState("0"),
    [minutes, setMinutes] = useState(0),
    [deadline, setDeadline] = useState(""),
    [validation, setValidation] = useState("");
  return (
    <BusinessDialog
      title="Draft scope change"
      dirty={!!name || !!scope}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const p = businessCommandSchema.safeParse({
            action: "save_change",
            record: {
              id,
              projectId: project.id,
              name,
              currency: project.contract_currency,
              amount,
              minutes,
              deadline,
              details: { scope },
            },
          });
          if (!p.success) {
            setValidation(p.error.issues[0].message);
            return;
          }
          if (await mutate(p.data, page.revision)) onClose();
        }}
      >
        <label>
          Change title
          <input
            required
            maxLength={180}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Additional scope / deliverables
          <textarea
            required
            maxLength={10000}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          />
        </label>
        <label>
          Additional amount · {String(project.contract_currency)}
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Additional estimated minutes
          <input
            type="number"
            min={0}
            max={100000}
            required
            value={minutes}
            onChange={(e) => setMinutes(Number(e.target.value))}
          />
        </label>
        <label>
          Proposed delivery date
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </label>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy}>
          Save change draft
        </button>
      </form>
    </BusinessDialog>
  );
}
function ChangeDecision({
  row,
  status,
  page,
  onClose,
}: {
  row: BusinessRecord;
  status: "Proposed" | "Accepted" | "Rejected";
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [reason, setReason] = useState(""),
    [tasks, setTasks] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  return (
    <BusinessDialog
      title={"Record change " + status.toLowerCase()}
      dirty={!!reason || !!tasks}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await mutate(
              {
                action: "change_transition",
                id: row.id,
                status,
                reason,
                tasks: tasks
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 20),
                confirmed: true,
              },
              page.revision,
            )
          )
            onClose();
        }}
      >
        <p>
          {row.name} · {money(String(row.amount), row.currency as Currency)}.
          Approval adds this amendment to the contract value and can extend the
          delivery date.
        </p>
        <label>
          Decision reason / acceptance evidence
          <textarea
            required
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        {status === "Accepted" && (
          <label>
            Approved delivery tasks · one per line
            <textarea
              value={tasks}
              onChange={(e) => setTasks(e.target.value)}
            />
          </label>
        )}
        <label className="inline-choice">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          Confirm this change decision.
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          Record {status.toLowerCase()}
        </button>
      </form>
    </BusinessDialog>
  );
}
