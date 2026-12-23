import type { Env, PagesFunction } from "../../env";

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,127}$/;
const WINDOW_SECONDS = 600;
const RATE_LIMIT = 120;
const MAX_DELTA = 10;

function json(
  body: Record<string, unknown>,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function error(status: number, message: string, extraHeaders: Record<string, string> = {}): Response {
  return json({ error: message }, status, extraHeaders);
}

function isAllowedOrigin(origin: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol === "https:" && url.hostname === "shogo0x2e.com") return true;
  if (
    url.protocol === "https:" &&
    url.hostname.endsWith(".shogo0x2e-com.pages.dev") &&
    url.hostname.length > ".shogo0x2e-com.pages.dev".length
  ) {
    return true;
  }
  if (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  ) {
    return true;
  }
  return false;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const handler: PagesFunction = async ({ request, env, params }) => {
  const rawSlug = params.slug;
  const slug = Array.isArray(rawSlug) ? rawSlug.join("/") : rawSlug;
  if (!slug || !SLUG_PATTERN.test(slug)) {
    return error(400, "invalid slug");
  }

  if (request.method === "GET") {
    if (!env.LIKES_DB) {
      return json({ slug, count: 0, configured: false }, 200);
    }
    const row = await env.LIKES_DB
      .prepare("SELECT count FROM blog_likes WHERE slug = ?1")
      .bind(slug)
      .first<{ count: number }>();
    return json({ slug, count: row?.count ?? 0, configured: true }, 200);
  }

  if (request.method !== "POST") {
    return error(405, "method not allowed", { Allow: "GET, POST" });
  }

  const origin = request.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) {
    return error(403, "forbidden origin");
  }

  let delta = 1;
  const text = await request.text();
  if (text.trim() !== "") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return error(400, "invalid JSON body");
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return error(400, "invalid body");
    }
    const candidate = (parsed as Record<string, unknown>).delta;
    if (candidate !== undefined) {
      if (
        typeof candidate !== "number" ||
        !Number.isFinite(candidate) ||
        !Number.isInteger(candidate) ||
        candidate < 1 ||
        candidate > MAX_DELTA
      ) {
        return error(400, "invalid delta");
      }
      delta = candidate;
    }
  }

  if (!env.LIKES_DB) {
    return json({ slug, count: 0, configured: false }, 200);
  }

  // Anti-bot rate guard: hashed IP + slug + 10-minute window, no raw IP stored.
  const ip =
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "unknown";
  const nowSec = Math.floor(Date.now() / 1000);
  const windowIndex = Math.floor(nowSec / WINDOW_SECONDS);
  const expiresAt = (windowIndex + 1) * WINDOW_SECONDS;
  const bucket = (await sha256Hex(`${ip}:${slug}:${windowIndex}`)).slice(0, 32);

  try {
    await env.LIKES_DB
      .prepare("DELETE FROM blog_like_rate WHERE expires_at < ?1")
      .bind(nowSec)
      .run();
  } catch {
    // Opportunistic prune only; never block a like on cleanup failure.
  }

  const rateRow = await env.LIKES_DB
    .prepare(
      `INSERT INTO blog_like_rate (bucket, hits, expires_at)
       VALUES (?1, ?2, ?3)
       ON CONFLICT(bucket) DO UPDATE SET
         hits = hits + excluded.hits,
         expires_at = excluded.expires_at
       RETURNING hits`,
    )
    .bind(bucket, delta, expiresAt)
    .first<{ hits: number }>();
  if ((rateRow?.hits ?? 0) > RATE_LIMIT) {
    return error(429, "rate limit exceeded", {
      "Retry-After": String(Math.max(1, expiresAt - nowSec)),
    });
  }

  const row = await env.LIKES_DB
    .prepare(
      `INSERT INTO blog_likes (slug, count, updated_at)
       VALUES (?1, ?2, datetime('now'))
       ON CONFLICT(slug) DO UPDATE SET
         count = count + excluded.count,
         updated_at = datetime('now')
       RETURNING count`,
    )
    .bind(slug, delta)
    .first<{ count: number }>();

  return json({ slug, count: row?.count ?? 0, configured: true }, 200);
};

export const onRequest: PagesFunction = handler;
export const onRequestGet: PagesFunction = handler;
export const onRequestPost: PagesFunction = handler;
export default handler;
