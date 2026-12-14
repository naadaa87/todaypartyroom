import { getSettings } from '../lib/db.js';
import { canonicalSite, robotsText } from '../lib/seo.js';
export async function onRequestGet({ env, request }) {
  const site = canonicalSite(env, request, await getSettings(env.DB));
  return new Response(robotsText(site), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
