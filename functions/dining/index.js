// /dining — 단체 모임 식당·카페
import { pageCtx } from '../../lib/page.js';
import { diningPage } from '../../lib/dining-page.js';
export const onRequestGet = async (context) => diningPage(await pageCtx(context), '');
