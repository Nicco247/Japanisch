// Stores learning progress per sync code so phone and PC share one state.
// The app itself lives on GitHub Pages, so this endpoint answers cross-origin requests from there.
import { getStore } from "@netlify/blobs";

const CORS = {
  "access-control-allow-origin": "https://nicco247.github.io",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-headers": "content-type",
};
const reply = (body, status = 200, extra = {}) => new Response(body, { status, headers: { ...CORS, ...extra } });

export default async (req) => {
  if (req.method === "OPTIONS") return reply(null, 204);
  const code = new URL(req.url).searchParams.get("code") || "";
  if (!/^[a-z0-9]{8}$/.test(code)) return reply("bad code", 400);
  const store = getStore("progress");

  if (req.method === "GET") {
    const data = await store.get(code);
    return reply(data ?? "null", 200, { "content-type": "application/json" });
  }
  if (req.method === "PUT") {
    const body = await req.text();
    if (body.length > 200000) return reply("too large", 413);
    try { JSON.parse(body); } catch { return reply("bad json", 400); }
    await store.set(code, body);
    return reply("ok");
  }
  return reply("method not allowed", 405);
};

export const config = { path: "/api/sync" };
