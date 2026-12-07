import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

type MigrationJournal = {
  entries: Array<{ tag: string; when: number }>;
};

const migrationTags = [
  "0015_greedy_yellow_claw",
  "0016_lovely_speed_demon",
] as const;
const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../../drizzle");

const expectedColumns = [
  ["reviews", "id", "uuid", "NO"],
  ["reviews", "booking_id", "uuid", "NO"],
  ["reviews", "vehicle_id", "uuid", "NO"],
  ["reviews", "dealer_profile_id", "uuid", "NO"],
  ["reviews", "customer_id", "uuid", "NO"],
  ["reviews", "rating", "int4", "NO"],
  ["reviews", "comment", "text", "NO"],
  ["reviews", "dealer_response", "text", "YES"],
  ["reviews", "dealer_responded_at", "timestamptz", "YES"],
  ["reviews", "created_at", "timestamptz", "NO"],
  ["reviews", "updated_at", "timestamptz", "NO"],
  ["bookings", "is_self_driving", "bool", "NO"],
  ["bookings", "driver_name", "text", "YES"],
  ["bookings", "driver_email", "text", "YES"],
  ["bookings", "driver_phone", "text", "YES"],
  ["bookings", "driver_license_number", "text", "YES"],
  ["bookings", "driver_license_expiry", "date", "YES"],
  ["bookings", "driver_license_front_url", "text", "YES"],
  ["bookings", "driver_license_back_url", "text", "YES"],
  ["users", "license_number", "text", "YES"],
  ["users", "license_expiry_date", "date", "YES"],
  ["users", "license_front_url", "text", "YES"],
  ["users", "license_back_url", "text", "YES"],
  ["users", "license_verified", "bool", "NO"],
  ["users", "license_review_status", "driver_license_review_status", "NO"],
  ["users", "license_review_note", "text", "YES"],
  ["users", "license_reviewed_at", "timestamptz", "YES"],
  ["users", "license_reviewed_by_id", "uuid", "YES"],
] as const;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function loadTargetMigrations() {
  const journal = JSON.parse(
    await readFile(resolve(migrationsDirectory, "meta/_journal.json"), "utf8"),
  ) as MigrationJournal;

  return Promise.all(
    migrationTags.map(async (tag) => {
      const entry = journal.entries.find((candidate) => candidate.tag === tag);
      assert(entry, `Migration ${tag} is missing from the Drizzle journal.`);
      const sql = await readFile(resolve(migrationsDirectory, `${tag}.sql`), "utf8");
      return {
        tag,
        createdAt: entry.when,
        hash: createHash("sha256").update(sql).digest("hex"),
      };
    }),
  );
}

