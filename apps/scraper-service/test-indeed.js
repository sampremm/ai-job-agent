const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
  await page.goto('https://www.indeed.com/jobs?q=backend&l=hyderabad', { waitUntil: 'networkidle2' });
  const classes = await page.evaluate(() => [...new Set([...document.querySelectorAll('*')].map(e => e.className).join(' ').split(' ').filter(c => c.length > 3))]);
  console.log('Indeed classes:', classes.filter(c => c.toLowerCase().includes('job') || c.toLowerCase().includes('result')).slice(0, 20));
  await browser.close();
})();
