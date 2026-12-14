import { extract } from "../src/serverCue";
declare const files: Record<string, [string, string]>;
type Env = { GEMINI_API_KEY?: string; GEMINI_MODEL?: string };
export default {
  async fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/cue") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (!request.headers.get("content-type")?.startsWith("application/json"))
        return new Response(null, { status: 415 });
      if (Number(request.headers.get("content-length")) > 24000)
        return new Response(null, { status: 413 });
      const raw = await request.text();
      if (raw.length > 24000) return new Response(null, { status: 413 });
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        return new Response(null, { status: 400 });
      }
      const [status, result] = await extract(
        body,
        request.headers.get("cf-connecting-ip") || "unknown",
        env,
      );
      return Response.json(result, {
        status,
        headers: { "Cache-Control": "no-store" },
      });
    }
    const entry = files[path === "/" ? "/index.html" : path];
    if (!entry) return new Response("Not found", { status: 404 });
    const [type, data] = entry;
    const html = type === "text/html";
    const bytes = html
      ? atob(data).replace(
          "<!--cue-runtime-->",
          env.GEMINI_API_KEY ? '<meta name="cue-cloud" content="enabled">' : "",
        )
      : null;
    return new Response(
      Uint8Array.from(bytes ?? atob(data), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": type,
          "Cache-Control": html ? "no-store" : "public, max-age=3600",
        },
      },
    );
  },
};
