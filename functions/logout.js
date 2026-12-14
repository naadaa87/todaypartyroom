import { logoutCookies, withCookies } from '../lib/members.js';
export const onRequestGet = () => new Response(null, { status: 302, headers: withCookies(logoutCookies(), { location: '/' }) });
