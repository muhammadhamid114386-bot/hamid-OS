import { useState } from "react";
import { View, Switch } from "react-native";
import * as Crypto from "expo-crypto";
import type {
  BusinessPage,
  BusinessRecord,
  BusinessCommand,
} from "@hamid/business/domain";
import {
  businessCommandSchema,
  LEAD_STAGES,
  BILLING_MODELS,
} from "@hamid/business/domain";
import { CURRENCY_UNITS } from "@hamid/business/money";
import { Card, Field, T, Button, Message, styles } from "./ui";
import { Choice } from "./choice";
import { Select } from "./select";
import { localDay } from "../lib/home-metrics";
export function BusinessEditor({
  section,
  page,
  record,
  onSave,
  onCancel,
}: {
  section: string;
  page: BusinessPage;
  record?: BusinessRecord;
  onSave: (command: BusinessCommand, revision: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(record?.name ?? ""),
    [amount, setAmount] = useState(String(record?.amount ?? "0")),
    [currency, setCurrency] = useState(
      String(record?.currency ?? page.settings.currency ?? "USD"),
    ),
    [notes, setNotes] = useState(String(record?.details.notes ?? "")),
    [email, setEmail] = useState(String(record?.details.email ?? "")),
    [company, setCompany] = useState(String(record?.details.company ?? "")),
    [stage, setStage] = useState(String(record?.stage ?? "New Lead")),
    [lostReason, setLostReason] = useState(
      String(record?.details.lostReason ?? ""),
    ),
    [kind, setKind] = useState(String(record?.kind ?? "Company")),
    [status, setStatus] = useState(String(record?.status ?? "Active")),
    [prefix, setPrefix] = useState(String(record?.prefix ?? "HAMID")),
    [category, setCategory] = useState(String(record?.category ?? "General")),
    [billing, setBilling] = useState(
      String(record?.billing_model ?? "Fixed price"),
    ),
    [date, setDate] = useState(String(record?.date ?? localDay(new Date()))),
    [active, setActive] = useState(record?.active !== false),
    [clientId, setClientId] = useState(
      String(record?.client_id ?? page.options.clients[0]?.id ?? ""),
    ),
    [profileId, setProfileId] = useState(
      String(record?.profile_id ?? page.options.profiles[0]?.id ?? ""),
    ),
    [description, setDescription] = useState(""),
    [quantity, setQuantity] = useState("1"),
    [tax, setTax] = useState("0"),
    [dueDate, setDueDate] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [id] = useState(() => record?.id ?? Crypto.randomUUID());
  const [revision] = useState(page.revision);
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const details = {
        ...(record?.details ?? {}),
        notes,
        ...(["clients", "leads", "profiles"].includes(section)
          ? { email, company }
          : {}),
        ...(section === "leads" ? { lostReason } : {}),
      };
      let command: unknown;
      if (section === "clients")
        command = {
          action: "save_clients",
          record: { id, name, kind, status, details },
        };
      else if (section === "leads")
        command = {
          action: "save_leads",
          record: {
            id,
            name,
            stage,
            currency,
            amount,
            priority: record?.priority ?? "Medium",
            followUp: record?.follow_up_at ?? null,
            details,
          },
        };
      else if (section === "profiles")
        command = {
          action: "save_profiles",
          record: { id, name, currency, prefix, active, details },
        };
      else if (section === "services")
        command = {
          action: "save_services",
          record: {
            id,
            name,
            category,
            billingModel: billing,
            currency,
            amount,
            active,
            details,
          },
        };
      else if (section === "expenses")
        command = {
          action: "save_expenses",
          record: {
            id,
            name,
            category,
            currency,
            amount,
            date,
            paidDate: record?.paid_date ?? "",
            clientId: clientId || null,
            projectId: record?.project_id ?? null,
            details,
          },
        };
      else if (section === "payments")
        command = {
          action: "save_payment",
          record: {
            id,
            clientId,
            profileId,
            currency,
            amount,
            fee: "0",
            method: name || "Bank transfer",
            reference: "",
            receivedAt: new Date(date + "T12:00:00+05:00").toISOString(),
            notes,
          },
        };
      else if (section === "quotes" || section === "invoices")
        command = {
          action: "save_draft",
          record: {
            id,
            kind: section === "quotes" ? "quote" : "invoice",
            profileId,
            clientId,
            projectId: null,
            leadId: null,
            sourceId: null,
            currency,
            date,
            dueDate,
            discountRate: "0",
            invoiceType: "Standard",
            details: { notes },
            items: [
              {
                id: Crypto.randomUUID(),
                serviceId: null,
                description,
                quantity,
                unit: "item",
                unitPrice: amount,
                lineDiscount: "0",
                taxRate: tax,
              },
            ],
          },
        };
      else
        throw Error("This record is read-only in the current mobile release.");
      await onSave(businessCommandSchema.parse(command), revision);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Check the fields and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  const financial = ["payments", "expenses", "quotes", "invoices"].includes(
    section,
  );
  return (
    <Card>
      <T style={styles.title}>
        {record ? "Edit" : "Add"}{" "}
        {section === "quotes"
          ? "quotation"
          : section === "invoices"
            ? "invoice"
            : section}
      </T>
      {!["quotes", "invoices"].includes(section) && (
        <Field
          label={section === "payments" ? "Payment method" : "Name"}
          value={name}
          onChangeText={setName}
        />
      )}
      {["clients", "leads", "profiles"].includes(section) && (
        <>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field label="Company" value={company} onChangeText={setCompany} />
        </>
      )}
      {section === "clients" && (
        <>
          <Choice
            label="Kind"
            value={kind}
            values={["Company", "Person"]}
            onChange={setKind}
          />
          <Choice
            label="Status"
            value={status}
            values={["Active", "On hold", "Archived"]}
            onChange={setStatus}
          />
        </>
      )}
      {section === "leads" && (
        <Choice
          label="Stage"
          value={stage}
          values={LEAD_STAGES}
          onChange={setStage}
        />
      )}
      {section === "leads" && stage === "Lost" && (
        <Field
          label="Lost reason"
          value={lostReason}
          onChangeText={setLostReason}
          multiline
        />
      )}
      {section === "profiles" && (
        <Field
          label="Document prefix"
          value={prefix}
          onChangeText={setPrefix}
          autoCapitalize="characters"
        />
      )}
      {["profiles", "services"].includes(section) && (
        <View style={styles.row}>
          <T style={{ flex: 1 }}>Active</T>
          <Switch value={active} onValueChange={setActive} />
        </View>
      )}
      {section === "services" && (
        <Choice
          label="Billing model"
          value={billing}
          values={BILLING_MODELS}
          onChange={setBilling}
        />
      )}
      {["services", "expenses"].includes(section) && (
        <Field label="Category" value={category} onChangeText={setCategory} />
      )}
      {financial && (
        <>
          <Select
            label="Client"
            value={clientId}
            options={[
              ...(section === "expenses"
                ? [{ value: "", label: "No client" }]
                : []),
              ...page.options.clients.map((c) => ({
                value: c.id,
                label: c.name,
              })),
            ]}
            onChange={setClientId}
          />
          {section !== "expenses" && (
            <Select
              label="Sender profile"
              value={profileId}
              options={page.options.profiles.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              onChange={setProfileId}
            />
          )}
          <Field
            label="Date · YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
          />
        </>
      )}
      {["quotes", "invoices"].includes(section) && (
        <>
          <Field
            label="Description / deliverables"
            value={description}
            onChangeText={setDescription}
            multiline
          />
          <Field
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
          />
          <Field
            label="Tax rate · %"
            value={tax}
            onChangeText={setTax}
            keyboardType="decimal-pad"
          />
          <Field
            label="Due date · YYYY-MM-DD"
            value={dueDate}
            onChangeText={setDueDate}
          />
          <Message>
            Save as a draft first. The server calculates totals and the issued
            document number. Issuance requires a separate reviewed confirmation.
          </Message>
        </>
      )}
      {section !== "clients" && (
        <>
          <Select
            label="Currency"
            value={currency}
            options={Object.keys(CURRENCY_UNITS).map((c) => ({
              value: c,
              label: c,
            }))}
            onChange={setCurrency}
          />
          {section !== "profiles" && (
            <Field
              label={
                ["quotes", "invoices"].includes(section)
                  ? "Unit price"
                  : "Amount"
              }
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
          )}
        </>
      )}
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      <Message error>{error}</Message>
      <Button busy={busy} onPress={() => void submit()}>
        {section === "payments"
          ? "Save unverified payment"
          : section === "quotes" || section === "invoices"
            ? "Save draft"
            : "Save record"}
      </Button>
      <Button secondary onPress={onCancel}>
        Cancel
      </Button>
    </Card>
  );
}
