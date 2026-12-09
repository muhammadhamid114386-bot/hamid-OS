import { useState } from "react";
import { View, Switch } from "react-native";
import { router } from "expo-router";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  styles,
  Empty,
} from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import {
  buildPlan,
  validatePlan,
  type PlanDraft,
  type PlanBlock,
  planningSettings,
} from "@hamid/planner";
import { zonedInstant } from "@hamid/recurrence";
import { localDay } from "../lib/home-metrics";
function PlanTimeField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => void;
}) {
  const [input, setInput] = useState(value);
  return (
    <Field
      label={label}
      value={input}
      onChangeText={setInput}
      maxLength={5}
      onEndEditing={() => {
        onCommit(input);
      }}
      autoCapitalize="none"
    />
  );
}
export default function Planner() {
  const store = useWorkspace(),
    data = store.data;
  const [date, setDate] = useState(
      localDay(store.now, data?.identity?.timezone),
    ),
    [draft, setDraft] = useState<PlanDraft | null>(null),
    [ack, setAck] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!data) return <Screen title="My Day" />;
  const saved = data.intelligence?.plans?.find((p) => p.date === date),
    blocks = draft?.blocks ?? saved?.blocks ?? [],
    timezone = planningSettings(data).timezone;
  const update = (index: number, patch: Partial<PlanBlock>) => {
    if (!draft && saved)
      setDraft({
        date,
        timezone,
        blocks: saved.blocks.map((b) => ({ ...b })),
        capacity: saved.capacity,
        baseRevision: data.revision ?? 0,
        used: saved.blocks.reduce(
          (n, b) => n + (Date.parse(b.end) - Date.parse(b.start)) / 60000,
          0,
        ),
        overflow: [],
        warnings: [],
        assumptions: [],
        unlockIds: [],
      });
    setDraft((previous) =>
      previous
        ? {
            ...previous,
            blocks: previous.blocks.map((block, i) =>
              i === index ? { ...block, ...patch } : block,
            ),
          }
        : previous,
    );
  };
  const clock = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: timezone,
    }).format(new Date(value));
  return (
    <Screen
      title="My Day"
      subtitle="Review a focused plan, then make it yours."
      onRefresh={() => void store.refresh()}
      refreshing={store.refreshing}
    >
      <Card>
        <Field
          label="Plan date · YYYY-MM-DD"
          value={date}
          onChangeText={(value) => {
            setDate(value);
            setDraft(null);
          }}
        />
        <T style={styles.caption}>
          Capacity {data.preferences.capacity}h · {data.preferences.workStart}–
          {data.preferences.workEnd} · {timezone}
        </T>
        <Button
          disabled={!store.online}
          onPress={() => {
            try {
              setError("");
              setAck(false);
              setDraft(buildPlan(data, date, { now: store.now }));
            } catch (e) {
              setError(e instanceof Error ? e.message : "Check the plan date.");
            }
          }}
        >
          Generate a draft
        </Button>
        {draft && (
          <Message>Draft only. No schedule changes until you approve.</Message>
        )}
      </Card>
      {!!error && <Message error>{error}</Message>}
      {blocks.map((block, i) => (
        <Card
          key={block.id}
          style={block.kind === "break" ? { backgroundColor: "#0b2332" } : {}}
        >
          <T style={styles.title}>{block.title}</T>
          <T style={styles.caption}>
            {block.kind} ·{" "}
            {Math.round(
              (Date.parse(block.end) - Date.parse(block.start)) / 60000,
            )}{" "}
            minutes
          </T>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <PlanTimeField
                key={block.id + ":start:" + block.start}
                label="Start · HH:MM"
                value={clock(block.start)}
                onCommit={(value) => {
                  try {
                    if (!/^\d{2}:\d{2}$/.test(value))
                      throw Error("Use HH:MM for the block start.");
                    update(i, { start: zonedInstant(date, value, timezone) });
                    setError("");
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Check the start time.",
                    );
                  }
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <PlanTimeField
                key={block.id + ":end:" + block.end}
                label="End · HH:MM"
                value={clock(block.end)}
                onCommit={(value) => {
                  try {
                    if (!/^\d{2}:\d{2}$/.test(value))
                      throw Error("Use HH:MM for the block end.");
                    update(i, { end: zonedInstant(date, value, timezone) });
                    setError("");
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : "Check the end time.",
                    );
                  }
                }}
              />
            </View>
          </View>
          <View style={styles.row}>
            <T style={{ flex: 1 }}>Lock this block</T>
            <Switch
              value={block.locked}
              onValueChange={(locked) => {
                if (
                  !locked &&
                  saved?.blocks.find((b) => b.id === block.id)?.locked
                ) {
                  update(i, { locked });
                  setDraft((p) =>
                    p
                      ? {
                          ...p,
                          unlockIds: [...new Set([...p.unlockIds, block.id])],
                        }
                      : p,
                  );
                } else update(i, { locked });
              }}
              trackColor={{ true: "#4685a0" }}
            />
          </View>
          {block.taskId && (
            <Button
              secondary
              onPress={() =>
                router.push({
                  pathname: "/focus",
                  params: { task: block.taskId! },
                })
              }
            >
              Start focus
            </Button>
          )}
        </Card>
      ))}
      {!blocks.length && (
        <Card>
          <Empty
            title={
              saved ? "No blocks planned." : "No approved plan for this day."
            }
            detail="Generate a draft from your real ready tasks. Review any assumptions and overflow before approving."
          />
        </Card>
      )}
      {draft && (
        <Card>
          {draft.warnings.map((v, i) => (
            <Message key={i}>{v}</Message>
          ))}
          {draft.overflow.map((v) => (
            <Message key={v.id}>
              {data.tasks.find((t) => t.id === v.id)?.title ?? "Task"}:{" "}
              {v.reason}
            </Message>
          ))}
          {draft.assumptions.map((v, i) => (
            <Message key={i}>{v}</Message>
          ))}
          {!!draft.assumptions.length && (
            <View style={styles.row}>
              <Switch value={ack} onValueChange={setAck} />
              <T style={{ flex: 1 }}>
                I reviewed the estimated task durations.
              </T>
            </View>
          )}
          <Button
            busy={busy}
            disabled={!store.online || (!!draft.assumptions.length && !ack)}
            onPress={() => {
              setBusy(true);
              setError("");
              void (async () => {
                if (draft.baseRevision !== data.revision)
                  throw Error(
                    "Your workspace changed. Generate or review a fresh draft.",
                  );
                validatePlan(
                  data,
                  date,
                  draft.blocks,
                  draft.unlockIds,
                  ack,
                  new Date(),
                );
                await store.command("planner", {
                  action: "accept",
                  date,
                  blocks: draft.blocks,
                  unlockIds: draft.unlockIds,
                  acknowledgeAssumptions: ack,
                });
                setDraft(null);
              })()
                .catch((e) => setError(e.message))
                .finally(() => setBusy(false));
            }}
          >
            Approve this plan
          </Button>
          <Button secondary onPress={() => setDraft(null)}>
            Discard draft
          </Button>
        </Card>
      )}
      <Message>
        {!store.online
          ? "Offline · your last accepted personal plan stays visible."
          : "Your approved plan is shared with your desktop workspace."}
      </Message>
    </Screen>
  );
}
