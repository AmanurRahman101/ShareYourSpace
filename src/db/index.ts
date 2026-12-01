import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as schema from "./schema";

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
  libsqlClient?: ReturnType<typeof createClient>;
};

export const client =
  globalForDb.libsqlClient ??
  createClient({
    url: dbUrl,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });

globalForDb.libsqlClient = client;

export const db = drizzle(client, { schema });
