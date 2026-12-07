import test from "node:test";
import assert from "node:assert/strict";
import { businessFixture } from "./helpers/business";
import { validateBusinessFile } from "../src/lib/business/files";
test("Private file reservations bind immutable paths to real entities and ready evidence cannot be replaced", async () => {
  const { db, w, client, command, read } = await businessFixture();
  try {
    const id = crypto.randomUUID(),
      record = {
        id,
        entityType: "client",
        entityId: client,
        name: "receipt.txt",
        contentType: "text/plain",
        size: 4,
        sha256: "a".repeat(64),
      };
    await command({ action: "reserve_document", record });
    await assert.rejects(
      command({
        action: "reserve_document",
        record: {
          ...record,
          id: crypto.randomUUID(),
          entityId: crypto.randomUUID(),
        },
      }),
      /outside workspace/,
    );
    await assert.rejects(
      command({
        action: "reserve_document",
        record: { ...record, id: crypto.randomUUID(), name: "../receipt.txt" },
      }),
      /safe file/,
    );
    await assert.rejects(
      command({ action: "finish_document", id, state: "Ready" }),
      /Storage service/,
    );
    await db.exec(
      "reset role;create schema storage;create table storage.objects(bucket_id text,name text,metadata jsonb)",
    );
    await db.query(
      "insert into storage.objects values('hamid-business',$1,$2::jsonb)",
      [
        w + "/" + id + ".txt",
        JSON.stringify({ size: 4, mimetype: "text/plain" }),
      ],
    );
    await db.exec("set role authenticated");
    await command({ action: "finish_document", id, state: "Ready" });
    assert.equal((await read("documents", id)).rows[0].state, "Ready");
    await assert.rejects(
      command({ action: "finish_document", id, state: "Failed" }),
      /unavailable/,
    );
    await db.exec("reset role");
    await assert.rejects(
      db.query(
        "update public.client_documents set name='replaced.txt' where id=$1",
        [id],
      ),
      /cannot be replaced/,
    );
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from public.client_documents"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
test("Uploads reject mismatched bytes, scripts, unsupported types, oversize files and binary text", async () => {
  assert.equal(
    (
      await validateBusinessFile(
        Buffer.from("test"),
        "text/plain",
        "../../report.txt",
      )
    ).name,
    "_._report.txt",
  );
  await assert.rejects(
    validateBusinessFile(Buffer.from("<svg/>"), "image/png", "fake.png"),
  );
  await assert.rejects(
    validateBusinessFile(
      Buffer.from("%PDF-1.4 /JavaScript\n%%EOF"),
      "application/pdf",
      "active.pdf",
    ),
  );
  await assert.rejects(
    validateBusinessFile(Buffer.from([0, 1, 2]), "text/plain", "binary.txt"),
  );
  await assert.rejects(
    validateBusinessFile(Buffer.alloc(3145729), "text/plain", "big.txt"),
  );
  await assert.rejects(
    validateBusinessFile(Buffer.from("<html>"), "text/html", "page.html"),
  );
});
