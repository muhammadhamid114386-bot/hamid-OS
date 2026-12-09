import { useState } from "react";
import { View, Pressable } from "react-native";
import { router } from "expo-router";
import {
  Screen,
  Card,
  T,
  Button,
  Field,
  Message,
  styles,
} from "../components/ui";
import { HamidBrandHeader } from "../components/home";
import { useWorkspace } from "../stores/workspace";
import { colors, fonts } from "../theme";
export default function Login() {
  const { signIn, error: sessionError } = useWorkspace();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign in failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen noBack>
      <View style={{ marginTop: 25, marginBottom: 35 }}>
        <HamidBrandHeader name="H" unread={0} />
      </View>
      <T style={{ fontSize: 31, fontFamily: fonts.light }}>
        A clear space{"\n"}for your next move.
      </T>
      <T style={styles.caption}>Sign in to your private HAMID OS workspace.</T>
      <Card>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={() => void submit()}
        />
        <Message error>{error || sessionError}</Message>
        <Button
          onPress={() => void submit()}
          busy={busy}
          disabled={!email.trim() || !password}
        >
          Sign in
        </Button>
        <Pressable
          onPress={() => router.push("/auth/forgot")}
          accessibilityRole="button"
          style={{
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <T style={{ color: colors.accent }}>Forgot password?</T>
        </Pressable>
      </Card>
      <T style={styles.caption}>
        Your session is protected by the device keychain. This is a private app;
        public signup is disabled.
      </T>
    </Screen>
  );
}
