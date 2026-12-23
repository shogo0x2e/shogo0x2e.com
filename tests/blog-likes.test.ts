import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/likes/[slug].ts";

// In-memory D1 stub covering exactly the statements the handler issues.
class MockD1 {
  likes = new Map<string, number>();
  rate = new Map<string, { hits: number; expires_at: number }>();

  prepare(query: string) {
    const db = this;
    const stmt = {
      values: [] as unknown[],
      bind(...values: unknown[]) {
        stmt.values = values;
        return stmt;
      },
      async first<T>(_column?: string): Promise<T | null> {
        const q = query.replace(/\s+/g, " ");
        if (q.startsWith("SELECT count FROM blog_likes")) {
          const count = db.likes.get(stmt.values[0] as string);
          return (count === undefined ? null : { count }) as T;
        }
        if (q.includes("INSERT INTO blog_like_rate")) {
          const [bucket, delta, expiresAt] = stmt.values as [string, number, number];
          const row = db.rate.get(bucket) ?? { hits: 0, expires_at: expiresAt };
          row.hits += delta;
          row.expires_at = expiresAt;
          db.rate.set(bucket, row);
          return { hits: row.hits } as T;
        }
        if (q.includes("INSERT INTO blog_likes")) {
          const [slug, delta] = stmt.values as [string, number];
          const count = (db.likes.get(slug) ?? 0) + delta;
          db.likes.set(slug, count);
          return { count } as T;
        }
        throw new Error(`unsupported first(): ${q}`);
      },
      async run() {
        const q = query.replace(/\s+/g, " ");
        if (q.startsWith("DELETE FROM blog_like_rate")) {
          const cutoff = stmt.values[0] as number;
          for (const [key, row] of db.rate) {
            if (row.expires_at < cutoff) db.rate.delete(key);
          }
          return { success: true };
        }
        throw new Error(`unsupported run(): ${q}`);
      },
      async all() {
        return { success: true, results: [] };
      },
    };
    return stmt;
  }
}

type Opts = {
  env?: Record<string, unknown>;
  headers?: Record<string, string>;
  body?: string;
};

async function call(method: string, slug: string, opts: Opts = {}) {
  const request = new Request(`https://shogo0x2e.com/api/likes/${slug}`, {
    method,
    headers: opts.headers ?? {},
    body: opts.body,
  });
  const response = await onRequest({
    request,
    env: opts.env ?? {},
    params: { slug },
    waitUntil() {},
    async next() {
      return new Response("next", { status: 404 });
    },
    data: {},
  });
  return { response, json: (await response.clone().json()) as Record<string, unknown> };
}

const withDb = (db: MockD1) => ({ LIKES_DB: db });

describe("GET /api/likes/:slug", () => {
  it("returns 0 for a missing slug", async () => {
    const { response, json } = await call("GET", "no-such-post", { env: withDb(new MockD1()) });
    assert.equal(response.status, 200);
    assert.deepEqual(json, { slug: "no-such-post", count: 0, configured: true });
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  });

  it("returns the exact stored count", async () => {
    const db = new MockD1();
    db.likes.set("hello", 42);
    const { json } = await call("GET", "hello", { env: withDb(db) });
    assert.equal(json.count, 42);
  });

  it("degrades gracefully when LIKES_DB is unbound", async () => {
    const { response, json } = await call("GET", "hello", { env: {} });
    assert.equal(response.status, 200);
    assert.deepEqual(json, { slug: "hello", count: 0, configured: false });
  });

  it("rejects an invalid slug with 400", async () => {
    const { response } = await call("GET", "Bad_Slug!", { env: withDb(new MockD1()) });
    assert.equal(response.status, 400);
  });
});

describe("POST /api/likes/:slug", () => {
  it("increments by 1 by default and by a batched delta", async () => {
    const db = new MockD1();
    let r = await call("POST", "post-a", { env: withDb(db), headers: { "CF-Connecting-IP": "1.2.3.4" } });
    assert.deepEqual(r.json, { slug: "post-a", count: 1, configured: true });
    r = await call("POST", "post-a", {
      env: withDb(db),
      headers: { "CF-Connecting-IP": "1.2.3.4" },
      body: JSON.stringify({ delta: 7 }),
    });
    assert.equal(r.json.count, 8);
    const get = await call("GET", "post-a", { env: withDb(db) });
    assert.equal(get.json.count, 8);
  });

  it("shares the count across locales (same slug)", async () => {
    const db = new MockD1();
    await call("POST", "shared", { env: withDb(db), headers: { "CF-Connecting-IP": "9.9.9.9" }, body: '{"delta":3}' });
    const { json } = await call("GET", "shared", { env: withDb(db) });
    assert.equal(json.count, 3);
  });

  it("degrades gracefully when LIKES_DB is unbound", async () => {
    const { response, json } = await call("POST", "hello", { env: {}, body: '{"delta":5}' });
    assert.equal(response.status, 200);
    assert.deepEqual(json, { slug: "hello", count: 0, configured: false });
  });

  it("rejects invalid deltas with 400", async () => {
    const db = new MockD1();
    for (const delta of [0, -1, 11, 1.5, "abc"]) {
      const { response } = await call("POST", "post-a", {
        env: withDb(db),
        headers: { "CF-Connecting-IP": "1.2.3.4" },
        body: JSON.stringify({ delta }),
      });
      assert.equal(response.status, 400, `delta=${JSON.stringify(delta)}`);
    }
  });

  it("rejects an invalid slug with 400", async () => {
    const { response } = await call("POST", "-bad", { env: withDb(new MockD1()) });
    assert.equal(response.status, 400);
  });

  it("rejects a disallowed Origin with 403 and allows same-site origins", async () => {
    const db = new MockD1();
    const bad = await call("POST", "post-a", {
      env: withDb(db),
      headers: { Origin: "https://evil.example.com" },
    });
    assert.equal(bad.response.status, 403);

    for (const origin of [
      "https://shogo0x2e.com",
      "https://foo.shogo0x2e-com.pages.dev",
      "http://127.0.0.1:4321",
      "http://localhost:4321",
    ]) {
      const { response } = await call("POST", "post-a", {
        env: withDb(db),
        headers: { Origin: origin, "CF-Connecting-IP": "1.2.3.4" },
      });
      assert.equal(response.status, 200, origin);
    }
  });

  it("rejects other methods with 405", async () => {
    const { response } = await call("DELETE", "post-a", { env: withDb(new MockD1()) });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("Allow"), "GET, POST");
  });

  it("rate-limits after 120 likes per IP per slug per 10 minutes", async () => {
    const db = new MockD1();
    const headers = { "CF-Connecting-IP": "5.6.7.8" };
    for (let i = 0; i < 120; i++) {
      const { response } = await call("POST", "hot-post", { env: withDb(db), headers });
      assert.equal(response.status, 200, `click ${i + 1}`);
    }
    const { response, json } = await call("POST", "hot-post", { env: withDb(db), headers });
    assert.equal(response.status, 429);
    assert.ok(response.headers.get("Retry-After"));
    assert.equal(json.error, "rate limit exceeded");
    // A different slug has its own bucket.
    const other = await call("POST", "other-post", { env: withDb(db), headers });
    assert.equal(other.response.status, 200);
  });
});
