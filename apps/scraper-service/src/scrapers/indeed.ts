const { getCluster } = require('@job-agent/shared');
const { logActivity } = require('@job-agent/shared');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function scrapeIndeed(keywords, location) {
  const cluster = await getCluster();
  const url = `https://www.indeed.com/jobs?q=${encodeURIComponent(keywords)}&l=${encodeURIComponent(location)}`;
  logActivity('info', 'Scraper:Indeed', `Searching for "${keywords}" in "${location}"`);
  const jobs = await cluster.execute(url, async ({ page, data: url }) => {
    // 1. Stealth Setup
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');
    
    // Random delay to avoid instant bot detection
    const delay = Math.floor(Math.random() * 3000) + 2000;
    logActivity('info', 'Scraper:Indeed', `Applying stealth delay: ${delay}ms…`);
    await sleep(delay);

    logActivity('info', 'Scraper:Indeed', 'Navigating to results…');
    await page.goto(url, { waitUntil: 'networkidle2' });

    
    // 2. Resilience: Handle common Indeed modal interruptions
    try {
      const closeCookie = await page.$('#cookie-banner-close-button');
      if (closeCookie) await closeCookie.click();
    } catch (e) {}

    // 3. Wait with fallback
    try {
      await page.waitForSelector('.jobsearch-ResultsList, [class*="mosaic-provider-jobcards"]', { timeout: 15000 });
    } catch (e) {
      const bodyText = await page.evaluate(() => document.body.innerText);
      if (bodyText.includes('hCaptcha') || bodyText.includes('Verify you are human')) {
        logActivity('warn', 'Scraper:Indeed', 'Captcha detected — blocked.');
      } else {
        logActivity('warn', 'Scraper:Indeed', 'No results or page structure changed.');
      }
      return [];
    }

    // 4. Extraction with updated selectors
    const extractedJobs = await page.evaluate(() => {
      // Indeed changes card classes frequently - using common container markers
      const cards = document.querySelectorAll('div.job_seen_beacon, td.resultContent, .result');
      return [...cards].map(card => {
        const titleEl = card.querySelector('h2.jobTitle span, a[id^="job_"]');
        const companyEl = card.querySelector('[data-testid="company-name"], .companyName');
        const locationEl = card.querySelector('[data-testid="text-location"], .companyLocation');
        const linkEl = card.querySelector('a.jcs-JobTitle, a[id^="job_"]');
        
        return {
          title:    titleEl?.textContent?.trim(),
          company:  companyEl?.textContent?.trim(),
          location: locationEl?.textContent?.trim(),
          link:     linkEl ? (linkEl.getAttribute('href')?.startsWith('http') ? linkEl.getAttribute('href') : `https://www.indeed.com${linkEl.getAttribute('href')}`) : null,
          source:   'indeed'
        };
      });
    });
    return extractedJobs;
  });

  const validJobs = (jobs || []).filter(j => j.title && j.link);
  logActivity('success', 'Scraper:Indeed', `Found ${validJobs.length} valid jobs.`);
  return validJobs;
}

export { scrapeIndeed };
