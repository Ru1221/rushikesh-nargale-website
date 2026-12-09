import { q } from "../db";
import { open, seal } from "./crypto";
import type { Found, Network } from "./providers";

export interface Account { id: number; provider: Network; external_id: string; name: string; expires_at: string | null; created_at: string }
export interface Post {
  id: number; body: string; media_url: string; media_kind: string; link_url: string; targets: number[]; status: string;
  scheduled_at: string | null; results: { account: number; name: string; ok: boolean; detail: string }[]; created_at: string;
}

export const accounts = () => q<Account>("select id, provider, external_id, name, expires_at, created_at from social_accounts order by provider, name");

export async function saveAccount(a: Found) {
  await q(
    `insert into social_accounts (provider, external_id, name, token, extra, expires_at) values ($1,$2,$3,$4,$5,$6)
     on conflict (provider, external_id) do update set name=excluded.name, token=excluded.token, extra=excluded.extra, expires_at=excluded.expires_at`,
    [a.network, a.externalId, a.name, seal(a.token), JSON.stringify(a.extra), a.expiresAt],
  );
}

export async function tokenOf(id: number) {
  const r = (await q<{ provider: Network; external_id: string; token: string }>("select provider, external_id, token from social_accounts where id=$1", [id]))[0];
  return r ? { network: r.provider, externalId: r.external_id, token: open(r.token) } : null;
}

export const posts = (statuses: string[] | null = null) => q<Post>(
  `select id, body, media_url, media_kind, link_url, targets, status, scheduled_at, results, created_at
   from social_posts where $1::text[] is null or status = any($1)
   order by coalesce(scheduled_at, created_at) desc, id desc limit 60`,
  [statuses],
);
