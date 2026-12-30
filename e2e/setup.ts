import { serveForBrowser } from "karobar-core/testing";
import { product } from "../src/product.ts";

/** One shop for each spec file, so the files can run at the same time. */
export default async function setup() {
  const stops: (() => Promise<void>)[] = [];
  for (const port of [4310, 4311]) stops.push(await serveForBrowser(product, { code: "owner", name: "Ayesha" }, port));
  return async () => { for (const stop of stops.toReversed()) await stop(); };
}
