import axios from 'axios';
const { logActivity } = require('@job-agent/shared');

/**
 * Scrape LinkedIn jobs using Bright Data dataset API.
 * This replaces the raw Puppeteer browser pool to avoid RAM spikes and manage proxies/captchas automatically.
 */
export async function scrapeLinkedIn(keywords: string, location: string, userId: number) {
  logActivity('info', 'Scraper:LinkedIn', `Triggering Bright Data for ${keywords} in ${location}`);

  try {
    const response = await axios.post(
      'https://api.brightdata.com/datasets/v3/trigger',
      {
        dataset_id: 'gd_lpfll7v5hcjhemfr29',  // LinkedIn Jobs dataset
        include_errors: true,
        snapshot_timeout: 30,
      },
      {
        params: { keyword: keywords, location },
        headers: {
          Authorization: `Bearer ${process.env.BRIGHT_DATA_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const jobs = response.data.map((job: any) => ({
      title:    job.title,
      company:  job.company_name,
      location: job.location,
      link:     job.url,
      source:   'linkedin',
    }));

    logActivity('success', 'Scraper:LinkedIn', `Bright Data returned ${jobs.length} jobs`);
    return jobs;
  } catch (error: any) {
    logActivity('error', 'Scraper:LinkedIn', `Bright Data API failed: ${error.message}`);
    console.error('[Bright Data Error]', error?.response?.data || error.message);
    return [];
  }
}

module.exports = { scrapeLinkedIn };
