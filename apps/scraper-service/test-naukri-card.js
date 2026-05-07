const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
  await page.goto('https://www.naukri.com/backend-jobs-in-hyderabad', { waitUntil: 'networkidle2' });
  const cardHtml = await page.evaluate(() => document.querySelector('.srp-jobtuple-wrapper')?.innerHTML);
  console.log(cardHtml);
  await browser.close();
})();
