import { absUrl } from "../helpers";

/**
 * LinkedIn, Facebook Pages and Instagram through their official APIs.
 * SOCIAL_DRY_RUN=1 replaces every call with a harmless pretend one, for testing.
 */
export type Provider = "linkedin" | "facebook";
export type Network = "linkedin" | "facebook" | "instagram";
export const dryRun = () => process.env.SOCIAL_DRY_RUN === "1";
const env = (n: string) => process.env[n] || "";
const GRAPH = "https://graph.facebook.com/v21.0";

export const configured = (p: Provider) => (p === "linkedin" ? !!(env("LINKEDIN_CLIENT_ID") && env("LINKEDIN_CLIENT_SECRET")) : !!(env("META_APP_ID") && env("META_APP_SECRET")));
export const redirectUri = (p: Provider) => absUrl(`/api/social/callback/${p}`);

export function authorizeUrl(p: Provider, state: string) {
  if (p === "linkedin") {
    const u = new URL("https://www.linkedin.com/oauth/v2/authorization");
    u.search = new URLSearchParams({ response_type: "code", client_id: env("LINKEDIN_CLIENT_ID"), redirect_uri: redirectUri(p), state, scope: "openid profile w_member_social" }).toString();
    return u.toString();
  }
  const u = new URL("https://www.facebook.com/v21.0/dialog/oauth");
  u.search = new URLSearchParams({
    client_id: env("META_APP_ID"), redirect_uri: redirectUri(p), state,
    scope: "pages_show_list,pages_manage_posts,pages_read_engagement,instagram_basic,instagram_content_publish,business_management,read_insights,instagram_manage_insights,instagram_manage_comments",
  }).toString();
  return u.toString();
}

export interface Found { network: Network; externalId: string; name: string; token: string; extra: Record<string, unknown>; expiresAt: Date | null }

async function api(res: Response, what: string) {
  const text = await res.text();
  let body: any = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!res.ok || body.error) {
    const e = body.error;
    const why = (typeof e === "string" ? e : e?.message) || body.message || body.error_description || text.slice(0, 200) || res.statusText;
    throw new Error(`${what}: ${why}`);
  }
  return { body, headers: res.headers };
}

