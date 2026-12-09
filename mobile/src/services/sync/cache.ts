import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import type { WorkspaceData } from "@hamid/domain";
import type { QueuedMutation } from "./queue";
const keyName = (userId: string) => "hamid-db-key-" + userId;
export class EncryptedCache {
  private closing: Promise<void> | null = null;
  private constructor(
    public readonly userId: string,
    private db: SQLite.SQLiteDatabase,
  ) {}
  static async open(userId: string) {
    if (!/^[0-9a-f-]{36}$/i.test(userId)) throw Error("Invalid cache account.");
    let key = await SecureStore.getItemAsync(keyName(userId));
    if (!key) {
      const orphan = new File(
        SQLite.defaultDatabaseDirectory.startsWith("file:")
          ? SQLite.defaultDatabaseDirectory
          : "file://" + SQLite.defaultDatabaseDirectory,
        "hamid-" + userId + ".db",
      );
      if (orphan.exists)
        await SQLite.deleteDatabaseAsync("hamid-" + userId + ".db");
      key = Array.from(await Crypto.getRandomBytesAsync(32), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      await SecureStore.setItemAsync(keyName(userId), key, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid cache key.");
    const db = await SQLite.openDatabaseAsync("hamid-" + userId + ".db", {
      useNewConnection: true,
    });
    const cipher = await db.getFirstAsync<{ cipher_version: string }>(
      "PRAGMA cipher_version",
    );
    if (!cipher?.cipher_version) {
      await db.closeAsync();
      throw Error(
        "This build cannot encrypt offline data. Install the HAMID OS native development or preview build.",
      );
    }
    await db.execAsync(
      `PRAGMA key = "x'${key}'"; PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS operations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL);`,
    );
    return new EncryptedCache(userId, db);
  }
  async get<T>(key: string): Promise<T | null> {
    const row = await this.db.getFirstAsync<{ value: string }>(
      "SELECT value FROM cache WHERE key = ?",
      key,
    );
    return row ? JSON.parse(row.value) : null;
  }
  async set(key: string, value: unknown) {
    await this.db.runAsync(
      "INSERT INTO cache(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      key,
      JSON.stringify(value),
    );
  }
  async readSnapshot() {
    const data = await this.get<WorkspaceData>("workspace");
    if (data && data.identity?.userId !== this.userId)
      throw Error("Cached account mismatch.");
    return data;
  }
  async operations() {
    const rows = await this.db.getAllAsync<{ payload: string }>(
      "SELECT payload FROM operations WHERE user_id = ? ORDER BY created_at,id",
      this.userId,
    );
    return rows
      .map((row) => JSON.parse(row.payload) as QueuedMutation)
      .filter((op) => op.userId === this.userId);
  }
  async saveOperation(op: QueuedMutation) {
    if (op.userId !== this.userId) throw Error("Operation account mismatch.");
    await this.db.runAsync(
      "INSERT INTO operations(id,user_id,payload,created_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload",
      op.id,
      this.userId,
      JSON.stringify(op),
      op.createdAt,
    );
  }
  async deleteOperation(id: string) {
    await this.db.runAsync(
      "DELETE FROM operations WHERE id = ? AND user_id = ?",
      id,
      this.userId,
    );
  }
  async close() {
    this.closing ??= this.db.closeAsync();
    await this.closing;
  }
  async purge() {
    // Revoke the key even if a stale native handle delays file deletion.
    try {
      await SecureStore.deleteItemAsync(keyName(this.userId));
    } finally {
      await this.close().catch(() => {});
      await SQLite.deleteDatabaseAsync("hamid-" + this.userId + ".db");
    }
  }
}
