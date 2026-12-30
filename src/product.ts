import { fileURLToPath } from "node:url";
import type { Product } from "karobar-core/server";

export const product: Product = { webRoot: fileURLToPath(new URL("../dist", import.meta.url)) };