/** Turns the code from the consent screen into stored accounts (a LinkedIn profile, or Facebook Pages with their Instagram). */
export async function exchange(p: Provider, code: string): Promise<Found[]> {
  if (p === "linkedin") {
    const t = (await api(await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(p), client_id: env("LINKEDIN_CLIENT_ID"), client_secret: env("LINKEDIN_CLIENT_SECRET") }),
    }), "LinkedIn token")).body;
    const me = (await api(await fetch("https://api.linkedin.com/v2/userinfo", { headers: { Authorization: `Bearer ${t.access_token}` } }), "LinkedIn profile")).body;
    return [{ network: "linkedin", externalId: me.sub, name: me.name || "LinkedIn profile", token: t.access_token, extra: {}, expiresAt: new Date(Date.now() + (Number(t.expires_in) || 5_184_000) * 1000) }];
  }
  const short = (await api(await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: env("META_APP_ID"), client_secret: env("META_APP_SECRET"), redirect_uri: redirectUri(p), code })}`), "Facebook token")).body;
  const long = (await api(await fetch(`${GRAPH}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: env("META_APP_ID"), client_secret: env("META_APP_SECRET"), fb_exchange_token: short.access_token })}`), "Facebook long token")).body;
  const pages = (await api(await fetch(`${GRAPH}/me/accounts?${new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: long.access_token })}`), "Facebook pages")).body.data || [];
  const found: Found[] = [];
  for (const pg of pages) {
    found.push({ network: "facebook", externalId: pg.id, name: pg.name, token: pg.access_token, extra: {}, expiresAt: null }); // a Page token from a long-lived user token does not expire
    const ig = pg.instagram_business_account;
    if (ig) found.push({ network: "instagram", externalId: ig.id, name: `@${ig.username}`, token: pg.access_token, extra: { pageId: pg.id }, expiresAt: null });
  }
  return found;
}

export interface Job { body: string; mediaUrl: string; mediaKind: string; linkUrl: string }
export interface Target { network: Network; externalId: string; token: string }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const abs = (u: string) => (u.startsWith("/") ? absUrl(u) : u);

export async function publish(t: Target, job: Job): Promise<string> {
  if (dryRun()) return `dry-run-${Date.now()}`;
  const media = job.mediaUrl ? abs(job.mediaUrl) : "";

  if (t.network === "linkedin") {
    const auth = { Authorization: `Bearer ${t.token}`, "X-Restli-Protocol-Version": "2.0.0" };
    const author = `urn:li:person:${t.externalId}`;
    let category = "NONE";
    let items: unknown[] | undefined;
    if (media) {
      const video = job.mediaKind === "video";
      const reg = (await api(await fetch("https://api.linkedin.com/v2/assets?action=registerUpload", {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ registerUploadRequest: { recipes: [video ? "urn:li:digitalmediaRecipe:feedshare-video" : "urn:li:digitalmediaRecipe:feedshare-image"], owner: author, serviceRelationships: [{ relationshipType: "OWNER", identifier: "urn:li:userGeneratedContent" }] } }),
      }), "LinkedIn upload")).body.value;
      const bytes = await (await fetch(media)).arrayBuffer();
      await api(await fetch(reg.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"].uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${t.token}`, "Content-Type": "application/octet-stream" }, body: bytes }), "LinkedIn file");
      category = video ? "VIDEO" : "IMAGE";
      items = [{ status: "READY", media: reg.asset }];
    } else if (job.linkUrl) {
      category = "ARTICLE";
      items = [{ status: "READY", originalUrl: job.linkUrl }];
    }
    const r = await api(await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST", headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({
        author, lifecycleState: "PUBLISHED",
        specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: job.body }, shareMediaCategory: category, ...(items ? { media: items } : {}) } },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
      }),
    }), "LinkedIn post");
    return String(r.body.id || r.headers.get("x-restli-id") || "posted");
  }

  const form = (o: Record<string, string>) => new URLSearchParams({ ...o, access_token: t.token });
  if (t.network === "facebook") {
    if (media && job.mediaKind === "video") return String((await api(await fetch(`${GRAPH}/${t.externalId}/videos`, { method: "POST", body: form({ file_url: media, description: job.body }) }), "Facebook video")).body.id);
    if (media) return String((await api(await fetch(`${GRAPH}/${t.externalId}/photos`, { method: "POST", body: form({ url: media, caption: job.body }) }), "Facebook photo")).body.post_id);
    return String((await api(await fetch(`${GRAPH}/${t.externalId}/feed`, { method: "POST", body: form({ message: job.body, ...(job.linkUrl ? { link: job.linkUrl } : {}) }) }), "Facebook post")).body.id);
  }

  // Instagram: a container is created, Instagram prepares the file, then it is published
  if (!media) throw new Error("Instagram needs a picture (JPEG) or a video");
  const fields: Record<string, string> = job.mediaKind === "video" ? { media_type: "REELS", video_url: media, caption: job.body } : { image_url: media, caption: job.body };
  const container = (await api(await fetch(`${GRAPH}/${t.externalId}/media`, { method: "POST", body: form(fields) }), "Instagram upload")).body.id;
  for (let i = 0; i < 40; i++) {
    const s = (await api(await fetch(`${GRAPH}/${container}?${new URLSearchParams({ fields: "status_code,status", access_token: t.token })}`), "Instagram status")).body;
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram could not process the file: ${s.status || s.status_code}`);
    if (i === 39) throw new Error("Instagram took too long to process the file");
    await wait(5000);
  }
  return String((await api(await fetch(`${GRAPH}/${t.externalId}/media_publish`, { method: "POST", body: form({ creation_id: container }) }), "Instagram publish")).body.id);
}
