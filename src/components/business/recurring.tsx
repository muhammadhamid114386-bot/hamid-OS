"use client";
import { useState } from "react";
import Link from "next/link";
import { useBusiness, useBusinessPage } from "./provider";
import { BusinessDialog, CurrencyField } from "./forms";
import { BusinessHeading, BusinessStatus } from "./crm";
import { businessDate } from "./commercial";
import {
  businessCommandSchema,
  type BusinessPage,
  type BusinessRecord,
} from "@/lib/business/domain";
import { money, type Currency } from "@/lib/business/money";
export function RecurringBusiness() {
  const { data, loading, error, retry } = useBusinessPage("retainers"),
    [editing, setEditing] = useState<BusinessRecord | "new" | null>(null),
    { mutate, busy, error: saveError } = useBusiness();
  return (
    <div className="business-page">
      <BusinessHeading
        title="Retainers & recurring drafts"
        description="Scheduled invoice and expense drafts for review. Nothing is issued or marked paid automatically."
      >
        <button className="primary" onClick={() => setEditing("new")}>
          New recurring schedule
        </button>
        <Link href="/business/automations">Business workflows</Link>
      </BusinessHeading>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      <section className="glass workspace-panel">
        <p>
          Worker {data?.summary.workerEnabled ? "active" : "paused"}. Monthly
          dates clamp to the last day of shorter months, then return to the
          original anchor day. Missed periods over 31 days pause for review.
        </p>
        {data?.rows.map((r) => (
          <article className="business-related-row" key={r.id}>
            <span>
              <strong>{r.name}</strong>
              <small>
                {String(r.kind)} · {String(r.cadence)} ·{" "}
                {r.enabled ? "Enabled" : "Paused"} · Next {String(r.next_due)}
              </small>
              {!!r.last_error && (
                <small role="alert">
                  Review needed: {String(r.last_error)}
                </small>
              )}
            </span>
            <span>
              <strong>{money(String(r.amount), r.currency as Currency)}</strong>
              <button onClick={() => setEditing(r)}>Edit schedule</button>
              {!!r.last_error && (
                <button
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      { action: "retry_recurring", id: r.id, confirmed: true },
                      data!.revision,
                    )
                  }
                >
                  Retry reviewed failure
                </button>
              )}
            </span>
          </article>
        ))}
        {!loading && !error && !data?.rows.length && (
          <p className="empty-state">No recurring commercial schedules.</p>
        )}
        {saveError && <p role="alert">{saveError}</p>}
      </section>
      <section className="glass workspace-panel">
        <h2>Recent scheduled runs</h2>
        {((data?.detail?.runs ?? []) as BusinessRecord[]).map((r) => (
          <div className="business-related-row" key={r.id}>
            <span>
              {String(r.occurrence)} · {String(r.status)}
              <small>
                {String(r.attempts)} attempts{" "}
                {r.error ? "· " + String(r.error) : ""}
              </small>
            </span>
            {!!r.result_id && (
              <Link href="/business/invoices">Review generated draft</Link>
            )}
          </div>
        ))}
        {!((data?.detail?.runs ?? []) as unknown[]).length && (
          <p>No scheduled drafts have run.</p>
        )}
      </section>
      {editing && data && (
        <RecurringEditor
          row={editing === "new" ? undefined : editing}
          page={data}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
function RecurringEditor({
  page,
  row,
  onClose,
}: {
  page: BusinessPage;
  row?: BusinessRecord;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [id] = useState(row?.id ?? crypto.randomUUID()),
    [name, setName] = useState(row?.name ?? ""),
    [kind, setKind] = useState(String(row?.kind ?? "Retainer")),
    [currency, setCurrency] = useState(
      String(row?.currency ?? page.settings.currency),
    ),
    [amount, setAmount] = useState(String(row?.amount ?? "")),
    [profile, setProfile] = useState(String(row?.profile_id ?? "")),
    [client, setClient] = useState(String(row?.client_id ?? "")),
    [project, setProject] = useState(String(row?.project_id ?? "")),
    [category, setCategory] = useState(String(row?.category ?? "Recurring")),
    [starts, setStarts] = useState(String(row?.starts_on ?? businessDate())),
    [next, setNext] = useState(String(row?.next_due ?? businessDate())),
    [end, setEnd] = useState(String(row?.ends_on ?? "")),
    [cadence, setCadence] = useState(String(row?.cadence ?? "Monthly")),
    [enabled, setEnabled] = useState(Boolean(row?.enabled)),
    [confirmed, setConfirmed] = useState(false),
    [terms, setTerms] = useState(String(row?.details?.terms ?? "")),
    [validation, setValidation] = useState("");
  return (
    <BusinessDialog
      title="Recurring draft schedule"
      dirty={!!name}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const p = businessCommandSchema.safeParse({
            action: "save_recurring",
            record: {
              id,
              name,
              kind,
              currency,
              amount,
              profileId: profile || null,
              clientId: client || null,
              projectId: project || null,
              category,
              startsOn: starts,
              nextDue: next,
              endsOn: end,
              cadence,
              enabled,
              details: { terms },
            },
            confirmed,
          });
          if (!p.success) {
            setValidation(p.error.issues[0].message);
            return;
          }
          if (await mutate(p.data, page.revision)) onClose();
        }}
      >
        <label>
          Schedule name
          <input
            required
            maxLength={180}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="form-grid">
          <label>
            Draft type
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option>Retainer</option>
              <option>Expense</option>
            </select>
          </label>
          <label>
            Cadence
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
            >
              <option>Monthly</option>
              <option>Annual</option>
            </select>
          </label>
          <CurrencyField value={currency} onChange={setCurrency} />
          <label>
            Amount
            <input
              required
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            Client
            <select
              required={kind === "Retainer"}
              value={client}
              onChange={(e) => {
                setClient(e.target.value);
                setProject("");
              }}
            >
              <option value="">Unassigned</option>
              {page.options.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sender
            <select
              required={kind === "Retainer"}
              value={profile}
              onChange={(e) => setProfile(e.target.value)}
            >
              <option value="">Choose sender</option>
              {page.options.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Project · optional
            <select
              value={project}
              onChange={(e) => setProject(e.target.value)}
            >
              <option value="">Unassigned</option>
              {page.options.projects
                .filter((p) => !client || p.client_id === client)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Expense category
            <input
              required
              maxLength={100}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </label>
          <label>
            Anchor / start date
            <input
              required
              type="date"
              value={starts}
              onChange={(e) => setStarts(e.target.value)}
            />
          </label>
          <label>
            Next due
            <input
              required
              type="date"
              min={businessDate()}
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </label>
          <label>
            End date · optional
            <input
              type="date"
              min={starts}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        <label>
          Draft terms
          <textarea
            value={terms}
            maxLength={10000}
            onChange={(e) => setTerms(e.target.value)}
          />
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />{" "}
          Enable automatic draft creation
        </label>
        {enabled && (
          <label className="inline-choice">
            <input
              type="checkbox"
              checked={confirmed}
              required
              onChange={(e) => setConfirmed(e.target.checked)}
            />{" "}
            I approve scheduled draft creation. I will review each draft before
            issue or payment.
          </label>
        )}
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy}>
          Save schedule
        </button>
      </form>
    </BusinessDialog>
  );
}
