import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as schema from "./schema";
import { ensureSchema } from "./migrate";

function resolveLocalDbUrl(): string {
  const dataDir = path.join(process.cwd(), "data");
  const bundledDb = path.join(dataDir, "shareyourspace.db");

  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const probe = path.join(dataDir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return `file:${bundledDb.replace(/\\/g, "/")}`;
  } catch {
    // Serverless runtime (e.g., Vercel /var/task) is read-only; seed into writable tmpdir.
    const tmpDb = path.join(os.tmpdir() || "/tmp", "shareyourspace.db");
    if (fs.existsSync(bundledDb) && !fs.existsSync(tmpDb)) {
      fs.copyFileSync(bundledDb, tmpDb);
    }
    return `file:${tmpDb.replace(/\\/g, "/")}`;
  }
}

const dbUrl = process.env.DATABASE_URL || resolveLocalDbUrl();

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client;
  schemaReadyPromise?: Promise<void> | null;
};

const rawClient: Client =
  globalForDb.libsqlClient ??
  createClient({
    url: dbUrl,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });

globalForDb.libsqlClient = rawClient;

export function ensureDbReady(): Promise<void> {
  if (!globalForDb.schemaReadyPromise) {
    globalForDb.schemaReadyPromise = ensureSchema(rawClient).catch((err) => {
      globalForDb.schemaReadyPromise = null;
      throw err;
    });
  }
  return globalForDb.schemaReadyPromise;
}

const GUARDED_METHODS = new Set([
  "execute",
  "batch",
  "migrate",
  "transaction",
  "executeMultiple",
  "sync",
]);

export const client: Client = new Proxy(rawClient, {
  get(target, prop, receiver) {
    const value = Reflect.get(target, prop, receiver);
    if (typeof prop === "string" && GUARDED_METHODS.has(prop) && typeof value === "function") {
      return async (...args: unknown[]) => {
        await ensureDbReady();
        return (value as (...a: unknown[]) => unknown).apply(target, args);
      };
    }
    if (typeof value === "function") {
      return value.bind(target);
    }
    return value;
  },
});

export const db = drizzle(client, { schema });
