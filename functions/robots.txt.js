import { getSettings } from '../lib/db.js';
import { canonicalSite, robotsText } from '../lib/seo.js';
export async function onRequestGet({ env, request }) {
  const settings = await getSettings(env.DB);
  const site = canonicalSite(env, request, settings);
  return new Response(robotsText(site, settings), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
