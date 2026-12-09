import { useState } from "react";
import { Modal, View, Pressable, ScrollView } from "react-native";
import { ChevronDown, Check } from "lucide-react-native";
import { T, Button, styles } from "./ui";
import { colors } from "../theme";
export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <T style={styles.label}>{label}</T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          label +
          ": " +
          (options.find((o) => o.value === value)?.label ?? "Choose")
        }
        onPress={() => setOpen(true)}
        style={[styles.input, styles.row]}
      >
        <T style={{ flex: 1 }}>
          {options.find((o) => o.value === value)?.label ?? "Choose…"}
        </T>
        <ChevronDown size={18} color={colors.accent} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#020c15b8",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: colors.card,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 22,
              maxHeight: "75%",
              gap: 14,
            }}
          >
            <T style={styles.title}>{label}</T>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: o.value === value }}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  style={{
                    minHeight: 50,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.separator,
                  }}
                >
                  <T style={{ flex: 1 }}>{o.label}</T>
                  {o.value === value && (
                    <Check size={18} color={colors.accent} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
            <Button secondary onPress={() => setOpen(false)}>
              Close
            </Button>
            <View style={{ height: 12 }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
