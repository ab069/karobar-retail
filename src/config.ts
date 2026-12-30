/** Reads the environment. Safe choices are the default; anything weaker has to be asked for by name. */
export function config(env = process.env) {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Set DATABASE_URL, for example postgres://karobar:password@localhost:5432/karobar");
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("PORT must be a number from 1 to 65535");
  return {
    databaseUrl,
    port,
    host: env.HOST ?? "127.0.0.1",
    secureCookies: env.ALLOW_HTTP !== "1",
    trustProxy: env.TRUST_PROXY === "1",
  };
}
