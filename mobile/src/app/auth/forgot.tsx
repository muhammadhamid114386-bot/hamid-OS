import { useState } from "react";
import { Screen, Card, T, Field, Button, Message } from "../../components/ui";
import { supabase } from "../../services/supabase";
export default function Forgot() {
  const [email, setEmail] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Screen title="Recover your account">
      <Card>
        <T>
          We’ll email a secure recovery link if this address belongs to an
          account.
        </T>
        <Field
          label="Account email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Message>{message}</Message>
        <Button
          busy={busy}
          disabled={!email.trim()}
          onPress={() => {
            setBusy(true);
            setMessage("");
            void supabase.auth
              .resetPasswordForEmail(email.trim(), {
                redirectTo: "hamidos://auth/reset",
              })
              .then(({ error }) =>
                setMessage(
                  error
                    ? error.message
                    : "Check your email and open the recovery link on this device.",
                ),
              )
              .finally(() => setBusy(false));
          }}
        >
          Send recovery link
        </Button>
      </Card>
    </Screen>
  );
}
