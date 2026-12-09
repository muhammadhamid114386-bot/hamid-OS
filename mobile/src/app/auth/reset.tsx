import { useState } from "react";
import { router } from "expo-router";
import { Screen, Card, T, Field, Button, Message } from "../../components/ui";
import { supabase } from "../../services/supabase";
export default function Reset() {
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Screen title="Set a new password">
      <Card>
        <T>
          Open the latest recovery link on this device before saving a new
          password.
        </T>
        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
        />
        <Field
          label="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
        />
        <Message>{message}</Message>
        <Button
          busy={busy}
          disabled={password.length < 12 || password !== confirm}
          onPress={() => {
            setBusy(true);
            void supabase.auth
              .updateUser({ password })
              .then(({ error }) => {
                if (error) setMessage(error.message);
                else {
                  setMessage("Password updated.");
                  router.replace("/");
                }
              })
              .finally(() => setBusy(false));
          }}
        >
          Save password
        </Button>
      </Card>
    </Screen>
  );
}
