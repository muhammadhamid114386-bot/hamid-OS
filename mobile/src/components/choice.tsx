import { View, Pressable } from "react-native";
import { T, styles } from "./ui";
import { colors } from "../theme";
export function Choice<T extends string>({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={{ gap: 7 }}>
      <T style={styles.label}>{label}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {values.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: option === value }}
            onPress={() => onChange(option)}
            style={({ pressed }) => [
              {
                minHeight: 44,
                paddingHorizontal: 12,
                justifyContent: "center",
                borderRadius: 13,
                borderWidth: 1,
                borderColor: option === value ? colors.accent : colors.border,
                backgroundColor: option === value ? "#264b61" : "#112a3b",
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <T
              style={{
                fontSize: 12,
                color: option === value ? colors.bright : colors.secondary,
              }}
            >
              {option}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
