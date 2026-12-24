import { writeFile } from 'node:fs/promises';

const apiOrigin = (process.env.VBW_API_ORIGIN || '').trim().replace(/\/+$/, '');
const target = new URL('../public/runtime-config.js', import.meta.url);
await writeFile(target, `window.VBW_CONFIG = Object.freeze(${JSON.stringify({ apiOrigin })});\n`, 'utf8');
