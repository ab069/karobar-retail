import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { urdu as shared } from "karobar-core/ui";
import { urdu } from "../src/web/urdu.ts";

test("every phrase in this app has Urdu", () => {
  const source = ["items", "main", "sell"].map((f) => readFileSync(`src/web/${f}.tsx`, "utf8")).join("\n");
  const phrases = new Set<string>();
  for (const [, call] of source.matchAll(/\bt\(((?:[^()"]|"[^"]*")*)/g)) {
    for (const [, text] of call!.matchAll(/"([^"]+)"/g)) if (text !== "items.write") phrases.add(text!);
  }
  for (const [, text] of source.matchAll(/(?:new Error\(|label: |\? |: )"([A-Z][^"]+)"/g)) phrases.add(text!);
  expect(phrases.size).toBeGreaterThan(50);
  expect([...phrases].filter((p) => !urdu[p] && !shared[p])).toEqual([]);
});
