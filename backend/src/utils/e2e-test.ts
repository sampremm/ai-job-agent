const axios = require('axios');
require('dotenv').config();

const BASE_URL = 'http://localhost:4000';
const TEST_KEY = 'AIzaSyBHfcNxGLOOz9A4bpkYzte5O1TfjycXowA';

async function runE2E() {
  console.log('🚀 Starting Full SaaS End-to-End Test...\n');

  try {
    // 1. Create/Identify Test User
    const email = `e2e_${Date.now()}@test.com`;
    console.log(`1. Registering user: ${email}`);
    
    const regRes = await axios.post(`${BASE_URL}/auth/register`, {
      email,
      password: 'password123',
      name: 'E2E Test Runner'
    });
    const token = regRes.data.token;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // 2. Configure Profile with User's Gemini Key
    console.log('2. Configuring Gemini BYOK...');
    await axios.put(`${BASE_URL}/api/profile/gemini-key`, { gemini_key: TEST_KEY }, { headers: authHeaders });
    
    // 3. Set Profile Details
    console.log('3. Setting Job Targets...');
    await axios.put(`${BASE_URL}/api/profile`, {
      skills: ['Node.js', 'React', 'Puppeteer', 'PostgreSQL'],
      targetRoles: ['Backend Engineer', 'Fullstack Developer'],
      location: 'Hyderabad'
    }, { headers: authHeaders });

    // 4. Trigger Agent Cycle
    console.log('\n4. Triggering Autonomous Agent Cycle...');
    await axios.post(`${BASE_URL}/api/trigger`, {}, { headers: authHeaders });
    console.log('✅ Cycle Triggered. Background workers (BullMQ) are now processing.');
    
    console.log('\n5. Monitoring for Results...');
    console.log('Waiting 20 seconds for scraping and scoring to complete...');
    
    await new Promise(r => setTimeout(r, 20000));

    // 6. Check Stats & Job History
    const [stats, jobs] = await Promise.all([
      axios.get(`${BASE_URL}/api/stats`, { headers: authHeaders }),
      axios.get(`${BASE_URL}/api/jobs`, { headers: authHeaders })
    ]);

    console.log('\n📊 TEST RESULTS:');
    console.log('Jobs Scraped:', stats.data.total);
    console.log('Jobs in Pipeline:', jobs.data.length);
    
    if (jobs.data.applied > 0 || jobs.data.length > 0) {
      console.log('\n✨ E2E VERIFICATION PASSED! THE SYSTEM IS LIVE. ✨');
    } else {
      console.log('\n⚠️ No jobs matched or were scraped. Check scraper logs for potential blocks.');
    }

  } catch (err) {
    console.error('\n❌ E2E TEST FAILED!');
    if (err.response) {
      console.error('API Error:', JSON.stringify(err.response.data, null, 2));
    } else {
      console.error('Error Message:', err.message);
    }
    process.exit(1);
  }
}

runE2E();
