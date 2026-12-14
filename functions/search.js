import { redirect } from '../lib/util.js';
export const onRequestGet = ({ request }) => { const u = new URL(request.url); return redirect(`/spaces${u.searchParams.get('q') ? `?q=${encodeURIComponent(u.searchParams.get('q'))}` : ''}`, 301); };
