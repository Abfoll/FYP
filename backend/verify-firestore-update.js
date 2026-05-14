// backend/verify-firestore-update.js
const admin = require('firebase-admin');
const serviceAccount = require('./service-account.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function verifyUpdate() {
  try {
    const busDoc = await db.collection('buses').doc('bus-001').get();
    
    if (!busDoc.exists) {
      console.log('❌ Bus document not found');
      process.exit(1);
    }

    const busData = busDoc.data();
    console.log('Bus document data:');
    console.log(JSON.stringify(busData, null, 2));

    if (busData.currentLocation) {
      const { coordinates, deviceAddress, updatedAt } = busData.currentLocation;
      console.log('\n✓ Bus has currentLocation:');
      console.log(`  - Coordinates: [${coordinates}]`);
      console.log(`  - Device Address: ${deviceAddress}`);
      console.log(`  - Updated At: ${updatedAt}`);
    } else {
      console.log('❌ Bus currentLocation is missing');
    }

    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

verifyUpdate();
