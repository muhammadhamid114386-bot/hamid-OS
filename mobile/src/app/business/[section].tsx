import { useState, useCallback, useRef } from "react";
import { View, Pressable, ScrollView, Alert, AppState } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import * as Crypto from "expo-crypto";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  Empty,
  styles,
} from "../../components/ui";
import { BusinessEditor } from "../../components/business-editor";
import { api } from "../../services/api";
import { useWorkspace } from "../../stores/workspace";
import { colors, fonts } from "../../theme";
import type {
  BusinessPage,
  BusinessRecord,
  BusinessCommand,
} from "@hamid/business/domain";
import { money, type Currency } from "@hamid/business/money";
const sections = [
  ["dashboard", "Overview"],
  ["leads", "CRM"],
  ["clients", "Clients"],
  ["services", "Services"],
  ["quotes", "Quotations"],
  ["projects", "Client projects"],
  ["invoices", "Invoices"],
  ["payments", "Payments"],
  ["revenue", "Revenue"],
  ["expenses", "Expenses"],
  ["profiles", "Sender profiles"],
  ["documents", "Private files"],
  ["retainers", "Recurring drafts"],
] as const;
const editable = new Set([
  "leads",
  "clients",
  "services",
  "profiles",
  "expenses",
  "quotes",
  "invoices",
  "payments",
]);
function val(record: Record<string, unknown>, key: string) {
  return record[key] === null || record[key] === undefined
    ? ""
    : String(record[key]);
}
export default function Business() {
  const { section: raw, id } = useLocalSearchParams<{
      section: string;
      id?: string;
    }>(),
    section = sections.some((s) => s[0] === raw) ? raw : "dashboard",
    store = useWorkspace(),
    [page, setPage] = useState<BusinessPage | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [offset, setOffset] = useState(0),
    [editor, setEditor] = useState<BusinessRecord | "new" | null>(null),
    [busy, setBusy] = useState(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    const version = ++request.current;
    setError("");
    if (!store.online) {
      setPage(null);
      setLoading(false);
      setError(
        "Business records require a connection and are never loaded from the personal offline cache.",
      );
      return;
    }
    if (store.preview) {
      setLoading(false);
      setError(
        "Business data is disabled in the isolated Home design preview.",
      );
      return;
    }
    setLoading(true);
    try {
      const data = await api<BusinessPage>(
        "/api/business?" +
          new URLSearchParams({
            resource: section,
            ...(id ? { id } : {}),
            query,
            page: String(offset),
            filters: JSON.stringify({}),
          }).toString(),
      );
      if (request.current === version) setPage(data);
    } catch (e) {
      if (request.current !== version) return;
      setPage(null);
      setError(
        e instanceof Error ? e.message : "Business records unavailable.",
      );
    } finally {
      if (request.current === version) setLoading(false);
    }
  }, [section, id, query, offset, store.online, store.preview]);
  useFocusEffect(
    useCallback(() => {
      void load();
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
        else {
          request.current++;
          setPage(null);
          setEditor(null);
        }
      });
      return () => {
        request.current++;
        sub.remove();
        setPage(null);
        setEditor(null);
      };
    }, [load]),
  );
  const save = async (command: BusinessCommand, revision = page?.revision) => {
    if (!page || !store.online)
      throw Error("Connect and refresh before saving.");
    setBusy(true);
    try {
      await api("/api/business", {
        revision,
        operation: Crypto.randomUUID(),
        command,
      });
      setEditor(null);
      await load();
    } finally {
      setBusy(false);
    }
  };
  const confirmation = (
    title: string,
    detail: string,
    command: BusinessCommand,
  ) =>
    Alert.alert(title, detail, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        onPress: () => void save(command).catch((e) => setError(e.message)),
      },
    ]);
  if (store.data?.identity?.role !== "founder")
    return (
      <Screen title="Business">
        <Card>
          <T>This workspace is not available to your account.</T>
        </Card>
      </Screen>
    );
  return (
    <Screen
      title={sections.find((s) => s[0] === section)?.[1] ?? "Business OS"}
      subtitle="Online · founder-only business records."
      onRefresh={() => void load()}
      refreshing={loading}
      action={
        editable.has(section) && !id ? (
          <Button
            secondary
            disabled={!store.online || !page}
            onPress={() => setEditor("new")}
          >
            Add
          </Button>
        ) : undefined
      }
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 7 }}
      >
        {sections.map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: value === section }}
            onPress={() =>
              router.replace({
                pathname: "/business/[section]",
                params: { section: value },
              })
            }
            style={{
              paddingHorizontal: 13,
              minHeight: 44,
              borderRadius: 16,
              backgroundColor: value === section ? "#31546a" : "#102a3b",
              justifyContent: "center",
            }}
          >
            <T
              style={{
                fontSize: 12,
                color: value === section ? colors.accent : colors.secondary,
              }}
            >
              {label}
            </T>
          </Pressable>
        ))}
      </ScrollView>
      {!["dashboard", "revenue"].includes(section) && !id && (
        <Field
          label="Search business records"
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setOffset(0);
          }}
        />
      )}
      {!!error && (
        <Card>
          <Message error>{error}</Message>
          <Button secondary onPress={() => void load()}>
            Retry
          </Button>
        </Card>
      )}
      {editor && page && (
        <BusinessEditor
          key={editor === "new" ? "new" : editor.id}
          section={section}
          page={page}
          record={editor === "new" ? undefined : editor}
          onSave={save}
          onCancel={() => setEditor(null)}
        />
      )}
      {page && ["dashboard", "revenue"].includes(section) && (
        <>
          {((page.summary.currencies ?? []) as Record<string, unknown>[]).map(
            (summary) => (
              <Card key={String(summary.currency)}>
                <T style={styles.title}>
                  {String(summary.currency)} business view
                </T>
                {Object.entries({
                  pipeline: "Open pipeline",
                  contracted: "Contracted value",
                  collected: "Verified collections",
                  outstanding: "Outstanding",
                  overdue: "Overdue",
                  contribution: "Cash contribution",
                }).map(([key, label]) => (
                  <View key={key} style={{ gap: 4, paddingVertical: 5 }}>
                    <T style={styles.caption}>{label}</T>
                    <T style={{ fontFamily: fonts.semibold, fontSize: 23 }}>
                      {money(
                        val(summary, key) || "0",
                        String(summary.currency) as Currency,
                      )}
                    </T>
                  </View>
                ))}
              </Card>
            ),
          )}
          {!(page.summary.currencies as unknown[] | undefined)?.length && (
            <Card>
              <Empty
                title="Your business starts here."
                detail="Add your sender profile, clients and services. Totals appear from genuine financial records."
              />
            </Card>
          )}
        </>
      )}
      {page &&
        !["dashboard", "revenue"].includes(section) &&
        page.rows.map((record) => (
          <Pressable
            key={record.id}
            accessibilityRole="button"
            disabled={!!id}
            onPress={() =>
              router.push({
                pathname: "/business/[section]",
                params: { section, id: record.id },
              })
            }
          >
            <Card>
              <T style={styles.title}>
                {record.name ||
                  val(record, "number") ||
                  val(record, "document_number") ||
                  val(record, "reference") ||
                  sections.find((s) => s[0] === section)?.[1]}
              </T>
              <View style={{ gap: 7 }}>
                {[
                  "status",
                  "stage",
                  "kind",
                  "billing_model",
                  "category",
                  "date",
                  "due_date",
                  "received_at",
                ]
                  .filter((key) => !!val(record, key))
                  .map((key) => (
                    <T key={key} style={styles.caption}>
                      {key.replaceAll("_", " ")} · {val(record, key)}
                    </T>
                  ))}
                {["amount", "grand_total", "total", "outstanding", "net_amount"]
                  .filter((key) => val(record, key) !== "" && record.currency)
                  .map((key) => (
                    <View key={key} style={{ gap: 2 }}>
                      <T style={styles.caption}>{key.replaceAll("_", " ")}</T>
                      <T style={{ fontSize: 21, fontFamily: fonts.semibold }}>
                        {money(
                          val(record, key),
                          String(record.currency) as Currency,
                        )}
                      </T>
                    </View>
                  ))}
                {id &&
                  [
                    "company",
                    "contactName",
                    "email",
                    "phone",
                    "notes",
                    "deliverables",
                    "terms",
                  ]
                    .filter((key) => !!record.details?.[key])
                    .map((key) => (
                      <View key={key} style={{ gap: 3 }}>
                        <T style={styles.caption}>{key}</T>
                        <T>{String(record.details[key])}</T>
                      </View>
                    ))}
              </View>
              {!!id && ["quotes", "invoices"].includes(section) && (
                <View style={{ gap: 10 }}>
                  <T style={styles.title}>Document items</T>
                  {(
                    (page.detail?.items ?? []) as Record<string, unknown>[]
                  ).map((item, index) => (
                    <View
                      key={String(item.id ?? index)}
                      style={{
                        gap: 3,
                        paddingVertical: 6,
                        borderTopWidth: 1,
                        borderTopColor: colors.separator,
                      }}
                    >
                      <T>{String(item.description ?? "Item")}</T>
                      <T style={styles.caption}>
                        {String(item.quantity)} {String(item.unit ?? "item")} ·{" "}
                        {money(
                          String(item.unit_price ?? item.unitPrice ?? "0"),
                          String(record.currency) as Currency,
                        )}{" "}
                        each
                      </T>
                      <T style={styles.caption}>
                        Tax {String(item.tax_rate ?? item.taxRate ?? "0")}% ·
                        line discount{" "}
                        {String(item.line_discount ?? item.lineDiscount ?? "0")}
                      </T>
                      {item.line_total !== undefined && (
                        <T>
                          {money(
                            String(item.line_total),
                            String(record.currency) as Currency,
                          )}
                        </T>
                      )}
                    </View>
                  ))}
                  {["subtotal", "discount_total", "tax_total", "grand_total"]
                    .filter((key) => record[key] !== undefined)
                    .map((key) => (
                      <View key={key} style={{ gap: 3 }}>
                        <T style={styles.caption}>{key.replaceAll("_", " ")}</T>
                        <T>
                          {money(
                            String(record[key]),
                            String(record.currency) as Currency,
                          )}
                        </T>
                      </View>
                    ))}
                </View>
              )}
              {!!id &&
                editable.has(section) &&
                !["quotes", "invoices", "payments"].includes(section) && (
                  <Button
                    secondary
                    disabled={busy}
                    onPress={() => setEditor(record)}
                  >
                    Edit record
                  </Button>
                )}
              {!!id &&
                ["quotes", "invoices"].includes(section) &&
                val(record, "status") === "Draft" && (
                  <Button
                    disabled={busy}
                    onPress={() =>
                      confirmation(
                        "Issue this document?",
                        `Review ${record.name || val(record, "number") || section} and its server-calculated total before issuing. Issued facts and numbering are immutable.`,
                        {
                          action: "document_transition",
                          id: record.id,
                          status: "Issued",
                          reason: "Reviewed in native HAMID OS",
                          confirmed: true,
                        },
                      )
                    }
                  >
                    Review & issue
                  </Button>
                )}
              {!!id &&
                section === "payments" &&
                val(record, "status") === "Pending verification" && (
                  <Button
                    disabled={busy}
                    onPress={() =>
                      confirmation(
                        "Confirm received payment?",
                        `Confirm only after checking the payment evidence. ${money(val(record, "amount"), String(record.currency) as Currency)} will count as verified cash.`,
                        {
                          action: "confirm_payment",
                          id: record.id,
                          confirmed: true,
                        },
                      )
                    }
                  >
                    Confirm verified receipt
                  </Button>
                )}
              {!!id &&
                section === "expenses" &&
                val(record, "status") !== "Paid" && (
                  <Button
                    secondary
                    disabled={busy}
                    onPress={() =>
                      confirmation(
                        "Mark expense paid?",
                        `Confirm this payment from your evidence: ${money(val(record, "amount"), String(record.currency) as Currency)}.`,
                        {
                          action: "expense_transition",
                          id: record.id,
                          status: "Paid",
                          date: new Date().toISOString().slice(0, 10),
                          reason: "Payment evidence reviewed in native app",
                        },
                      )
                    }
                  >
                    Review & mark paid
                  </Button>
                )}
            </Card>
          </Pressable>
        ))}
      {page &&
        !["dashboard", "revenue"].includes(section) &&
        !page.rows.length &&
        !loading && (
          <Card>
            <Empty
              title="No records in this view."
              detail={
                editable.has(section)
                  ? "Add a genuine record to get started."
                  : "Records created in Business OS appear here."
              }
            />
          </Card>
        )}
      {page && page.next && !id && (
        <Button secondary onPress={() => setOffset((value) => value + 1)}>
          Next page
        </Button>
      )}
      {offset > 0 && !id && (
        <Button
          secondary
          onPress={() => setOffset((value) => Math.max(0, value - 1))}
        >
          Previous page
        </Button>
      )}
      {page && ["dashboard", "revenue"].includes(section) && (
        <Message>
          {String(
            page.summary.definitions ??
              "Currencies are never combined. Collections are verified receipts less refunds. Cash contribution is not accounting profit.",
          )}
        </Message>
      )}
    </Screen>
  );
}
