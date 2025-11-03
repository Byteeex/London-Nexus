const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', msg => console.log('console:', msg.type(), msg.text()));
  page.on('pageerror', err => console.error('pageerror:', err));
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  const content = await page.content();
  console.log('Loaded length:', content.length);
  await browser.close();
})();
