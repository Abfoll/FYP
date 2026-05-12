# Firebase Configuration Setup Guide

## Current Status
The backend is currently running in **LOCAL FALLBACK MODE** because Firebase credentials are not configured. Parent data is being saved locally in-memory and will be lost when the server restarts.

## Required Setup

### Option 1: Using Service Account File (Recommended)

1. **Download Firebase Service Account:**
   - Go to https://console.firebase.google.com/
   - Select project: **bus-tracker-3e96b**
   - Navigate to **Project Settings** (gear icon) → **Service Accounts** tab
   - Click **Generate New Private Key**
   - Save the JSON file

2. **Place the file:**
   ```bash
   # Option A: In backend directory (recommended)
   cp ~/Downloads/bus-tracker-3e96b-firebase-adminsdk-*.json ~/school-bus/backend/

   # Option B: In home directory
   cp ~/Downloads/bus-tracker-3e96b-firebase-adminsdk-*.json ~/

   # Option C: Custom location (then update .env FIREBASE_SERVICE_ACCOUNT_PATH)
   cp ~/Downloads/bus-tracker-3e96b-firebase-adminsdk-*.json /path/to/location/
   ```

3. **Update backend/.env:**
   ```bash
   # If using Option A or B, just ensure path is correct:
   FIREBASE_SERVICE_ACCOUNT_PATH=./bus-tracker-3e96b-firebase-adminsdk-fbsvc-XXXXX.json
   # or
   FIREBASE_SERVICE_ACCOUNT_PATH=/home/kb/bus-tracker-3e96b-firebase-adminsdk-fbsvc-XXXXX.json
   ```

4. **Restart backend server:**
   ```bash
   cd ~/school-bus/backend
   npm start
   ```

### Option 2: Using Environment Variables

1. **Extract credentials from Firebase JSON file:**
   - Open the downloaded service account JSON
   - Copy the `private_key` value (the entire multi-line string)
   - Copy the `client_email` value

2. **Update backend/.env:**
   ```bash
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
   FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@bus-tracker-3e96b.iam.gserviceaccount.com
   ```

3. **Restart backend server**

## Verification

After setup, check the server logs:

**Success indicators:**
```
[firebase] Service account initialized successfully
[INFO] Firebase RTDB bus tracker listening on /buses
```

**Problem indicators:**
```
[firebase] Service account file not found...
Firestore write failed... Could not load the default credentials
```

## Firebase Realtime Database Setup (if needed)

Ensure these exist in your Firebase project:

1. **Realtime Database:**
   - Go to Firebase Console → Realtime Database
   - Create database (if not exists) with "Location: closest to you"
   - Rules should allow read/write for authenticated users

2. **Firestore Database:**
   - Go to Firebase Console → Firestore Database
   - Create database (if not exists)
   - Collections: `users`, `buses`, `trips`, `students`, `routes`, `notifications`, `comments`, `driverStates`

## Testing Parent Registration with Firebase

1. **Create a parent via admin dashboard:**
   ```
   Admin Dashboard → Parents → Add Parent
   Fill in: Name, Email, Phone, Password
   Click: Create
   ```

2. **Verify Firebase persistence:**
   ```
   Firebase Console → Firestore → users collection
   Look for the new parent record with role: "parent"
   ```

3. **Manual sync if needed:**
   ```
   Admin Dashboard → Parents → Sync to Firebase button
   Should show: "Synced X, Failed Y"
   ```

## Troubleshooting

| Error | Cause | Fix |
|-------|-------|-----|
| `Could not load the default credentials` | Credentials file missing or invalid path | Verify file path, download new key |
| `ENOTFOUND metadata.google.internal` | Network/DNS issue | Check internet connection, firewall rules |
| `auth/email-already-exists` | Email already in Firebase Auth | Delete user from Firebase Console first |
| `permission-denied` | Firestore security rules too restrictive | Update rules in Firebase Console |

## Development vs Production

- **Development:** Use environment variables or local JSON file (git-ignored)
- **Production:** Use secure secret management (Google Secret Manager, AWS Secrets Manager, etc.)

## Next Steps

1. Download and place the service account JSON file
2. Restart backend server (`npm start`)
3. Test parent registration and verify data in Firebase Console
4. Run the admin "Sync to Firebase" button to sync any existing local parents
