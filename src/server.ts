import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "karobar-core/server";
import { config } from "./config.ts";

const webRoot = fileURLToPath(new URL("../dist", import.meta.url));
const { databaseUrl, host, port, secureCookies, trustProxy } = config();
const { app } = await createServer({ databaseUrl, secureCookies, trustProxy, ...(existsSync(webRoot) ? { webRoot } : {}) });

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void app.close());
await app.listen({ host, port });
