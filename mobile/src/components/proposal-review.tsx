import { useState } from "react";
import { View, Switch } from "react-native";
import type { Proposal } from "@hamid/assistant-actions";
import type { WorkspaceData } from "@hamid/domain";
import { T, Button, Message, styles } from "./ui";
import { colors } from "../theme";

export function ProposalReview({
  proposal,
  data,
  disabled,
  onApprove,
  onDecline,
}: {
  proposal: Proposal;
  data: WorkspaceData;
  disabled: boolean;
  onApprove: (proposal: Proposal) => void;
  onDecline: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false),
    [enableSeries, setEnableSeries] = useState(false);
  const a = proposal.action;
  const task = (id: string) =>
    data.tasks.find((t) => t.id === id)?.title ?? "Unavailable task";
  const project = (id: string) =>
    data.projects.find((p) => p.id === id)?.name ?? "No project";
  const describe = () => {
    switch (a.type) {
      case "create_task":
        return `Create “${a.fields.title}”\n${a.fields.description}\nDue ${a.fields.due} · ${a.fields.priority} priority · ${project(a.fields.projectId)}`;
      case "update_task":
        return (
          `Update “${task(a.taskId)}”\n` +
          Object.entries(a.fields)
            .map(
              ([key, value]) =>
                `${key === "projectId" ? "Project" : key}: ${key === "projectId" ? project(String(value)) : value}`,
            )
            .join("\n")
        );
      case "complete_task":
        return `Complete “${task(a.taskId)}”.`;
      case "reschedule_task":
        return `Move “${task(a.taskId)}” to ${a.due}.`;
      case "open_project":
        return `Open “${project(a.projectId)}”.`;
      case "show_tasks":
        return "Open your task list.";
      case "get_progress":
        return "Open your project progress.";
      case "plan_day":
        return `Plan ${a.date} with ${a.taskIds.length} selected tasks. Review each block below.`;
      case "breakdown_project":
        return (
          `Add steps to “${project(a.projectId)}”:\n` +
          a.steps
            .map(
              (s) =>
                `${s.title} · ${s.minutes} min · ${s.priority}${s.due ? " · " + s.due : ""}`,
            )
            .join("\n")
        );
      case "update_project_deadline":
        return `Change “${project(a.projectId)}” deadline to ${a.target}.`;
      case "update_milestone":
        return `Update milestone in “${project(a.projectId)}”\n${a.title ?? "Keep title"} · ${a.due ?? "Keep date"} · ${a.done === undefined ? "Keep completion" : a.done ? "Complete" : "Reopen"}`;
      case "create_recurrence":
        return `Create “${a.title}”\nEvery ${a.interval ?? 1} ${a.frequency} period · ${a.time} · ${a.timezone ?? data.identity?.timezone}\n${a.startsOn ?? "Today"} → ${a.endsOn ?? "No end date"}${a.maxOccurrences ? " · at most " + a.maxOccurrences + " occurrences" : ""}\n${project(a.projectId)}`;
      case "business_draft":
        return (
          proposal.businessPreview ??
          "Review a fresh business draft in Business OS before approving."
        );
    }
  };
  const plan = proposal.plan,
    needsAck = !!plan?.assumptions.length;
  const clock = (value: string) =>
    new Date(value).toLocaleTimeString(undefined, {
      timeZone: plan?.timezone ?? data.identity?.timezone,
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <View
      style={{
        gap: 10,
        borderTopWidth: 1,
        borderTopColor: colors.separator,
        paddingTop: 12,
      }}
    >
      <T style={styles.title}>Review proposed action</T>
      <T style={{ lineHeight: 23 }}>{describe()}</T>
      {plan?.blocks.map((block) => (
        <View key={block.id} style={{ gap: 4 }}>
          <T>{block.title}</T>
          <T style={styles.caption}>
            {clock(block.start)}–{clock(block.end)} · {block.kind}
            {block.locked ? " · locked" : ""}
          </T>
        </View>
      ))}
      {plan?.warnings.map((warning, i) => (
        <Message key={i}>{warning}</Message>
      ))}
      {plan?.overflow.map((item) => (
        <Message key={item.id}>
          {task(item.id)} · {item.reason}
        </Message>
      ))}
      {plan?.assumptions.map((assumption, i) => (
        <Message key={i}>{assumption}</Message>
      ))}
      {needsAck && (
        <View style={styles.row}>
          <Switch value={acknowledged} onValueChange={setAcknowledged} />
          <T style={{ flex: 1 }}>I reviewed the estimated durations.</T>
        </View>
      )}
      {a.type === "create_recurrence" && (
        <View style={styles.row}>
          <Switch value={enableSeries} onValueChange={setEnableSeries} />
          <T style={{ flex: 1 }}>Enable this recurring series.</T>
        </View>
      )}
      <Button
        disabled={
          disabled ||
          (needsAck && !acknowledged) ||
          (a.type === "plan_day" && !plan) ||
          (a.type === "business_draft" && !proposal.businessPreview)
        }
        onPress={() =>
          onApprove({
            ...proposal,
            ...(plan ? { acknowledgeAssumptions: acknowledged } : {}),
            ...(a.type === "create_recurrence"
              ? { enableRecurrence: enableSeries }
              : {}),
          })
        }
      >
        Approve & save
      </Button>
      <Button secondary disabled={disabled} onPress={onDecline}>
        Decline
      </Button>
    </View>
  );
}
