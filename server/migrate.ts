import pg from "pg";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Forward-only, transactional SQL migrations; do not edit previously applied files.
export async function migrate(connectionString: string) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(1602398219)");
      await client.query("CREATE TABLE IF NOT EXISTS synq_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
      const directory = fileURLToPath(new URL("../migrations/", import.meta.url));
      const names = (await readdir(directory)).filter(name => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();
      const applied = await client.query<{ name: string; checksum: string }>("SELECT name, checksum FROM synq_migrations");
      const previous = new Map(applied.rows.map(row => [row.name, row.checksum]));
      for (const name of previous.keys()) if (!names.includes(name)) throw new Error("Applied migration missing: " + name);
      for (const name of names) {
        const body = await readFile(join(directory, name), "utf8");
        const checksum = createHash("sha256").update(body).digest("hex");
        if (previous.has(name)) {
          if (previous.get(name) !== checksum) throw new Error("Applied migration changed: " + name);
          continue;
        }
        await client.query(body);
        await client.query("INSERT INTO synq_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exitCode = 1;
  } else {
    migrate(url).then(() => console.log("Synq migrations applied")).catch(() => {
      console.error("Migration failed. Verify database access and migration history; use an empty database for initial setup.");
      process.exitCode = 1;
    });
  }
}
