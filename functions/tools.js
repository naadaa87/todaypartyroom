// /tools → /planner (파티 플래너로 합쳤습니다)
import { redirect } from '../lib/util.js';
export const onRequestGet = ({ request }) => redirect(new URL('/planner', request.url).toString(), 301);
