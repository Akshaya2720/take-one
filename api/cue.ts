import { extract } from "../src/serverCue.js";
import type { IncomingMessage, ServerResponse } from "node:http";
export default async function handler(
  req: IncomingMessage & { body: unknown },
  res: ServerResponse,
) {
  function reply(status: number, value: unknown) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(value));
  }
  if (req.method !== "POST") return reply(405, {});
  const [status, value] = await extract(
    req.body,
    String(req.headers["x-real-ip"] || req.socket.remoteAddress),
    {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
    },
  );
  reply(status, value);
}
