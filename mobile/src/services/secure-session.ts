import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const memory = new Map<string, string>();
let serial = Promise.resolve();
const sequence = <T>(fn: () => Promise<T>) => {
  const task = serial.then(fn, fn);
  serial = task.then(
    () => {},
    () => {},
  );
  return task;
};
function chunks(value: string) {
  const out: string[] = [];
  let part = "",
    bytes = 0;
  for (const char of value) {
    const point = char.codePointAt(0)!;
    const count =
      point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4;
    if (bytes + count > 1600) {
      out.push(part);
      part = "";
      bytes = 0;
    }
    part += char;
    bytes += count;
  }
  if (part) out.push(part);
  return out;
}
const safe = (key: string) => key.replace(/[^A-Za-z0-9_.-]/g, "_");
type Meta = { generation: string; count: number };
async function metadata(key: string): Promise<Meta | null> {
  const raw = await SecureStore.getItemAsync(key + ".meta", options);
  if (!raw) return null;
  const data = JSON.parse(raw);
  return typeof data.generation === "string" &&
    Number.isInteger(data.count) &&
    data.count >= 0 &&
    data.count < 100
    ? data
    : null;
}
export const secureSession = {
  getItem: (key: string) =>
    sequence(async () => {
      if (Platform.OS === "web") return memory.get(key) ?? null;
      const k = safe(key),
        meta = await metadata(k);
      if (!meta) return null;
      const parts = await Promise.all(
        Array.from({ length: meta.count }, (_, i) =>
          SecureStore.getItemAsync(`${k}.${meta.generation}.${i}`, options),
        ),
      );
      if (parts.some((p) => p === null)) return null;
      return parts.join("");
    }),
  setItem: (key: string, value: string) =>
    sequence(async () => {
      if (Platform.OS === "web") {
        memory.set(key, value);
        return;
      }
      const k = safe(key),
        old = await metadata(k),
        generation = Crypto.randomUUID(),
        parts = chunks(value);
      try {
        for (let i = 0; i < parts.length; i++)
          await SecureStore.setItemAsync(
            `${k}.${generation}.${i}`,
            parts[i],
            options,
          );
        await SecureStore.setItemAsync(
          k + ".meta",
          JSON.stringify({ generation, count: parts.length }),
          options,
        );
      } catch (error) {
        await Promise.all(
          parts.map((_, i) =>
            SecureStore.deleteItemAsync(`${k}.${generation}.${i}`, options),
          ),
        );
        throw error;
      }
      if (old)
        await Promise.all(
          Array.from({ length: old.count }, (_, i) =>
            SecureStore.deleteItemAsync(`${k}.${old.generation}.${i}`, options),
          ),
        );
    }),
  removeItem: (key: string) =>
    sequence(async () => {
      if (Platform.OS === "web") {
        memory.delete(key);
        return;
      }
      const k = safe(key),
        old = await metadata(k);
      await SecureStore.deleteItemAsync(k + ".meta", options);
      if (old)
        await Promise.all(
          Array.from({ length: old.count }, (_, i) =>
            SecureStore.deleteItemAsync(`${k}.${old.generation}.${i}`, options),
          ),
        );
    }),
};
export const AUTH_STORAGE_KEY = "hamid-os-mobile-auth-v1";
