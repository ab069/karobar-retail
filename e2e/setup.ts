import { fileURLToPath } from "node:url";
import { connect, createOwner, createServer } from "karobar-core/server";
import startPostgres from "karobar-core/testing/postgres";

/** Serves the built app from a new, empty shop with one owner. */
export default async function setup() {
  const stopPostgres = await startPostgres();
  const url = new URL(process.env.TEST_DATABASE_URL!);
  const admin = connect(url.href);
  const name = `retail_${Date.now()}`;
  await admin.unsafe(`create database ${name}`);
  await admin.end();
  url.pathname = name;
  const { app, sql } = await createServer({
    databaseUrl: url.href, secureCookies: false, logger: false, webRoot: fileURLToPath(new URL("../dist", import.meta.url)),
  });
  await createOwner(sql, { code: "owner", name: "Ayesha", secret: "246810" });
  await app.listen({ port: 4310, host: "127.0.0.1" });
  return async () => {
    await app.close();
    await stopPostgres?.();
  };
}
