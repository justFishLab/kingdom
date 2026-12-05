import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import path from "node:path";
import { mkdirSync } from "node:fs";

// Satu instance per proses agar hot reload tidak membuka direktori yang sama dua kali.
const globalForDb = globalThis as typeof globalThis & { __regnantDb?: PGlite };
function createDb() {
  const dbPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.PGLITE_DIR || "data/regnant");
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const client = globalForDb.__regnantDb ?? new PGlite(dbPath);
  globalForDb.__regnantDb = client;
  return drizzle(client);
}

// Next.js mengimpor route saat build. Buka database hanya ketika handler benar-benar
// memakainya, agar proses build tidak berebut kunci dengan server yang sedang hidup.
let instance: ReturnType<typeof createDb> | undefined;
export const db = new Proxy({} as ReturnType<typeof createDb>, {
  get(_target, property) {
    const database = instance ??= createDb();
    const value = Reflect.get(database, property, database);
    return typeof value === "function" ? value.bind(database) : value;
  },
});
