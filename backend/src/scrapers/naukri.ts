const { getCluster } = require('../browser/browserPool');
const { logActivity } = require('../utils/activityLog');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function scrapeNaukri(keywords, location) {
  const cluster = await getCluster();
  const keywordSlug = keywords.toLowerCase().replace(/[^a-z0-9]/g, '-');
  const locationSlug = location.toLowerCase().replace(/[^a-z0-9]/g, '-');
  const url = `https://www.naukri.com/${keywordSlug}-jobs-in-${locationSlug}`;
  
  logActivity('info', 'Scraper:Naukri', `Searching via ${url}`);
  const jobs = await cluster.execute(url, async ({ page, data: url }) => {
    // 1. Stealth Setup
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    const delay = Math.floor(Math.random() * 2000) + 1500;
    logActivity('info', 'Scraper:Naukri', `Applying stealth delay: ${delay}ms…`);
    await sleep(delay);

    logActivity('info', 'Scraper:Naukri', 'Navigating to results…');
    await page.goto(url, { waitUntil: 'networkidle2' });

    
    // 2. Wait for results container
    try {
      await page.waitForSelector('.list, .srp-job-list', { timeout: 15000 });
    } catch (e) {
      logActivity('warn', 'Scraper:Naukri', 'Results container not found.');
      return [];
    }

    // 3. Extraction
    const extractedJobs = await page.evaluate(() => {
      const cards = document.querySelectorAll('.jobTuple, .srp-job-tuple');
      return [...cards].map(card => {
        const titleEl = card.querySelector('a.title, .title');
        const companyEl = card.querySelector('a.subTitle, .companyName');
        const locationEl = card.querySelector('.location, .locWraper');
        
        return {
          title:    titleEl?.innerText?.trim(),
          company:  companyEl?.innerText?.trim(),
          location: locationEl?.innerText?.trim(),
          link:     titleEl?.href || (titleEl?.getAttribute('href') ? (titleEl.getAttribute('href').startsWith('http') ? titleEl.getAttribute('href') : `https://www.naukri.com${titleEl.getAttribute('href')}`) : null),
          source:   'naukri'
        };
      });
    });
    return extractedJobs;
  });

  const validJobs = (jobs || []).filter(j => j.title && j.link);
  logActivity('success', 'Scraper:Naukri', `Found ${validJobs.length} valid jobs.`);
  return validJobs;
}

module.exports = { scrapeNaukri };
