# Authentication and Security

## Authentication architecture

- React Hook Form and Zod validate the login and registration forms.
- Registration stores a local account on the device. It retains the full name,
  username, email, password and password confirmation fields. Passwords are
  salted and hashed with PBKDF2-SHA256 before storage; plaintext passwords are
  not saved.
- CraveApp checks the local account store before sending a username/password
  login to DummyJSON. If a matching local account has an incorrect password,
  login stops locally and does not send those credentials to DummyJSON or
  Firebase. Local users can sign in with their registered username or email.
- Credentials that do not match a local account use the DummyJSON
  `/auth/login` endpoint. The assignment account `emilys` /
  `emilyspass` remains available.
- DummyJSON `/users/add` is an optional registration simulation. The local
  account is saved first, and the request runs in the background with public
  profile fields only; the local password is never sent. DummyJSON does not
  persist newly registered users, so local storage remains the source of truth.
- Existing Firebase Email/Password accounts can still sign in with their
  email. This is separate from local and DummyJSON accounts.

## Session storage

- DummyJSON access and refresh tokens use Expo SecureStore on Android and iOS.
  Tokens are never written to AsyncStorage or MMKV. Web stores them in
  `sessionStorage`.
- Local-account session state stores only the local account ID, not its
  password or password hash. Recipe, profile and other application data retain
  their existing local storage architecture.
- Firebase Email/Password sessions use Firebase Auth's in-memory persistence
  on native and browser-session persistence on Web. Firebase tokens are not
  copied to AsyncStorage, MMKV or SecureStore.
- Logout clears the active session and the corresponding saved token or local
  account ID.

## Firestore scope and authorization

CraveApp uses the Firebase project `craveapp-9d11d`. Cloud Firestore is
optional and is used only for basic metadata for users who authenticate with
Firebase Email/Password. Documents contain the Firebase UID, full name,
username when available, email, provider, optional profile photo URL, creation
timestamp and last-login timestamp. They never contain passwords, password
hashes, salts, access tokens, refresh tokens or authentication secrets.

Firestore writes require a Firebase Auth identity. A local account ID or
DummyJSON token does not prove a Firebase identity, and a client-supplied UID
cannot securely link those accounts to Firestore. Under the Spark-only
constraint, CraveApp therefore does **not** synchronize local or DummyJSON
accounts to Firestore. Adding a trusted server-side identity bridge would
require an additional backend and is intentionally out of scope.

Firestore security rules restrict each account document to its authenticated
Firebase UID and validate the allowed fields. They do not grant public access.
Review and publish [firestore.rules](firestore.rules) manually in the Firebase
Console; this app does not deploy rules or change existing cloud data. Historical
account documents remain readable by their authenticated owner. Existing
metadata synchronization is best-effort: a Firestore outage or denied write
does not undo a successful Firebase login or block local/DummyJSON
authentication.

### Firebase client configuration

Create `.env.local` from `.env.example` and fill in the existing Firebase Web
app configuration values:

- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`

The project ID must remain `craveapp-9d11d`. `EXPO_PUBLIC_*` values are
Firebase client configuration, not private server credentials. Never put a
service-account key in the application. Firebase configuration is optional
for local and DummyJSON authentication. No `google-services.json`, native
Google SDK, Expo development client, Cloud Function, Realtime Database or
paid service is required.

Keep the Firebase project on Spark. Firestore synchronization only applies to
Firebase Email/Password accounts; it is not required for the assignment's
local or DummyJSON login.

## Firestore data shape

```text
users/{firebaseUid}
  uid: string
  fullName: string
  username?: string
  email: string
  provider: "password"
  photoURL?: string
  createdAt: timestamp
  lastLoginAt: timestamp
```

The rules verify that `request.auth.uid` matches the document path and that the
document contains only permitted metadata. Recipe data, favourites, cooking
progress, preferences and local/DummyJSON account data remain on-device.

## Diagnostics and manual verification

Development diagnostics redact email addresses, URLs, credentials and
token-shaped values. Passwords and tokens are never logged.

1. Sign in with `emilys` / `emilyspass` and confirm navigation to Home.
2. Register a local account, then sign in using both its username and email.
3. Use a wrong password for a known local account and confirm no
   `/auth/login` request is made.
4. Confirm DummyJSON tokens are stored in SecureStore on native and
   `sessionStorage` on Web, never AsyncStorage or MMKV.
5. Confirm logout clears the active session.
6. If testing an existing Firebase Email/Password account, verify its own UID
   can read and write only `users/{uid}`. Confirm Firestore failures do not
   prevent authentication.
7. Confirm no password, hash, salt, token or recipe data appears in Firestore.
