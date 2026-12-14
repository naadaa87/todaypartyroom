import { getSettings, getRegions } from '../lib/db.js';
import { canonicalSite, llmsText } from '../lib/seo.js';
export async function llms({ env, request }, full) {
  const [settings, regions] = await Promise.all([getSettings(env.DB), getRegions(env.DB)]);
  const site = canonicalSite(env, request, settings);
  return new Response(await llmsText(env.DB, site, settings, regions, full), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
}
export const onRequestGet = (context) => llms(context, false);
