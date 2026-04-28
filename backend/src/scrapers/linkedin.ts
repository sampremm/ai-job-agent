const { getCluster } = require('../browser/browserPool');
const { logActivity } = require('../utils/activityLog');

async function scrapeLinkedIn(keywords, location) {
  const cluster = await getCluster();
  const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keywords)}&location=${encodeURIComponent(location)}&f_AL=true`;

  const jobs = await cluster.execute(url, async ({ page, data: url }) => {
    logActivity('info', 'Scraper:LinkedIn', `Navigating to results page…`);
    await page.goto(url, { waitUntil: 'networkidle2' });
    
    try {
      await page.waitForSelector('.jobs-search__results-list', { timeout: 10000 });
      logActivity('info', 'Scraper:LinkedIn', 'Results loaded.');
    } catch (e) {
      logActivity('warn', 'Scraper:LinkedIn', 'No results found or timeout.');
      return [];
    }

    const extractedJobs = await page.evaluate(() =>
      [...document.querySelectorAll('.jobs-search__results-list li')].map(el => ({
        title:    el.querySelector('.base-search-card__title')?.innerText?.trim(),
        company:  el.querySelector('.base-search-card__subtitle')?.innerText?.trim(),
        location: el.querySelector('.job-search-card__location')?.innerText?.trim(),
        link:     el.querySelector('a')?.href,
        source:   'linkedin',
      }))
    );
    logActivity('success', 'Scraper:LinkedIn', `Extracted ${extractedJobs.length} jobs.`);
    return extractedJobs;
  });

  return (jobs || []).filter(j => j.title && j.link);
}

module.exports = { scrapeLinkedIn };

