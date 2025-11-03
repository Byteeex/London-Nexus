import { JSDOM } from 'jsdom';
import fs from 'fs';

const html = fs.readFileSync('./dist/index.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', resources: 'usable', url: 'http://localhost:5173/' });
const { window } = dom;

window.fetch = async (url, options = {}) => {
  return {
    ok: true,
    status: 200,
    headers: new window.Headers({ 'content-type': 'application/json' }),
    json: async () => ({ items: [] }),
    text: async () => JSON.stringify({ items: [] })
  };
};

window.localStorage.setItem('smartcity:mode', '"light"');

window.addEventListener('error', (event) => {
  console.error('window error:', event.message, event.error?.stack);
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('unhandledrejection:', event.reason);
});

dom.window.document.addEventListener('DOMContentLoaded', () => {
  console.log('DOMContentLoaded');
});

await new Promise((resolve) => {
  dom.window.document.addEventListener('DOMContentLoaded', resolve);
});

setTimeout(() => {
  console.log('Rendered:', dom.window.document.getElementById('root')?.innerHTML.slice(0, 200));
  process.exit(0);
}, 2000);
