import { authPage } from './login.js';
export const onRequestGet = (context) => authPage(context, 'signup');
