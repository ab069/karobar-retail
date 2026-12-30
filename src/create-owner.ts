import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { connect, createOwner, migrate } from "karobar-core/server";
import { config } from "./config.ts";

const sql = connect(config().databaseUrl);
const input = createInterface({ input: stdin, output: stdout });
// Reading line by line, unlike question(), also works when the answers are piped in.
const lines = input[Symbol.asyncIterator]();
const ask = async (question: string) => {
  stdout.write(question);
  const { value, done } = await lines.next();
  if (done) throw new Error("Stopped before all the questions were answered.");
  return value;
};
try {
  await migrate(sql);
  const name = await ask("Owner's name: ");
  const code = await ask("Staff code to sign in with: ");
  // The PIN is visible while typing; run this where nobody is looking over your shoulder.
  const secret = await ask("PIN, at least 6 characters: ");
  await createOwner(sql, { name, code, secret });
  console.log(`Done. Sign in as "${code.trim().toLowerCase()}".`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  input.close();
  await sql.end();
}
