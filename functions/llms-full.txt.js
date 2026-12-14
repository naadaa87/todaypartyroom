import { llms } from './llms.txt.js';
export const onRequestGet = (context) => llms(context, true);
