import { View, Alert } from "react-native";
import { useWorkspace } from "../stores/workspace";
import {
  Screen,
  Card,
  T,
  Button,
  Message,
  styles,
  Empty,
} from "../components/ui";
export default function Sync() {
  const store = useWorkspace();
  return (
    <Screen
      title="Offline & sync"
      subtitle={store.online ? "Connected" : "Offline"}
    >
      <Card>
        <T style={styles.title}>{store.ops.length} local changes</T>
        <Message>
          Personal tasks and accepted plans are stored securely on this device.
          Financial records and project edits need a connection.
        </Message>
        <Button
          busy={store.refreshing}
          disabled={!store.online}
          onPress={() => void store.refresh()}
        >
          Synchronize now
        </Button>
        <Message error>{store.error}</Message>
      </Card>
      {store.ops.map((op) => (
        <Card key={op.id}>
          <T style={styles.title}>
            {op.state === "conflict"
              ? "Review a conflict"
              : op.state === "failed"
                ? "Save rejected"
                : "Pending task change"}
          </T>
          {op.changes.tasks?.upsert.map((entry) => (
            <View key={entry.record.id} style={{ gap: 7 }}>
              <T>{entry.record.title}</T>
              <T style={styles.caption}>
                Local: {entry.record.status} · {entry.record.due || "No date"}
              </T>
              <T style={styles.caption}>
                {["pending", "sending"].includes(op.state)
                  ? "Waiting for server verification."
                  : "Server: " +
                    (store.data?.tasks.find((t) => t.id === entry.record.id)
                      ?.status ?? "Not available")}
              </T>
              <Message error>{op.error}</Message>
            </View>
          ))}
          <Button
            secondary
            onPress={() =>
              Alert.alert(
                "Discard local change?",
                "The server record stays unchanged.",
                [
                  { text: "Keep draft", style: "cancel" },
                  {
                    text: "Discard",
                    style: "destructive",
                    onPress: () => void store.discardOperation(op.id),
                  },
                ],
              )
            }
          >
            Discard local change
          </Button>
        </Card>
      ))}
      {!store.ops.length && (
        <Card>
          <Empty
            title="Everything is synchronized."
            detail="If a record changes on another device, HAMID OS asks you to review rather than overwrite it."
          />
        </Card>
      )}
    </Screen>
  );
}
