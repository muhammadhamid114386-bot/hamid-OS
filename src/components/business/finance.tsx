"use client";
import { useState } from "react";
import { BusinessInsights } from "./insights";
import { BusinessPreferences } from "./preferences";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, ArrowUpRight, FileDown } from "lucide-react";
import { useBusiness, useBusinessPage } from "./provider";
import { BusinessHeading, BusinessStatus } from "./crm";
import { BusinessDialog, CurrencyField, EntityEditor } from "./forms";
import { ConfirmAction, businessDate } from "./commercial";
import {
  businessCommandSchema,
  type BusinessPage,
  type BusinessRecord,
} from "@/lib/business/domain";
import { money, dec, type Currency } from "@/lib/business/money";
export function PaymentList() {
  const params = useSearchParams(),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [status, setStatus] = useState(""),
    [create, setCreate] = useState(false),
    { data, loading, error, retry } = useBusinessPage(
      "payments",
      undefined,
      query,
      {
        ...(params.get("client") ? { clientId: params.get("client")! } : {}),
        ...(status ? { status } : {}),
      },
      page,
    );
  return (
    <div className="business-page">
      <BusinessHeading
        title="Payments & collections"
        description="Verify received funds, allocate to invoices and keep advances visible."
      >
        <button className="primary" onClick={() => setCreate(true)}>
          <Plus size={16} /> Record payment
        </button>
      </BusinessHeading>
      <section className="glass workspace-panel">
        <div className="business-toolbar">
          <input
            aria-label="Search payments"
            placeholder="Search method or reference…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <select
            aria-label="Payment status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {["Pending verification", "Confirmed", "Reversed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <BusinessStatus loading={loading} error={error} retry={retry} />
        <div className="business-table">
          {data?.rows.map((r) => (
            <Link
              className="business-table-row"
              href={"/business/payments/" + r.id}
              key={r.id}
            >
              <div>
                <strong>{r.name}</strong>
                <small>
                  {data.options.clients.find((c) => c.id === r.client_id)?.name}{" "}
                  · {String(r.reference || "No reference")}
                </small>
              </div>
              <div>
                <span className="status-pill">{String(r.status)}</span>
                <small>
                  Unapplied {money(String(r.unapplied), r.currency as Currency)}
                </small>
              </div>
              <div>
                <strong>
                  {money(String(r.amount), r.currency as Currency)}
                </strong>
                <small>
                  Refunded {money(String(r.refunded), r.currency as Currency)}
                </small>
              </div>
              <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
        {!loading && !error && !data?.rows.length && (
          <p className="empty-state">
            No payment records. Only record funds that have actually arrived.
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
        <PaymentEditor
          page={data}
          clientId={params.get("client") ?? undefined}
          onClose={() => setCreate(false)}
        />
      )}
    </div>
  );
}
function PaymentEditor({
  page,
  row,
  clientId,
  onClose,
}: {
  page: BusinessPage;
  row?: BusinessRecord;
  clientId?: string;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [id] = useState(row?.id ?? crypto.randomUUID()),
    [client, setClient] = useState(String(row?.client_id ?? clientId ?? "")),
    [profile, setProfile] = useState(
      String(row?.profile_id ?? page.options.profiles[0]?.id ?? ""),
    ),
    [currency, setCurrency] = useState(
      String(row?.currency ?? page.settings.currency),
    ),
    [amount, setAmount] = useState(String(row?.amount ?? "")),
    [fee, setFee] = useState(String(row?.fee ?? "0")),
    [method, setMethod] = useState(String(row?.method ?? "Bank transfer")),
    [reference, setReference] = useState(String(row?.reference ?? "")),
    [received, setReceived] = useState(
      row?.received_at
        ? new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Karachi",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })
            .format(new Date(String(row.received_at)))
            .replace(" ", "T")
        : new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Karachi",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })
            .format(new Date())
            .replace(" ", "T"),
    ),
    [notes, setNotes] = useState(String(row?.details?.notes ?? "")),
    [validation, setValidation] = useState("");
  return (
    <BusinessDialog
      title="Record received payment"
      dirty={!!amount}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = businessCommandSchema.safeParse({
            action: "save_payment",
            record: {
              id,
              clientId: client,
              profileId: profile,
              currency,
              amount,
              fee,
              method,
              reference,
              receivedAt: received + ":00+05:00",
              notes,
            },
          });
          if (!parsed.success) {
            setValidation(parsed.error.issues[0].message);
            return;
          }
          if (await mutate(parsed.data, page.revision)) onClose();
        }}
      >
        <p>
          Saved as pending verification. Confirm after checking the bank or
          payment provider.
        </p>
        <div className="form-grid">
          <label>
            Client
            <select
              aria-label="Client"
              required
              value={client}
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
          <label>
            Receiving business
            <select
              required
              value={profile}
              onChange={(e) => setProfile(e.target.value)}
            >
              <option value="">Choose business</option>
              {page.options.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <CurrencyField value={currency} onChange={setCurrency} />
          <label>
            Gross received amount
            <input
              required
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            Provider / bank fee
            <input
              required
              inputMode="decimal"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
            />
          </label>
          <label>
            Method
            <input
              value={method}
              required
              maxLength={100}
              onChange={(e) => setMethod(e.target.value)}
            />
          </label>
          <label>
            Provider reference · unique when supplied
            <input
              value={reference}
              maxLength={180}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>
          <label>
            Received at · Islamabad
            <input
              required
              type="datetime-local"
              value={received}
              onChange={(e) => setReceived(e.target.value)}
            />
          </label>
        </div>
        <label>
          Internal verification notes
          <textarea
            maxLength={10000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy}>
          Save pending payment
        </button>
      </form>
    </BusinessDialog>
  );
}
export function PaymentDetail({ id }: { id: string }) {
  const { data, loading, error, retry } = useBusinessPage("payments", id),
    [modal, setModal] = useState(""),
    r = data?.rows[0];
  if (!r)
    return (
      <div className="business-page">
        <BusinessStatus loading={loading} error={error} retry={retry} />
        {!loading && !error && <p>Payment not found.</p>}
      </div>
    );
  const currency = r.currency as Currency,
    allocations = (data!.detail?.allocations ?? []) as BusinessRecord[],
    refunds = (data!.detail?.refunds ?? []) as BusinessRecord[];
  return (
    <div className="business-page">
      <BusinessHeading
        title={r.name}
        description={
          String(r.status) +
          " · " +
          String(r.reference || "No external reference")
        }
      >
        <Link href="/business/payments">All payments</Link>
        {r.status !== "Pending verification" && (
          <a
            className="primary"
            href={"/api/business/pdf/" + id + "?receipt=1"}
            target="_blank"
            rel="noreferrer"
          >
            <FileDown size={16} /> Receipt PDF
          </a>
        )}
      </BusinessHeading>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      <section className="glass workspace-panel">
        <div className="business-summary-grid">
          {[
            ["Gross received", r.amount],
            ["Provider fee", r.fee],
            ["Allocated", r.allocated],
            ["Refunded / reversed", r.refunded],
            ["Unapplied advance", r.unapplied],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <small>{String(label)}</small>
              <strong>{money(String(value), currency)}</strong>
            </div>
          ))}
        </div>
        <p>
          Client:{" "}
          <Link href={"/business/clients/" + String(r.client_id)}>
            {data!.options.clients.find((c) => c.id === r.client_id)?.name}
          </Link>{" "}
          · Received{" "}
          {new Intl.DateTimeFormat("en", {
            timeZone: data!.settings.timezone,
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(String(r.received_at)))}
        </p>
        <div className="routine-actions">
          {r.status === "Pending verification" ? (
            <>
              <button onClick={() => setModal("edit")}>
                Edit pending record
              </button>
              <button className="primary" onClick={() => setModal("confirm")}>
                Verify received funds…
              </button>
            </>
          ) : (
            r.status === "Confirmed" && (
              <>
                <button
                  className="primary"
                  onClick={() => setModal("allocate")}
                >
                  Allocate to invoices…
                </button>
                <button onClick={() => setModal("refund")}>
                  Record refund…
                </button>
                <button onClick={() => setModal("reverse")}>
                  Reverse record…
                </button>
              </>
            )
          )}
        </div>
        <p className="business-prose">{String(r.details?.notes ?? "")}</p>
      </section>
      <section className="glass workspace-panel">
        <h2>Invoice allocations</h2>
        {allocations.map((a) => (
          <Link
            className="business-related-row"
            key={a.id}
            href={"/business/invoices/" + String(a.invoice_id)}
          >
            <span>
              {((data!.detail?.invoices ?? []) as BusinessRecord[]).find(
                (i) => i.id === a.invoice_id,
              )?.name ?? "Invoice"}
            </span>
            <strong>{money(String(a.amount), currency)}</strong>
          </Link>
        ))}
        {!allocations.length && (
          <p className="empty-state">
            No invoice allocations. Confirmed funds remain an unapplied advance.
          </p>
        )}
      </section>
      <section className="glass workspace-panel">
        <h2>Refund / reversal history</h2>
        {refunds.map((a) => (
          <div className="business-related-row" key={a.id}>
            <span>
              {String(a.date)} · {String(a.reason)}
              <small>
                {a.is_reversal ? "Record reversal" : "Recorded refund"} ·{" "}
                {String(a.reference)}
              </small>
            </span>
            <strong>{money(String(a.amount), currency)}</strong>
          </div>
        ))}
        {!refunds.length && (
          <p className="empty-state">No refunds or reversals recorded.</p>
        )}
      </section>
      {modal === "edit" && (
        <PaymentEditor page={data!} row={r} onClose={() => setModal("")} />
      )}
      {modal === "confirm" && (
        <ConfirmAction
          title="Confirm received funds"
          description={
            "Confirm " +
            money(String(r.amount), currency) +
            " only after verifying actual receipt. This preserves the received facts and enables allocations. It does not move money."
          }
          page={data!}
          onClose={() => setModal("")}
          reasonRequired={false}
          command={() => ({ action: "confirm_payment", id, confirmed: true })}
        />
      )}
      {modal === "allocate" && (
        <AllocationDialog row={r} page={data!} onClose={() => setModal("")} />
      )}
      {["refund", "reverse"].includes(modal) && (
        <RefundDialog
          reverse={modal === "reverse"}
          row={r}
          page={data!}
          onClose={() => setModal("")}
        />
      )}
    </div>
  );
}
function AllocationDialog({
  row,
  page,
  onClose,
}: {
  row: BusinessRecord;
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    existing = (page.detail?.allocations ?? []) as BusinessRecord[],
    invoices = (page.detail?.invoices ?? []) as BusinessRecord[],
    [values, setValues] = useState<Record<string, string>>(() =>
      Object.fromEntries(
        existing.map((a) => [String(a.invoice_id), String(a.amount)]),
      ),
    ),
    [confirmed, setConfirmed] = useState(false),
    [validation, setValidation] = useState("");
  return (
    <BusinessDialog title="Allocate verified payment" dirty onClose={onClose}>
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = businessCommandSchema.safeParse({
            action: "allocate_payment",
            id: row.id,
            allocations: Object.entries(values)
              .filter(([, v]) => v && dec(v).gt(0))
              .map(([invoiceId, amount]) => ({ invoiceId, amount })),
            confirmed: true,
          });
          if (!parsed.success) {
            setValidation(parsed.error.issues[0].message);
            return;
          }
          if (confirmed && (await mutate(parsed.data, page.revision)))
            onClose();
        }}
      >
        <p>
          Enter the complete desired allocation set. Empty or zero releases that
          invoice allocation. Available verified gross funds:{" "}
          {money(
            dec(String(row.amount)).minus(String(row.refunded)).toString(),
            row.currency as Currency,
          )}
          .
        </p>
        {invoices.map((i) => (
          <label key={i.id}>
            {i.name} · outstanding{" "}
            {money(String(i.balance), row.currency as Currency)}
            <input
              aria-label={"Allocation to " + i.name}
              inputMode="decimal"
              pattern="\d+(\.\d{1,6})?"
              value={values[i.id] ?? ""}
              onChange={(e) =>
                setValues((v) => ({ ...v, [i.id]: e.target.value }))
              }
            />
          </label>
        ))}
        {!invoices.length && (
          <p>No issued invoices match this client, sender and currency.</p>
        )}
        <label className="inline-choice">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          Replace allocations with this reviewed set.
        </label>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          Save allocations
        </button>
      </form>
    </BusinessDialog>
  );
}
function RefundDialog({
  row,
  page,
  reverse,
  onClose,
}: {
  row: BusinessRecord;
  page: BusinessPage;
  reverse: boolean;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [newId] = useState(crypto.randomUUID()),
    [amount, setAmount] = useState(
      reverse
        ? dec(String(row.amount)).minus(String(row.refunded)).toString()
        : "",
    ),
    [date, setDate] = useState(businessDate()),
    [reason, setReason] = useState(""),
    [reference, setReference] = useState(""),
    [releases, setReleases] = useState<Record<string, string>>({}),
    [confirmed, setConfirmed] = useState(false),
    [validation, setValidation] = useState(""),
    allocations = (page.detail?.allocations ?? []) as BusinessRecord[];
  return (
    <BusinessDialog
      title={reverse ? "Reverse payment record" : "Record completed refund"}
      dirty={!!reason || !!amount}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = businessCommandSchema.safeParse({
            action: "refund_payment",
            id: row.id,
            newId,
            amount,
            date,
            reason,
            reference,
            reverse,
            releases: Object.entries(releases)
              .filter(([, v]) => v && dec(v).gt(0))
              .map(([invoiceId, amount]) => ({ invoiceId, amount })),
            confirmed: true,
          });
          if (!parsed.success) {
            setValidation(parsed.error.issues[0].message);
            return;
          }
          if (confirmed && (await mutate(parsed.data, page.revision)))
            onClose();
        }}
      >
        <p>
          {reverse
            ? "This reverses all remaining recorded funds and releases allocations. Original receipt evidence is preserved."
            : "Record a refund already made through your bank/provider. Release allocations if the unapplied advance is insufficient."}{" "}
          No money is transferred by HAMID OS.
        </p>
        <label>
          Amount
          <input
            required
            readOnly={reverse}
            inputMode="decimal"
            pattern="\d+(\.\d{1,6})?"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Date
          <input
            type="date"
            max={businessDate()}
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Reason
          <textarea
            required
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label>
          Bank/provider reference
          <input
            maxLength={180}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </label>
        {!reverse &&
          allocations.map((a) => (
            <label key={a.id}>
              Release allocation · currently{" "}
              {money(String(a.amount), row.currency as Currency)}
              <input
                inputMode="decimal"
                pattern="\d+(\.\d{1,6})?"
                value={releases[String(a.invoice_id)] ?? ""}
                onChange={(e) =>
                  setReleases((v) => ({
                    ...v,
                    [String(a.invoice_id)]: e.target.value,
                  }))
                }
              />
            </label>
          ))}
        <label className="inline-choice">
          <input
            required
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          I confirm this reviewed correction.
        </label>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy || !confirmed}>
          Save {reverse ? "reversal" : "refund"} record
        </button>
      </form>
    </BusinessDialog>
  );
}
export function ExpensePage() {
  const [page, setPage] = useState(0),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [editing, setEditing] = useState<BusinessRecord | "new" | null>(null),
    [transition, setTransition] = useState<BusinessRecord | null>(null),
    { data, loading, error, retry } = useBusinessPage(
      "expenses",
      undefined,
      query,
      status ? { status } : {},
      page,
    );
  return (
    <div className="business-page">
      <BusinessHeading
        title="Business expenses"
        description="Recorded cost and cash paid are separate. Paid records preserve their original facts."
      >
        <button className="primary" onClick={() => setEditing("new")}>
          <Plus size={16} /> Record expense
        </button>
      </BusinessHeading>
      <section className="glass workspace-panel">
        <div className="business-toolbar">
          <input
            aria-label="Search expenses"
            placeholder="Search expense, vendor or category…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <select
            aria-label="Expense status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {["Unpaid", "Paid", "Reversed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <Link href="/business/retainers">Recurring drafts</Link>
        </div>
        <BusinessStatus loading={loading} error={error} retry={retry} />
        {data?.rows.map((r) => (
          <article className="business-table-row" key={r.id}>
            <div>
              <strong>{r.name}</strong>
              <small>
                {String(r.category)} · {String(r.date)} ·{" "}
                {String(r.details?.vendor ?? "")}
              </small>
            </div>
            <div>
              <span className="status-pill">{String(r.status)}</span>
              <small>
                {r.paid_date
                  ? "Paid " + r.paid_date
                  : "No cash payment recorded"}
              </small>
            </div>
            <strong>{money(String(r.amount), r.currency as Currency)}</strong>
            <div className="routine-actions">
              {r.status === "Unpaid" && (
                <button onClick={() => setEditing(r)}>Edit</button>
              )}
              {r.status !== "Reversed" && (
                <button onClick={() => setTransition(r)}>
                  {r.status === "Paid" ? "Reverse…" : "Mark paid…"}
                </button>
              )}
              <Link href={"/business/documents?expense=" + r.id}>Receipt</Link>
            </div>
          </article>
        ))}
        {!loading && !error && !data?.rows.length && (
          <p className="empty-state">No expenses recorded.</p>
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
      {editing && data && (
        <EntityEditor
          resource="expenses"
          row={editing === "new" ? undefined : editing}
          page={data}
          onClose={() => setEditing(null)}
        />
      )}{" "}
      {transition && data && (
        <ExpenseTransition
          row={transition}
          page={data}
          onClose={() => setTransition(null)}
        />
      )}
    </div>
  );
}
function ExpenseTransition({
  row,
  page,
  onClose,
}: {
  row: BusinessRecord;
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [date, setDate] = useState(businessDate()),
    [reason, setReason] = useState(""),
    [approved, setApproved] = useState(false);
  return (
    <BusinessDialog
      title={
        row.status === "Paid" ? "Reverse paid expense" : "Confirm cash paid"
      }
      dirty={!!reason}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await mutate(
              {
                action: "expense_transition",
                id: row.id,
                status: row.status === "Paid" ? "Reversed" : "Paid",
                date,
                reason,
              },
              page.revision,
            )
          )
            onClose();
        }}
      >
        <p>
          {row.name} · {money(String(row.amount), row.currency as Currency)}.
          This records your reviewed payment or correction.
        </p>
        <label>
          Payment date
          <input
            type="date"
            required
            max={businessDate()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Reason / evidence
          <textarea
            required
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label className="inline-choice">
          <input
            type="checkbox"
            required
            checked={approved}
            onChange={(e) => setApproved(e.target.checked)}
          />{" "}
          Confirm this change.
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || !approved}>
          Save reviewed change
        </button>
      </form>
    </BusinessDialog>
  );
}
export function BusinessDashboard({ revenue = false }: { revenue?: boolean }) {
  const [preferences, setPreferences] = useState(false);
  const [from, setFrom] = useState(businessDate().slice(0, 7) + "-01"),
    [to, setTo] = useState(businessDate()),
    { data, loading, error, retry } = useBusinessPage(
      revenue ? "revenue" : "dashboard",
      undefined,
      "",
      { from, to },
    ),
    summaries = (data?.summary.currencies ?? []) as Record<string, string>[];
  const stats: Record<string, string> = {
    pipeline: "Open pipeline",
    contracted: "Contracted project value",
    invoiced: "Issued invoices · net credits",
    collected: "Verified collections · net refunds",
    outstanding: "Current outstanding",
    overdue: "Current overdue",
    unapplied: "Unapplied advances",
    recordedExpenses: "Recorded expenses",
    paidExpenses: "Cash expenses paid",
    fees: "Payment fees",
    contribution: "Cash contribution",
  };
  return (
    <div className="business-page">
      <BusinessHeading
        title={revenue ? "Revenue & expenses" : "Business Command Center"}
        description="A clear view of relationships, delivery and cash. Each currency stands on its own."
      >
        <Link className="primary" href="/business/leads">
          CRM & leads
        </Link>
        <Link href="/business/quotes">New quotation</Link>
      </BusinessHeading>
      <div className="business-toolbar">
        <label>
          Period from
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <Link href="/business/expenses">Expenses</Link>
        <Link href="/business/retainers">Retainers / recurring</Link>
        <Link href="/business/documents">Private documents</Link>
        <button onClick={() => setPreferences(true)}>
          Business preferences
        </button>
      </div>
      <BusinessStatus loading={loading} error={error} retry={retry} />
      {summaries.map((s) => (
        <section className="glass workspace-panel" key={s.currency}>
          <div className="card-heading">
            <h2>{s.currency} business view</h2>
            <span>
              {from} — {to}
            </span>
          </div>
          <div className="business-metrics">
            {Object.entries(stats)
              .filter(
                ([k]) =>
                  revenue ||
                  [
                    "pipeline",
                    "contracted",
                    "collected",
                    "outstanding",
                    "overdue",
                    "contribution",
                  ].includes(k),
              )
              .map(([k, label]) => (
                <div key={k}>
                  <small>{label}</small>
                  <strong>{money(s[k], s.currency as Currency)}</strong>
                </div>
              ))}
          </div>
        </section>
      ))}
      {!loading && !error && !summaries.length && (
        <section className="glass workspace-panel">
          <h2>Your business starts here</h2>
          <p>
            Add your genuine sender identity, services and first lead. Financial
            totals will appear when actual records exist.
          </p>
          <div className="routine-actions">
            <Link className="primary" href="/business/profiles">
              Business profiles
            </Link>
            <Link href="/business/services">Services catalog</Link>
            <Link href="/business/clients">Client directory</Link>
          </div>
        </section>
      )}
      {data && <BusinessInsights page={data} />}
      {preferences && data && (
        <BusinessPreferences
          page={data}
          onClose={() => setPreferences(false)}
        />
      )}
      <section className="glass workspace-panel">
        <h2>What these numbers mean</h2>
        <p>
          {String(
            data?.summary.definitions ??
              "Collections use confirmed receipts less recorded refunds. Invoice balances use issued credits and verified allocations. Currencies are never combined.",
          )}
        </p>
        <p>
          Pipeline and contracted values are current totals. Financial flows use
          the selected period and your business timezone. This is a founder cash
          view, not accounting profit or tax filing software.
        </p>
      </section>
    </div>
  );
}
