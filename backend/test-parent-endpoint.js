// backend/test-parent-endpoint.js
const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testParentEndpoint() {
  try {
    // Step 1: Authenticate as parent using demo-login
    console.log('[1/3] Authenticating as parent@gmail.com...');
    const loginResponse = await axios.post(`${API_URL}/auth/demo-login`, {
      email: 'parent@gmail.com', password: 'parent1234'
    });

    const { token, user } = loginResponse.data;
    console.log('✓ Authenticated:', user.email);
    console.log('  User ID:', user.id);

    // Step 2: Fetch children
    console.log('\n[2/3] Fetching children from /parents/children...');
    const childrenResponse = await axios.get(`${API_URL}/parents/children`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const { children } = childrenResponse.data;
    console.log(`✓ Retrieved ${children.length} children`);

    // Step 3: Check if busLocation contains ESP data
    console.log('\n[3/3] Verifying bus locations...');
    children.forEach((child, idx) => {
      console.log(`\n  Child ${idx + 1}: ${child.fullName}`);
      console.log(`  - Bus ID: ${child.busId}`);
      console.log(`  - Bus Number: ${child.busNumber}`);
      console.log(`  - Pickup Stop: ${child.pickupStop?.name}`);
      
      if (child.busLocation) {
        console.log(`  ✓ Bus Location:`);
        console.log(`    - Lat: ${child.busLocation.lat}`);
        console.log(`    - Lng: ${child.busLocation.lng}`);
        console.log(`    - Speed: ${child.busLocation.speed} km/h`);
        if (child.busLocation.temperature) {
          console.log(`    - Temperature: ${child.busLocation.temperature}°C`);
        }
        if (child.busLocation.deviceAddress) {
          console.log(`    - Device Address: ${child.busLocation.deviceAddress}`);
        }
      } else {
        console.log(`  ❌ Bus Location: MISSING`);
      }
    });

    console.log('\n✓ Test complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.response?.data?.message || error.message);
    process.exit(1);
  }
}

testParentEndpoint();
