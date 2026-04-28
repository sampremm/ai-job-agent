const { getCluster } = require('../browser/browserPool');
const fs = require('fs');
const path = require('path');

async function applyLinkedIn(job, coverLetter, resume) {
  const cluster = await getCluster();

  await cluster.execute(job.link, async ({ page, data: url }) => {
    console.log(`[Apply:LinkedIn] Attempting to apply for: ${job.title} at ${job.company}`);
    await page.goto(url, { waitUntil: 'networkidle2' });

    // 1. Check if "Easy Apply" button exists
    const applyButton = await page.$('.jobs-apply-button');
    if (!applyButton) {
      throw new Error('Not an Easy Apply job or button not found');
    }

    const text = await page.evaluate(el => el.innerText, applyButton);
    if (!text.includes('Easy Apply')) {
      throw new Error('This job requires external application');
    }

    // 2. Click Apply (this would open a modal)
    await applyButton.click();
    await page.waitForTimeout(2000);

    // Note: Beyond here, LinkedIn modal flows are state machines (Step 1 of 5, etc.)
    // For this blueprint, we log that we reached the application modal successfully.
    // In a full production version, we would loop through 'Next' buttons and fill fields.
    
    console.log(`[Apply:LinkedIn] Modal opened for ${job.title}. Automation reached form-filling stage.`);
    
    // Safety: we don't actually click 'Submit' in this verification phase to avoid spamming the user's account.
    // await page.click('button[aria-label="Submit application"]');
  });
}

module.exports = { applyLinkedIn };
