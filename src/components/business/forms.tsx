"use client";
import { useEffect, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  businessCommandSchema,
  LEAD_STAGES,
  BILLING_MODELS,
  type BusinessRecord,
  type BusinessPage,
} from "@/lib/business/domain";
import { CURRENCY_UNITS } from "@/lib/business/money";
import { dateKey } from "@/lib/domain";
import { useBusiness } from "./provider";
import { useBusinessPage } from "./provider";
import Link from "next/link";
export function BusinessDialog({
  title,
  children,
  onClose,
  dirty = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  dirty?: boolean;
}) {
  const [warn, setWarn] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          if (dirty) setWarn(true);
          else onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="business-drawer"
          aria-describedby="business-dialog-description"
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description id="business-dialog-description">
            Private business workspace · changes save to your account.
          </Dialog.Description>
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close business editor"
          >
            <X size={19} />
          </Dialog.Close>
          {warn && (
            <div className="business-inline-warning" role="alert">
              <p>You have an unsaved draft.</p>
              <button onClick={() => setWarn(false)}>Keep editing</button>
              <button onClick={onClose}>Discard draft</button>
            </div>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
type Draft = Record<string, unknown> & { details: Record<string, unknown> };
export function entityDraft(
  resource: string,
  row?: BusinessRecord,
  clientId?: string,
): Draft {
  const base = {
    id: row?.id ?? crypto.randomUUID(),
    name: row?.name ?? "",
    details: { ...(row?.details ?? {}) },
  };
  if (resource === "profiles")
    return {
      ...base,
      currency: row?.currency ?? "USD",
      prefix: row?.prefix ?? "HOS",
      active: row?.active ?? true,
    };
  if (resource === "clients")
    return {
      ...base,
      kind: row?.kind ?? "Company",
      status: row?.status ?? "Active",
    };
  if (resource === "leads")
    return {
      ...base,
      stage: row?.stage ?? "New Lead",
      currency: row?.currency ?? "USD",
      amount: row?.amount ?? "0",
      priority: row?.priority ?? "Medium",
      followUp: row?.follow_up_at ?? null,
    };
  if (resource === "contacts")
    return { ...base, clientId: row?.client_id ?? clientId ?? "" };
  if (resource === "services")
    return {
      ...base,
      category: row?.category ?? "Custom Service",
      billingModel: row?.billing_model ?? "Fixed price",
      currency: row?.currency ?? "USD",
      amount: row?.amount ?? null,
      active: row?.active ?? true,
    };
  return {
    ...base,
    category: row?.category ?? "Other",
    currency: row?.currency ?? "USD",
    amount: row?.amount ?? "",
    date: row?.date ?? dateKey(),
    paidDate: row?.paid_date ?? "",
    clientId: row?.client_id ?? null,
    projectId: row?.project_id ?? null,
  };
}
export function CurrencyField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      Currency
      <select
        aria-label="Currency"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.keys(CURRENCY_UNITS).map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    </label>
  );
}
function ProfileLogoField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string | null) => void;
}) {
  const { data, loading } = useBusinessPage("documents", undefined, "", {
    entityType: "profile",
    entityId: id,
  });
  return (
    <label>
      Sender logo
      <select value={value} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">No logo</option>
        {data?.rows
          .filter(
            (d) =>
              d.state === "Ready" &&
              ["image/png", "image/jpeg"].includes(String(d.content_type)),
          )
          .map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
      </select>
      <small>
        {loading ? (
          "Loading private logos…"
        ) : (
          <Link href={"/business/documents?profile=" + id}>
            Upload a logo attached to this profile
          </Link>
        )}
      </small>
    </label>
  );
}
export function EntityEditor({
  resource,
  row,
  page,
  clientId,
  onClose,
}: {
  resource: string;
  row?: BusinessRecord;
  page: BusinessPage;
  clientId?: string;
  onClose: () => void;
}) {
  const { busy, error, mutate } = useBusiness(),
    [draft, setDraft] = useState(() => entityDraft(resource, row, clientId)),
    [dirty, setDirty] = useState(false),
    [validation, setValidation] = useState("");
  const set = (key: string, value: unknown) => {
      setDirty(true);
      setDraft((d) => ({ ...d, [key]: value }));
    },
    detail = (key: string, value: unknown) => {
      setDirty(true);
      setDraft((d) => ({ ...d, details: { ...d.details, [key]: value } }));
    };
  const field = (
    key: string,
    label: string,
    type = "text",
    isDetail = false,
    required = false,
  ) => {
    const v = (isDetail ? draft.details[key] : draft[key]) ?? "";
    return (
      <label key={key}>
        {label}
        <input
          aria-label={label}
          type={type}
          required={required}
          maxLength={type === "text" ? 1000 : undefined}
          step={type === "number" ? "any" : undefined}
          value={String(v)}
          onChange={(e) =>
            isDetail ? detail(key, e.target.value) : set(key, e.target.value)
          }
        />
      </label>
    );
  };
  const area = (key: string, label: string) => (
    <label key={key}>
      {label}
      <textarea
        rows={3}
        maxLength={10000}
        value={String(draft.details[key] ?? "")}
        onChange={(e) => detail(key, e.target.value)}
      />
    </label>
  );
  const select = (key: string, label: string, options: readonly string[]) => (
    <label key={key}>
      {label}
      <select
        aria-label={label}
        value={String(draft[key] ?? "")}
        onChange={(e) => set(key, e.target.value)}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <BusinessDialog
      title={
        (row ? "Edit " : "New ") +
        (resource === "profiles"
          ? "business profile"
          : resource === "leads"
            ? "lead"
            : resource.slice(0, -1))
      }
      dirty={dirty}
      onClose={onClose}
    >
      <form
        className="task-form business-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const record: Draft = { ...draft, details: { ...draft.details } };
          if (record.details.timezone === "") delete record.details.timezone;
          if (resource === "services" && record.amount === "")
            record.amount = null;
          if (
            resource === "services" &&
            record.details.deliveryDays !== undefined
          )
            record.details = {
              ...record.details,
              deliveryDays: Number(record.details.deliveryDays),
            };
          const parsed = businessCommandSchema.safeParse({
            action: "save_" + resource,
            record,
          });
          if (!parsed.success) {
            setValidation(parsed.error.issues[0].message);
            return;
          }
          if (await mutate(parsed.data, page.revision)) onClose();
        }}
      >
        {field(
          "name",
          resource === "leads"
            ? "Business / lead name"
            : resource === "profiles"
              ? "Business display name"
              : "Name",
          "text",
          false,
          true,
        )}
        <div className="form-grid">
          {resource === "clients" && (
            <>
              {select("kind", "Client type", ["Company", "Person"])}
              {select("status", "Relationship status", [
                "Active",
                "On hold",
                "Archived",
              ])}
            </>
          )}
          {resource === "leads" && (
            <>
              {select("stage", "Pipeline stage", LEAD_STAGES)}
              {select("priority", "Priority", ["High", "Medium", "Low"])}
            </>
          )}
          {["leads", "profiles", "services", "expenses"].includes(resource) && (
            <CurrencyField
              value={String(draft.currency)}
              onChange={(v) => set("currency", v)}
            />
          )}
          {resource === "profiles" &&
            field("prefix", "Document prefix", "text", false, true)}
          {["leads", "services", "expenses"].includes(resource) &&
            field(
              "amount",
              resource === "leads"
                ? "Opportunity value"
                : resource === "services"
                  ? "Default price · optional"
                  : "Expense amount",
              "text",
              false,
              resource !== "services",
            )}
          {resource === "services" && (
            <>
              {field("category", "Service category", "text", false, true)}
              {select("billingModel", "Billing model", BILLING_MODELS)}
            </>
          )}
          {resource === "expenses" && (
            <>
              {field("category", "Expense category", "text", false, true)}
              {field("date", "Expense date", "date", false, true)}
              {field("paidDate", "Paid date · optional", "date")}
            </>
          )}
          {resource === "leads" && (
            <label>
              Next follow-up · Islamabad
              <input
                type="datetime-local"
                value={
                  draft.followUp
                    ? new Intl.DateTimeFormat("sv-SE", {
                        timeZone: "Asia/Karachi",
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        hourCycle: "h23",
                      })
                        .format(new Date(String(draft.followUp)))
                        .replace(" ", "T")
                    : ""
                }
                onChange={(e) =>
                  set(
                    "followUp",
                    e.target.value ? e.target.value + ":00+05:00" : null,
                  )
                }
              />
            </label>
          )}
          {resource === "contacts" && (
            <label>
              Client
              <select
                value={String(draft.clientId)}
                onChange={(e) => set("clientId", e.target.value)}
                required
              >
                <option value="">Select client</option>
                {page.options.clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {["clients", "leads", "contacts", "profiles"].includes(resource) && (
            <>
              {field("email", "Email", "email", true)}
              {field("phone", "Phone", "text", true)}
            </>
          )}
        </div>
        {resource === "leads" && draft.stage === "Lost" && (
          <label>
            Lost reason
            <textarea
              required
              maxLength={1000}
              value={String(draft.details.lostReason ?? "")}
              onChange={(e) => detail("lostReason", e.target.value)}
            />
          </label>
        )}
        {resource === "services" && (
          <>
            {area("deliverables", "Default deliverables")}
            {area("terms", "Default terms")}
            <label className="inline-choice">
              <input
                type="checkbox"
                checked={Boolean(draft.active)}
                onChange={(e) => set("active", e.target.checked)}
              />{" "}
              Active service
            </label>
          </>
        )}
        {resource === "profiles" && (
          <>
            {row && (
              <ProfileLogoField
                id={row.id}
                value={String(draft.details.logoDocumentId ?? "")}
                onChange={(v) => detail("logoDocumentId", v)}
              />
            )}
            {field("country", "Country", "text", true)}
            {field("legalName", "Legal name · if applicable", "text", true)}
            {area("address", "Billing address")}
            {area("paymentInstructions", "Payment instructions")}
            {area(
              "registration",
              "Registration / tax details · only if applicable",
            )}
            {area("footer", "Document footer")}
            <label className="inline-choice">
              <input
                type="checkbox"
                checked={Boolean(draft.active)}
                onChange={(e) => set("active", e.target.checked)}
              />{" "}
              Active sender identity
            </label>
            <p>
              Use the genuine contracting entity. No tax rate or registration is
              assumed.
            </p>
          </>
        )}
        {resource === "expenses" && (
          <div className="form-grid">
            <label>
              Client · optional
              <select
                value={String(draft.clientId ?? "")}
                onChange={(e) => set("clientId", e.target.value || null)}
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
              Project · optional
              <select
                value={String(draft.projectId ?? "")}
                onChange={(e) => set("projectId", e.target.value || null)}
              >
                <option value="">Unassigned</option>
                {page.options.projects.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {field("vendor", "Vendor", "text", true)}
            {field("method", "Payment method", "text", true)}
          </div>
        )}
        <details className="business-advanced">
          <summary>More details</summary>
          <div className="form-grid">
            {["clients", "leads", "contacts"].includes(resource) && (
              <>
                {field("contactName", "Contact name", "text", true)}
                {field("company", "Company", "text", true)}
                {field("website", "Website", "url", true)}
                {field("country", "Country", "text", true)}
                {field("city", "City", "text", true)}
                {field("timezone", "Timezone · optional", "text", true)}
                {field("whatsapp", "WhatsApp", "text", true)}
                {field("linkedin", "LinkedIn", "url", true)}
                {field("source", "Lead source", "text", true)}
                {field("category", "Business category", "text", true)}
                {field(
                  "preferredChannel",
                  "Preferred communication",
                  "text",
                  true,
                )}
              </>
            )}
            {resource === "leads" && (
              <>
                {field("budgetRange", "Budget range", "text", true)}
                {field("competitor", "Competitor · optional", "text", true)}
                {field(
                  "reactivateOn",
                  "Reactivation date · optional",
                  "date",
                  true,
                )}
              </>
            )}
            {resource === "contacts" &&
              field("role", "Contact role", "text", true)}
          </div>
          {resource === "leads" && (
            <fieldset>
              <legend>Services of interest</legend>
              {page.options.services.map((s) => (
                <label className="inline-choice" key={s.id}>
                  <input
                    type="checkbox"
                    checked={(
                      (draft.details.serviceIds as string[]) ?? []
                    ).includes(s.id)}
                    onChange={(e) =>
                      detail(
                        "serviceIds",
                        e.target.checked
                          ? [
                              ...((draft.details.serviceIds as string[]) ?? []),
                              s.id,
                            ]
                          : (
                              (draft.details.serviceIds as string[]) ?? []
                            ).filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
            </fieldset>
          )}
          {resource === "services" && (
            <>
              {field("deliveryDays", "Estimated delivery days", "number", true)}
              {area("exclusions", "Exclusions")}
              {area("revisions", "Included revisions")}
              {area("pricingNotes", "Pricing notes")}
            </>
          )}
          {area("notes", "Internal notes")}
        </details>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save record"}
        </button>
      </form>
    </BusinessDialog>
  );
}
export function InteractionEditor({
  leadId,
  clientId,
  page,
  onClose,
}: {
  leadId?: string;
  clientId?: string;
  page: BusinessPage;
  onClose: () => void;
}) {
  const { busy, error, mutate } = useBusiness(),
    [summary, setSummary] = useState(""),
    [type, setType] = useState("Internal note"),
    [follow, setFollow] = useState(""),
    [task, setTask] = useState(false),
    [stage, setStage] = useState("");
  return (
    <BusinessDialog
      title="Record interaction"
      dirty={!!summary}
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const cmd = {
            action: "interaction",
            id: crypto.randomUUID(),
            leadId: leadId ?? null,
            clientId: clientId ?? null,
            type,
            summary,
            occurredAt: new Date().toISOString(),
            followUp: follow ? follow + ":00+05:00" : null,
            createTask: task,
            ...(stage ? { stage } : {}),
          };
          const p = businessCommandSchema.safeParse(cmd);
          if (p.success && (await mutate(p.data, page.revision))) onClose();
        }}
      >
        <label>
          Channel
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {[
              "WhatsApp",
              "Email",
              "Call",
              "Meeting",
              "LinkedIn",
              "Proposal",
              "Internal note",
              "Follow-up",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Summary
          <textarea
            required
            maxLength={4000}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </label>
        <label>
          Next follow-up · Islamabad
          <input
            type="datetime-local"
            value={follow}
            onChange={(e) => setFollow(e.target.value)}
          />
        </label>
        {leadId && (
          <label>
            Update pipeline stage
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">Keep current stage</option>
              {LEAD_STAGES.filter((s) => s !== "Lost").map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={task}
            onChange={(e) => setTask(e.target.checked)}
          />{" "}
          Create an internal follow-up task
        </label>
        <p>
          This records a conversation manually. No email or WhatsApp message is
          sent.
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          Save interaction
        </button>
      </form>
    </BusinessDialog>
  );
}
