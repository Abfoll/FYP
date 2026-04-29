# School Bus Tracking

## Firebase Realtime Tracking

The backend listens to Firebase Realtime Database and forwards live bus updates to the parent, driver, and admin views through the existing `bus-location` socket event.

### Expected RTDB payload

Write each bus under the `buses` node by default. The backend accepts `lon` or `lng` for longitude and uses the RTDB key as the bus id if `busId` is omitted.

```json
{
	"bus01": {
		"lat": 8.886774,
		"lon": 38.811642,
		"timestamp": "2026-04-28T10:00:00Z",
		"busId": "bus01",
		"busNumber": "bus01",
		"driver": "Driver Name"
	}
}
```

If your ESP or prototype only sends coordinates, this is also enough:

```json
{
	"lat": 8.886774,
	"lon": 38.811642
}
```

### Backend environment variables

Set these in `backend/.env` or your deployment environment:

```bash
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account-email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your-project-id-default-rtdb.firebaseio.com
FIREBASE_RTDB_BUS_PATH=buses
```

Optional values:

```bash
FIREBASE_SERVICE_ACCOUNT_PATH=/absolute/path/to/service-account.json
FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
```

### Notes

- Parent, driver, and admin screens already subscribe to the shared `bus-location` socket event.
- The backend also writes the latest location into Firestore bus records when the RTDB update arrives.
- If you need a different RTDB node name, change `FIREBASE_RTDB_BUS_PATH` to match it.
