import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { db?: DB };

function getDb(): DB {
  if (globalForDb.db) return globalForDb.db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL (mira .env.example)");
  // prepare:false para que funcione también con poolers (Neon/Supabase en modo transacción)
  const cliente = postgres(url, { max: 5, prepare: false });
  globalForDb.db = drizzle(cliente, { schema });
  return globalForDb.db;
}

/** Conexión perezosa: no se abre hasta la primera consulta (así el build no necesita base de datos). */
export const db = new Proxy({} as DB, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});

export { schema };
