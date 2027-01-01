import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";

export class MigrationHistoryError extends Error {
  constructor() {
    super(
      "This database does not have a recognized KeepCV migration history. See the database upgrade guide.",
    );
    this.name = "MigrationHistoryError";
  }
}

type Query = <Row extends Record<string, unknown>>(query: string) => Promise<{ rows: Row[] }>;

type Receipt = { hash: string; created_at: string };

const catalog = `
  WITH relations AS (
    SELECT c.*
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'S', 'v', 'm', 'f')
  ), functions AS (
    SELECT p.*
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
  )
  SELECT jsonb_build_object(
    'relations', (SELECT jsonb_agg(jsonb_build_array(relname, relkind, relrowsecurity, relforcerowsecurity)
      ORDER BY relname) FROM relations),
    'columns', (SELECT jsonb_agg(jsonb_build_array(c.relname, a.attname,
      format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated,
      pg_get_expr(d.adbin, d.adrelid)) ORDER BY c.relname, a.attname)
      FROM pg_attribute a JOIN relations c ON c.oid = a.attrelid
      LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
      WHERE a.attnum > 0 AND NOT a.attisdropped),
    'constraints', (SELECT jsonb_agg(jsonb_build_array(k.conname, pg_get_constraintdef(k.oid),
      k.convalidated) ORDER BY c.relname, k.conname)
      FROM pg_constraint k LEFT JOIN relations c ON c.oid = k.conrelid
      WHERE (c.oid IS NOT NULL AND k.contype <> 'n') OR k.contypid = to_regtype('public.partial_date')),
    'indexes', (SELECT jsonb_agg(indexdef ORDER BY indexname)
      FROM pg_indexes WHERE schemaname = 'public'),
    'triggers', (SELECT jsonb_agg(jsonb_build_array(pg_get_triggerdef(t.oid), t.tgenabled)
      ORDER BY c.relname, t.tgname) FROM pg_trigger t
      JOIN relations c ON c.oid = t.tgrelid JOIN functions p ON p.oid = t.tgfoid
      WHERE NOT t.tgisinternal),
    'functions', (SELECT jsonb_agg(pg_get_functiondef(oid)
      ORDER BY proname, pg_get_function_identity_arguments(oid)) FROM functions),
    'policies', (SELECT jsonb_agg(to_jsonb(p) ORDER BY tablename, policyname)
      FROM pg_policies p WHERE schemaname = 'public')
  )::text AS definition
`;

async function equivalentToBaseline(query: Query, sql: string[]): Promise<boolean> {
  const reference = new PGlite();
  try {
    await reference.exec(sql.join("\n"));
    const expected = await reference.query<{ definition: string }>(catalog);
    const actual = await query<{ definition: string }>(catalog);
    return expected.rows[0]?.definition === actual.rows[0]?.definition;
  } finally {
    await reference.close();
  }
}

export async function verifyMigrationHistory(
  query: Query,
  migrationsFolder: string,
): Promise<void> {
  const {
    rows: [state],
  } = await query<{ ledger: boolean; populated: boolean }>(`
    SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AS ledger,
      EXISTS (
        SELECT FROM pg_catalog.pg_class c
        JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'S', 'v', 'm', 'f')
      ) OR EXISTS (
        SELECT FROM pg_catalog.pg_type t
        JOIN pg_catalog.pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public'
      ) OR EXISTS (
        SELECT FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
      ) AS populated
  `);
  if (state === undefined) throw new MigrationHistoryError();
  const applied = state.ledger
    ? (
        await query<Receipt>(`
        SELECT hash, created_at::text FROM drizzle.__drizzle_migrations ORDER BY created_at
      `)
      ).rows
    : [];
  if (applied.length === 0) {
    if (state.populated) throw new MigrationHistoryError();
    return;
  }
  const migrations = readMigrationFiles({ migrationsFolder });
  if (
    !state.populated ||
    applied.some(({ hash, created_at }, index) => {
      const expected = migrations[index];
      return (
        expected === undefined ||
        expected.hash !== hash ||
        String(expected.folderMillis) !== created_at
      );
    })
  ) {
    throw new MigrationHistoryError();
  }
}

export async function adoptLegacyMigration(
  query: Query,
  recordBaseline: (hash: string, timestamp: number) => Promise<unknown>,
  migrationsFolder: string,
): Promise<void> {
  const expected = JSON.parse(
    readFileSync(join(migrationsFolder, "legacy-history.json"), "utf8"),
  ) as Receipt[];
  const { rows } = await query<Receipt>(
    "SELECT hash, created_at::text FROM drizzle.__drizzle_migrations ORDER BY created_at",
  );
  const baseline = readMigrationFiles({ migrationsFolder })[0];
  if (
    baseline === undefined ||
    rows.length !== expected.length ||
    rows.some((entry, index) => {
      const known = expected[index];
      return entry.hash !== known?.hash || entry.created_at !== known.created_at;
    }) ||
    !(await equivalentToBaseline(query, baseline.sql))
  ) {
    throw new MigrationHistoryError();
  }
  await query("DELETE FROM drizzle.__drizzle_migrations");
  await recordBaseline(baseline.hash, baseline.folderMillis);
}
