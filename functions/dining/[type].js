// /dining/restaurant · cafe · pub
import { pageCtx } from '../../lib/page.js';
import { diningPage } from '../../lib/dining-page.js';
import { isDining } from '../../lib/venues.js';
import { notFound } from '../[[path]].js';
export async function onRequestGet(context) { const p = await pageCtx(context); return isDining(context.params.type) ? diningPage(p, context.params.type) : notFound(p); }
