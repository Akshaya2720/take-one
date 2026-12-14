import { existsSync } from "node:fs";
if (existsSync(".openai/hosting.json") && !process.env.VERCEL)
  await import("./worker.mjs");
