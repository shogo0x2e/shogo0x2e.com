/** Minimal, self-contained Cloudflare Pages / D1 types.
 *  Deliberately avoids `@cloudflare/workers-types` so `astro check`
 *  stays dependency-free. Covers only the API surface used by
 *  `functions/api/likes/[slug].ts`. */

export interface D1Result<T = unknown> {
  success: boolean;
  results?: T[];
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  run(): Promise<D1Result>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface Env {
  LIKES_DB?: D1Database;
}

export interface PagesContext<E = Env> {
  request: Request;
  env: E;
  params: Record<string, string | string[] | undefined>;
  waitUntil(promise: Promise<unknown>): void;
  next(): Promise<Response>;
  data: Record<string, unknown>;
}

export type PagesFunction<E = Env> = (
  context: PagesContext<E>,
) => Promise<Response> | Response;
