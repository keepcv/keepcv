import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, it } from "vitest";
import {
  adoptLegacyMigration,
  MigrationHistoryError,
  verifyMigrationHistory,
} from "./migration-history.js";
import { MIGRATIONS_FOLDER } from "./store.js";

it("refuses untracked data and adopts only the complete legacy schema", async () => {
  const client = new PGlite();
  const receipts = await readFile(
    new URL("../migrations/legacy-history.json", import.meta.url),
    "utf8",
  );
  const verify = () => verifyMigrationHistory((query) => client.query(query), MIGRATIONS_FOLDER);
  const adopt = () =>
    client.transaction(async (tx) => {
      await adoptLegacyMigration(
        (query) => tx.query(query),
        (hash, timestamp) =>
          tx.query("INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)", [
            hash,
            timestamp,
          ]),
        MIGRATIONS_FOLDER,
      );
    });
  try {
    await client.exec("CREATE TABLE unrelated (id integer)");
    await expect(verify()).rejects.toThrow(MigrationHistoryError);
    await client.exec("DROP TABLE unrelated");
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
    await client.exec(`
      INSERT INTO public.owner (id) VALUES ('2e45da35-4117-45f5-8215-6df79a555a10');
      DELETE FROM drizzle.__drizzle_migrations;
    `);
    await client.query(
      `INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
      SELECT hash, created_at FROM jsonb_to_recordset($1::jsonb) AS receipts(hash text, created_at bigint)`,
      [receipts],
    );
    await expect(verify()).rejects.toThrow(MigrationHistoryError);
    await client.exec("ALTER TABLE public.owner ADD COLUMN drift text");
    await expect(adopt()).rejects.toThrow(MigrationHistoryError);
    expect((await client.query("SELECT hash FROM drizzle.__drizzle_migrations")).rows).toHaveLength(
      19,
    );
    await client.exec("ALTER TABLE public.owner DROP COLUMN drift");
    await adopt();
    await verify();
    expect((await client.query("SELECT hash FROM drizzle.__drizzle_migrations")).rows).toHaveLength(
      1,
    );
    expect((await client.query("SELECT id FROM public.owner")).rows).toEqual([
      { id: "2e45da35-4117-45f5-8215-6df79a555a10" },
    ]);
  } finally {
    await client.close();
  }
}, 45_000);
