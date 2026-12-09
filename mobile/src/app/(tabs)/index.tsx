import { View } from "react-native";
import { HomeDashboard, DashboardSkeleton } from "../../components/home";
import { Card, T, Button, Screen, Message } from "../../components/ui";
import { useWorkspace } from "../../stores/workspace";
export default function Home() {
  const store = useWorkspace();
  if (!store.data)
    return store.loading ? (
      <DashboardSkeleton />
    ) : (
      <Screen>
        <Card>
          <T>Your workspace is not available yet.</T>
          <Message error>{store.error}</Message>
          <Button onPress={() => void store.refresh()}>Retry connection</Button>
          <Button secondary onPress={() => void store.signOut()}>
            Back to sign in
          </Button>
        </Card>
      </Screen>
    );
  return (
    <View style={{ flex: 1 }}>
      <HomeDashboard
        data={store.data}
        weather={store.weather}
        now={store.now}
        onComplete={(task) =>
          void store.completeTask(task).catch((e) => store.notice(e.message))
        }
        onRefresh={() => void store.refresh()}
        refreshing={store.refreshing}
        pendingIds={store.ops
          .filter((o) => ["pending", "sending"].includes(o.state))
          .flatMap(
            (o) => o.changes.tasks?.upsert.map((t) => t.record.id) ?? [],
          )}
        offline={!store.online}
        preview={store.preview}
      />
      {!!store.error && (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 52, left: 24, right: 24 }}
        >
          <Message error>{store.error}</Message>
        </View>
      )}
    </View>
  );
}
