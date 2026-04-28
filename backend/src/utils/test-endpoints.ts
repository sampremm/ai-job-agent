const axios = require('axios');

const BASE_URL = 'http://localhost:4000';
let token = '';

const testUser = {
  email: `test_${Date.now()}@example.com`,
  password: 'password123',
  name: 'Test Pilot'
};

async function runTests() {
  console.log('🚀 Starting API Verification Suite...\n');

  try {
    // 1. Register
    console.log('1. Testing Registration...');
    const regRes = await axios.post(`${BASE_URL}/auth/register`, testUser);
    console.log('✅ Register Success:', regRes.data.user.email);

    // 2. Login
    console.log('\n2. Testing Login...');
    const loginRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: testUser.email,
      password: testUser.password
    });
    token = loginRes.data.token;
    console.log('✅ Login Success: JWT Received');

    const authHeaders = { Authorization: `Bearer ${token}` };

    // 3. Profile
    console.log('\n3. Testing Profile GET...');
    const profileRes = await axios.get(`${BASE_URL}/api/profile`, { headers: authHeaders });
    console.log('✅ Profile GET Success:', profileRes.data.name);

    console.log('\n4. Testing Profile PUT...');
    await axios.put(`${BASE_URL}/api/profile`, {
      skills: ['Node.js', 'Prisma', 'Testing'],
      targetRoles: ['QA Engineer'],
      location: 'Digital Realm'
    }, { headers: authHeaders });
    console.log('✅ Profile PUT Success');

    // 4. Stats
    console.log('\n5. Testing Stats...');
    const statsRes = await axios.get(`${BASE_URL}/api/stats`, { headers: authHeaders });
    console.log('✅ Stats GET Success:', statsRes.data);

    // 5. Jobs
    console.log('\n6. Testing Jobs...');
    const jobsRes = await axios.get(`${BASE_URL}/api/jobs`, { headers: authHeaders });
    console.log('✅ Jobs GET Success: Found', jobsRes.data.length, 'jobs');

    // 6. Trigger
    console.log('\n7. Setting Gemini Key...');
    await axios.put(`${BASE_URL}/api/profile/gemini-key`, {
      gemini_key: 'AIzaSyDummyTestKeyForVerificationPurposes'
    }, { headers: authHeaders });
    console.log('✅ Gemini Key PUT Success');

    console.log('\n8. Testing Agent Trigger...');
    const triggerRes = await axios.post(`${BASE_URL}/api/trigger`, {}, { headers: authHeaders });
    console.log('✅ Trigger Success:', triggerRes.data.message);

    console.log('\n✨ ALL ENDPOINTS VERIFIED SUCCESSFULLY! ✨');
  } catch (err) {
    console.error('\n❌ TEST FAILED!');
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Data:', JSON.stringify(err.response.data, null, 2));
    } else {
      console.error('Error Message:', err.message);
    }
    process.exit(1);
  }
}

runTests();