async function reconcileExistingMigrations() {
  const connectionString = process.env.DATABASE_URL;
  assert(connectionString, "DATABASE_URL is required.");

  const migrations = await loadTargetMigrations();
  const pool = new pg.Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('drivenow-migration-reconciliation'))");

    const tableState = await client.query<{ reviews_table: string | null; migration_table: string | null }>(`
      SELECT
        to_regclass('public.reviews') AS reviews_table,
        to_regclass('drizzle.__drizzle_migrations') AS migration_table
    `);
    assert(tableState.rows[0]?.reviews_table, "The reviews table is missing; refusing to reconcile migrations.");
    assert(tableState.rows[0]?.migration_table, "Drizzle migration history is missing; refusing to reconcile migrations.");

    const columnState = await client.query<{
      table_name: string;
      column_name: string;
      udt_name: string;
      is_nullable: "YES" | "NO";
      column_default: string | null;
    }>(
      `SELECT table_name, column_name, udt_name, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = ANY($1::text[])`,
      [["reviews", "bookings", "users"]],
    );
    const columns = new Map(
      columnState.rows.map((column) => [`${column.table_name}.${column.column_name}`, column]),
    );
    for (const [table, column, type, nullable] of expectedColumns) {
      const actual = columns.get(`${table}.${column}`);
      assert(
        actual?.udt_name === type && actual.is_nullable === nullable,
        `Expected ${table}.${column} to be ${type} and nullable=${nullable}; refusing to mark migrations applied.`,
      );
    }

    for (const [table, column, expectedDefault] of [
      ["bookings", "is_self_driving", "true"],
      ["users", "license_verified", "false"],
      ["users", "license_review_status", "not_submitted"],
    ] as const) {
      const actualDefault = columns.get(`${table}.${column}`)?.column_default?.toLowerCase() ?? "";
      assert(
        actualDefault.includes(expectedDefault),
        `Expected ${table}.${column} to default to ${expectedDefault}; refusing to mark migrations applied.`,
      );
    }

    const reviewConstraints = await client.query<{ foreign_keys: number; booking_unique: boolean }>(`
      SELECT
        (SELECT count(*)::int FROM pg_constraint
         WHERE conrelid = 'public.reviews'::regclass AND contype = 'f'
        ) AS foreign_keys,
        EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conrelid = 'public.reviews'::regclass
            AND conname = 'reviews_booking_id_unique'
            AND contype = 'u'
        ) AS booking_unique
    `);
    assert(
      reviewConstraints.rows[0]?.foreign_keys === 4 && reviewConstraints.rows[0]?.booking_unique,
      "The reviews table is missing expected foreign keys or its booking uniqueness constraint.",
    );

    const enumState = await client.query<{ values: string | null }>(`
      SELECT string_agg(enumlabel, ',' ORDER BY enumsortorder) AS values
      FROM pg_enum
      WHERE enumtypid = to_regtype('public.driver_license_review_status')
    `);
    assert(
      enumState.rows[0]?.values === "not_submitted,pending,verified,rejected",
      "The driver_license_review_status enum is missing or differs from the migration.",
    );

    const migrationRows = await client.query<{ hash: string; created_at: string }>(
      `SELECT hash, created_at
       FROM drizzle.__drizzle_migrations
       WHERE created_at = ANY($1::bigint[])`,
      [migrations.map((migration) => migration.createdAt)],
    );
    for (const row of migrationRows.rows) {
      const expected = migrations.find((migration) => migration.createdAt === Number(row.created_at));
      assert(expected?.hash === row.hash, `Migration history conflicts at timestamp ${row.created_at}.`);
    }

    const latestMigration = await client.query<{ created_at: string | null }>(
      "SELECT max(created_at)::text AS created_at FROM drizzle.__drizzle_migrations",
    );
    const latestCreatedAt = Number(latestMigration.rows[0]?.created_at ?? 0);
    const allTargetMigrationsRecorded = migrations.every((migration) =>
      migrationRows.rows.some((row) =>
        Number(row.created_at) === migration.createdAt && row.hash === migration.hash,
      ),
    );
    assert(
      latestCreatedAt <= migrations[migrations.length - 1]!.createdAt || allTargetMigrationsRecorded,
      "A later migration is recorded without these migrations; refusing to change migration history.",
    );

    const reviewerForeignKey = await client.query<{ exists: boolean }>(`
      SELECT EXISTS (
        SELECT 1
        FROM pg_constraint AS constraint_row
        WHERE constraint_row.contype = 'f'
          AND constraint_row.conrelid = 'public.users'::regclass
          AND constraint_row.confrelid = 'public.users'::regclass
          AND constraint_row.conkey = ARRAY[(
            SELECT attnum FROM pg_attribute
            WHERE attrelid = 'public.users'::regclass
              AND attname = 'license_reviewed_by_id'
          )]::smallint[]
          AND constraint_row.confkey = ARRAY[(
            SELECT attnum FROM pg_attribute
            WHERE attrelid = 'public.users'::regclass AND attname = 'id'
          )]::smallint[]
          AND constraint_row.confdeltype = 'n'
      ) AS exists
    `);
    if (!reviewerForeignKey.rows[0]?.exists) {
      await client.query(`
        ALTER TABLE public.users
        ADD CONSTRAINT users_license_reviewed_by_id_users_id_fk
        FOREIGN KEY (license_reviewed_by_id) REFERENCES public.users(id) ON DELETE SET NULL
      `);
    }

    for (const migration of migrations) {
      if (!migrationRows.rows.some((row) => Number(row.created_at) === migration.createdAt)) {
        await client.query(
          "INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)",
          [migration.hash, migration.createdAt],
        );
      }
    }

    await client.query("COMMIT");
    console.log("Existing schema validated; missing reviewer foreign key and migration records reconciled.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

reconcileExistingMigrations().catch((error: unknown) => {
  console.error("Migration reconciliation failed:", error);
  process.exitCode = 1;
});
