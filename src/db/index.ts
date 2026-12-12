import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

type Database = ReturnType<typeof drizzle>;

const globalForDb = globalThis as typeof globalThis & {
  __lbmPostgresqlPool?: Pool;
  __lbmDrizzleDatabase?: Database;
};

function getPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL belum dikonfigurasi. Tambahkan connection string PostgreSQL pada environment aplikasi.",
    );
  }

  if (!globalForDb.__lbmPostgresqlPool) {
    globalForDb.__lbmPostgresqlPool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  return globalForDb.__lbmPostgresqlPool;
}

function getDatabase(): Database {
  if (!globalForDb.__lbmDrizzleDatabase) {
    globalForDb.__lbmDrizzleDatabase = drizzle(getPool());
  }
  return globalForDb.__lbmDrizzleDatabase;
}

// Lazily initialize PostgreSQL when a request actually uses the database.
// This keeps Next.js build-time module evaluation independent of production secrets.
export const pool = new Proxy({} as Pool, {
  get(_target, property) {
    const instance = getPool();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const db = new Proxy({} as Database, {
  get(_target, property) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
