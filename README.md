# CraveApp

**Discover. Cook. Enjoy.**

[![Expo](https://img.shields.io/badge/Expo-SDK%2058-4630EB?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?logo=react&logoColor=white)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-2.15.0-764ABC?logo=redux&logoColor=white)](https://redux-toolkit.js.org/)
[![Jest](https://img.shields.io/badge/Jest-30.5.2-C21325?logo=jest&logoColor=white)](https://jestjs.io/)

CraveApp is a cross-platform recipe discovery and cooking companion built with
React Native and Expo. Users can search and filter recipes, review ingredients
and instructions, save favourites, follow a step-by-step Cooking Mode, maintain
recipe checklists, and keep useful data available when a network connection is
lost.

## Table of contents

- [Project overview](#project-overview)
- [Application features](#application-features)
- [Crave AI cooking assistant](#crave-ai-cooking-assistant)
- [Application screenshots](#application-screenshots)
- [Technology stack](#technology-stack)
- [Installation and setup](#installation-and-setup)
- [Sample login credentials](#sample-login-credentials)
- [Application architecture](#application-architecture)
- [Project folder structure](#project-folder-structure)
- [Navigation structure](#navigation-structure)
- [API integration](#api-integration)
- [State management](#state-management)
- [Authentication and security](#authentication-and-security)
- [Offline-first implementation](#offline-first-implementation)
- [Persistent Dark Mode](#persistent-dark-mode)
- [Key technical decisions](#key-technical-decisions)
- [Testing and code quality](#testing-and-code-quality)
- [Known limitations](#known-limitations)
- [Demonstration video](#demonstration-video)
- [Android APK](#android-apk)
- [Credits and acknowledgements](#credits-and-acknowledgements)

## Project overview

Choosing recipes can be difficult when users need to search across cuisines,
categories and ingredients. CraveApp provides one mobile-friendly place to
discover recipes from TheMealDB, inspect the required ingredients and
instructions, and save useful choices for later.

The application also keeps recently loaded recipe data, favourites and
ingredient progress in local storage. This offline-first approach reduces
disruption when the internet connection drops and allows previously loaded
favourites and recipe details to remain accessible.

## Application features

### Authentication

- Login and account registration.
- Zod and React Hook Form validation.
- Local username/password accounts and the required DummyJSON sample login.
- Local-first credential routing and optional existing Firebase
  Email/Password login.
- Optional Firebase Firestore metadata for Firebase-authenticated accounts.
- DummyJSON sample login (`emilys` / `emilyspass`) for assignment evaluation.
- Salted PBKDF2-SHA256 password hashes for local accounts.
- Native Expo SecureStore session storage for DummyJSON tokens.
- Web `sessionStorage` for DummyJSON tokens; no auth tokens in AsyncStorage or
  MMKV.
- Firebase session-only persistence on native and browser-session persistence
  on web.
- Automatic authentication-session restoration.
- Logout with confirmation.

### Recipe discovery

- Time-of-day personalised greeting.
- Daily recipe selection saved locally for the current date, with an offline
  fallback to the most recently saved selection.
- Surprise Me random discovery, including another-recipe action and cached
  random recipe fallback when available.
- Debounced recipe text search.
- Category and cuisine filtering, including combined filters by recipe ID.
- Cuisine discovery cards and a searchable all-cuisines explorer based on
  TheMealDB area values.
- Cook with What You Have ingredient selection and matching across multiple
  ingredients.
- Recently viewed recipes and quick links to the meal planner and shopping
  list.
- Pull-to-refresh and back-to-top navigation.
- Responsive one, two or three-column recipe layouts.

### Recipe details

- Recipe image and metadata.
- Ingredient and measurement parsing.
- Persistent per-user ingredient checklists.
- Step-by-step preparation instructions.
- Full-screen, vertically scrollable Cooking Mode timeline with compact,
  collapsible steps and action-based Feather icons.
- Actual completion tracking, percentage progress, revisit/incomplete controls,
  and automatic focus on the next unfinished step.
- Cooking countdowns only when an instruction contains one unambiguous,
  supported duration, with start, pause, resume, reset and completion feedback.
- Completion view with recipe return and confirmed Cook Again reset.
- Reduced-motion-aware progress and completion animations.
- YouTube tutorial opening with YouTube URL validation.
- Share, copy-link and favourite actions.
- Add a recipe to a selected weekly meal-plan slot.
- Add all or selected recipe ingredients to the shopping list.

### Weekly meal planner

- Monday-first weekly calendar with previous/next week navigation.
- Breakfast, lunch and dinner slots for each day.
- Add or replace planned recipes directly from Recipe Details.
- Remove planned meals and open saved recipes from the plan.
- Per-user local persistence and offline access.

### Shopping list

- Add all or selected measured ingredients from a recipe.
- Add custom items and optional amounts or notes.
- Mark items purchased/unpurchased, delete individual items and clear purchased
  items with confirmation.
- Avoid duplicate entries with matching ingredient and measurement while
  retaining different measurements as separate items.
- Per-user local persistence and offline access.

### Crave AI

- Multi-turn cooking chat for recipe suggestions, ingredient substitutions,
  meal planning ideas, international and Sri Lankan dishes, food storage and
  general nutrition information.
- Suggested prompts, response retry/cancel, clipboard copy and confirmed
  conversation clearing.
- Context-aware assistance from Recipe Details using only that recipe's
  supplied TheMealDB name, ingredients and instructions.
- Locally persisted chat history scoped by the signed-in user's existing
  storage identity; chat content is not stored in Firestore.
- Offline history viewing with generation disabled until an internet
  connection is available.
- A development-only Express server makes Groq requests. `GROQ_API_KEY` is
  read by Node on the server and is not included in the Expo bundle.

### Favourites

- Save and remove recipes.
- Persistent per-user favourites.
- Search and category filtering.
- Recently added, oldest, name A-Z and name Z-A sorting.
- Five-second undo for removal.
- Migration from an older favourites storage format.

### Profile

- Editable full name, phone number, city, date of birth and biography.
- Camera/gallery profile photo selection and removal.
- Preferred cuisines, dietary preferences and cooking skill.
- Favourite and other profile statistics.
- Persistent Light/Dark appearance setting.

### Offline-first

- Cached categories, cuisines, ingredient filters, search results, lists and
  recipe details.
- Bounded cache containing the 60 most recently used recipe entries.
- Offline favourites and recently viewed recipes.
- Cached ingredient checklists and profiles.
- Locally persisted daily recipe, weekly meal plans and shopping lists.
- NetInfo network monitoring.
- Offline banner for unavailable network state.
- Failed network requests fall back to existing cache entries.
- Automatic RTK Query invalidation and refresh after reconnection.

### Persistent Dark Mode

- Light and Dark themes.
- Centralised theme colours and typography tokens.
- Redux theme state and persistent preference storage.
- Theme restoration after app restart.
- Themed navigation, screens, controls and system bars.

## Application screenshots

The screenshots below are genuine application captures stored in
[`docs/screenshots/`](docs/screenshots/). Images are displayed at a consistent
mobile width for a clear GitHub presentation.

### Authentication

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/login.jpeg" alt="CraveApp login screen" width="240"><br>
      <strong>Login</strong><br>
      <sub>Username and password authentication</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/create-account.jpeg" alt="CraveApp create account screen" width="240"><br>
      <strong>Create account</strong><br>
      <sub>Local account registration form</sub>
    </td>
  </tr>
</table>

### Recipe discovery

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/recipe-discovery.jpeg" alt="CraveApp recipe discovery home screen" width="240"><br>
      <strong>Home</strong><br>
      <sub>Greeting, search and category filters</sub>
    </td>
  </tr>
</table>

### Recipe details and ingredients

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/recipe-details.jpeg" alt="CraveApp recipe details screen" width="240"><br>
      <strong>Recipe details</strong><br>
      <sub>Recipe image and title</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/recipe-details-ingredients.jpeg" alt="CraveApp recipe details ingredients" width="240"><br>
      <strong>Ingredients</strong><br>
      <sub>Ingredient and measurement information</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/ingredient-checklist.jpeg" alt="CraveApp checked ingredient checklist" width="240"><br>
      <strong>Ingredient checklist</strong><br>
      <sub>Copy and reset checklist controls</sub>
    </td>
  </tr>
</table>

### Cooking Mode

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/cooking-mode.jpeg" alt="CraveApp Cooking Mode step view" width="240"><br>
      <strong>Cooking Mode</strong><br>
      <sub>Step navigation and progress</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/cooking-instructions.jpeg" alt="CraveApp cooking instruction list" width="240"><br>
      <strong>Cooking instructions</strong><br>
      <sub>Numbered steps and duration indicator</sub>
    </td>
  </tr>
</table>

### Favourites

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/favourites.jpeg" alt="CraveApp favourites screen" width="240"><br>
      <strong>Favourites</strong><br>
      <sub>Saved recipes, search and sorting</sub>
    </td>
  </tr>
</table>

### User profile

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/profile-overview.jpeg" alt="CraveApp profile overview" width="240"><br>
      <strong>Profile</strong><br>
      <sub>Avatar, account details and statistics</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/profile-details.jpeg" alt="CraveApp profile preferences and account settings" width="240"><br>
      <strong>Profile preferences</strong><br>
      <sub>Cooking skill and food preferences</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/profile-settings.jpeg" alt="CraveApp profile appearance settings" width="240"><br>
      <strong>Appearance settings</strong><br>
      <sub>Theme and personal information</sub>
    </td>
  </tr>
</table>

### Offline-first functionality

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/offline-mode.jpeg" alt="CraveApp offline favourites screen" width="240"><br>
      <strong>Offline mode</strong><br>
      <sub>Offline notice with saved favourites</sub>
    </td>
  </tr>
</table>

### Persistent Dark Mode

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/dark-mode.jpeg" alt="CraveApp dark mode home screen" width="240"><br>
      <strong>Dark Mode</strong><br>
      <sub>Dark themed recipe discovery</sub>
    </td>
  </tr>
</table>

## Technology stack

| Technology | Version | Purpose |
|---|---:|---|
| Expo | ~58.1.2 | Cross-platform build and runtime tooling |
| React Native | 0.88.2 | Native mobile UI framework |
| React / React DOM | 19.3.0 | Component rendering and web support |
| TypeScript | ~6.0.3 | Static typing |
| React Navigation | 7.5.2 / 7.22.0 | Native stacks and bottom tabs |
| Redux Toolkit | ^2.15.0 | Application state and async actions |
| React Redux | ^9.3.1 | Typed Redux integration |
| RTK Query | included in Redux Toolkit | Meal API server state and caching |
| React Hook Form | ^7.92.0 | Controlled forms |
| Zod | ^4.6.7 | Schema and form validation |
| Expo SecureStore | ~58.0.4 | Native authentication token storage |
| AsyncStorage | 2.2.0 | Non-sensitive local persistence |
| Firebase JS SDK | ^13.5.0 | Email/password authentication and Cloud Firestore |
| Express / express-rate-limit | ^5.3.0 / ^8.7.6 | Private local Groq chat API with request limits |
| Groq Chat Completions | `openai/gpt-oss-20b` by default | Server-mediated cooking assistant |
| NetInfo | 12.0.1 | Network-state monitoring |
| Expo Image Picker | ~58.0.10 | Gallery and camera profile photos |
| Expo Image Manipulator | ~58.0.16 | Image processing support |
| Expo Clipboard | ~58.0.4 | Copying recipe links |
| Feather / Expo Vector Icons | ^15.0.2 | Interface icons |
| Jest / jest-expo | ~30.5.2 / ~58.0.16 | Unit and integration tests |
| ESLint / eslint-config-expo | ^9.39.5 / ~58.0.4 | Code quality |

## Installation and setup

### Prerequisites

- Node.js compatible with the current npm project.
- npm.
- Git.
- Android Studio, if an emulator is required.
- Expo Go on a compatible physical Android or iOS device.

### Clone and install

```powershell
git clone https://github.com/gayangidevindi/CraveApp.git
cd CraveApp
npm ci
```

### Start Expo

```powershell
npx expo start
```

After Metro starts:

- Scan the QR code with Expo Go on the same network.
- Press `a` to open an Android emulator.
- Press `w` to open Expo Web.

### Firebase and Firestore

Create a root `.env.local` from `.env.example` and enter the Firebase Web app
configuration values for project `craveapp-9d11d`. Existing Firebase
Email/Password accounts remain supported; local registration and the required
DummyJSON login remain the primary assignment flows. Restart Expo after editing
environment values:

```powershell
Copy-Item .env.example .env.local
npx expo start
```

The `EXPO_PUBLIC_FIREBASE_*` values are bundled into the client and are not
server secrets. `.env.local` is ignored by Git; never commit it. Firestore
stores only basic metadata for users who authenticate with Firebase
Email/Password. Local and DummyJSON sessions cannot securely authorize
Firestore writes, so their account data remains local. Firestore rules restrict
access to the authenticated Firebase UID; review and publish
[firestore.rules](firestore.rules) manually.

The project stays on Firebase Spark. No Google OAuth, `google-services.json`,
custom development build, Cloud Functions, Realtime Database or paid service
is used. See [AUTHENTICATION_SECURITY.md](AUTHENTICATION_SECURITY.md) for
token storage, local-first provider routing and Firestore limitations.

### Crave AI local backend

The chat client calls the local Express server at `EXPO_PUBLIC_CHAT_API_URL`.
The server loads `GROQ_API_KEY` and `GROQ_MODEL` from the process environment
or the ignored root `.env.local` file; neither value is sent to the app bundle.
Keep the key server-only and do not rename it to an `EXPO_PUBLIC_` variable.

For Web, set the API URL to `http://localhost:3001`. For a physical Android
phone in Expo Go, set it to the development computer's LAN address, for
example `http://192.168.1.170:3001`. The phone and computer must be on the same
trusted private network. Keep the `.env.local` Firebase values already in use;
add or update the chat settings without overwriting that file:

```text
EXPO_PUBLIC_CHAT_API_URL=http://192.168.1.170:3001
GROQ_API_KEY=<your existing server-only Groq key>
GROQ_MODEL=openai/gpt-oss-20b
```

In the first PowerShell terminal, start the backend from the project root:

```powershell
Set-Location C:\Users\ASUS\Desktop\CraveApp
npm run chat:server
```

In a second terminal, start Web with a localhost URL override:

```powershell
Set-Location C:\Users\ASUS\Desktop\CraveApp
$env:EXPO_PUBLIC_CHAT_API_URL = "http://localhost:3001"
npx expo start --web -c
```

Or, after changing `EXPO_PUBLIC_CHAT_API_URL` in `.env.local` to the computer's
LAN IP, start Expo Go for Android:

```powershell
Set-Location C:\Users\ASUS\Desktop\CraveApp
npx expo start --go --lan -c
```

The current LAN address is `192.168.1.170`; if it changes, replace that address
in `.env.local` and restart Expo. The backend is started once in the first
terminal and serves both Web and Expo Go.

Expo reads `EXPO_PUBLIC_*` settings at startup; restart Expo after changing
the URL. `CHAT_ALLOWED_ORIGINS` restricts browser CORS to configured local
origins. If using Web from a LAN-hosted Expo URL, add that exact origin to
`CHAT_ALLOWED_ORIGINS`. Native requests have no browser Origin header, so the
backend separately rejects non-private-network IP addresses, enforces an
in-memory per-IP rate limit and allows at most two concurrent Groq requests.
It also validates input, caps request bodies at 16 KB, limits context to ten
recent messages and 650 output tokens, and times out upstream calls.

The default model, `openai/gpt-oss-20b`, is listed by Groq as a supported
text model at approximately 1,000 tokens/second. Groq's published model page
also lists per-token prices, and free-tier availability/quotas can change.
CraveApp does not enable billing or upgrade a Groq account. To avoid charges,
keep the Groq account on its free access and do not enable billing; when the
included quota is exhausted, requests may be rejected until it resets.
Check the current Groq console limits before use.

This backend is for local development only and refuses to start with
`NODE_ENV=production`. It binds to the computer's network interfaces so a
phone can reach it. CORS is not authentication: other devices on the same
Wi-Fi may still attempt requests. Use a trusted private network, allow Node
through Windows Firewall only on Private networks if prompted, do not port
forward port 3001 or expose it to the Internet, and stop the backend when
finished. Local HTTP traffic is not encrypted. This project does not include
public hosting, Firebase Functions, Cloudflare or a paid proxy.

Publish the reviewed rules in [firestore.rules](firestore.rules) manually.

For a LAN-only physical-device launch:

```powershell
npx expo start --go --lan -c
```

For web:

```powershell
npx expo start --web -c
```

For Android:

```powershell
npx expo start --android
```

The phone and development computer must be able to reach one another.
Development tunnels may help on restricted networks.

## Sample login credentials

Use this public DummyJSON test account:

- Username: `emilys`
- Password: `emilyspass`

Create accounts with the existing local registration form and sign in with
their username or email and password. The app checks local identities before
using DummyJSON, and does not send an incorrect password for a known local
account to another provider. Existing Firebase Email/Password accounts can
still sign in using email. Firestore metadata sync is best-effort for those
Firebase-authenticated accounts only; local and DummyJSON identities are not
secure Firestore identities.

New local registrations are stored on-device because DummyJSON registration
is simulated and does not create a reusable server account. The optional
`/users/add` request contains profile fields only, never the local password.

## Application architecture

```mermaid
flowchart LR
    UI[Screens and reusable components]
    NAV[Typed React Navigation]
    Redux[Redux Toolkit store]
    RTK[RTK Query mealApi]
    MEAL[TheMealDB]
    DUMMY[DummyJSON]
    FB[Firebase Authentication]
    FS[Cloud Firestore]
    CHAT[Chatbot screen and local history]
    CHATSERVER[Local Express API]
    GROQ[Groq Chat Completions]
    SEC[Expo SecureStore]
    LOCAL[AsyncStorage and browser storage]

    UI --> NAV
    UI --> Redux
    Redux --> RTK
    RTK --> MEAL
    UI --> SEC
    UI --> LOCAL
    Redux --> LOCAL
    UI --> DUMMY
    DUMMY --> UI
    UI --> FB
    FB --> FS
    UI --> CHAT
    CHAT --> LOCAL
    CHAT --> CHATSERVER
    CHATSERVER --> GROQ
```

- **Presentation layer:** feature screens and shared components.
- **Navigation layer:** typed React Navigation root, auth, stack and tab
  navigators.
- **State management:** Redux Toolkit slices plus RTK Query server state.
- **API/service layer:** TheMealDB RTK Query, DummyJSON fetch functions, and a
  local Express service that securely mediates Groq requests.
- **Local persistence:** AsyncStorage for cached app data; Expo SecureStore
  for native DummyJSON authentication tokens.
- **Authentication:** local username/password accounts, DummyJSON for
  assignment authentication, and existing Firebase Email/Password accounts.
  DummyJSON tokens use SecureStore on native and session storage on Web.
- **Cloud data:** Firestore stores only basic account information under
  `users/{uid}` for Firebase-authenticated accounts. Local and DummyJSON
  identities are not represented as authenticated Firestore identities. App
  profiles, preferences and recipe-related data remain local.
- **AI cooking assistant:** Chat transcripts are scoped to the existing
  authenticated storage ID in AsyncStorage. The local backend sends only
  recent user/assistant turns and optional TheMealDB recipe context to Groq;
  personal profile data and auth credentials are not included.

## Project folder structure

```text
App.tsx
app.json
assets/
chat-server/
  server.js
  __tests__/
docs/screenshots/
src/
  app/                     App providers and splash handling
  firebase/                Firebase client and Firestore metadata
  features/
    chatbot/
      components/
      hooks/
      screens/
      services/
      state/
      types/
      utils/
    auth/
      components/
      screens/
      schemas/
      services/
      state/
      types/
    profile/
      components/
      screens/
      services/
      state/
      types/
    recipes/
      components/
      screens/
      services/
      state/
      utils/
  navigation/
  shared/
    components/
    hooks/
    theme/
  store/
```

- `src/app`: Redux provider, theme bootstrap and native splash handling.
- `src/features/auth`: login, registration, validation and authentication.
- `src/features/recipes`: discovery, details, favourites and recipe caching.
- `src/features/profile`: profile editing, photo data and preferences.
- `src/navigation`: typed navigators and route parameter definitions.
- `src/shared`: reusable components, theme, hooks and common messages.
- `src/store`: root store and application, authentication and network slices.
- `assets`: application icons, splash assets and authentication photographs.
- `docs/screenshots`: genuine manual application screenshots.

## Navigation structure

```mermaid
flowchart TD
    ROOT[RootNavigator]
    AUTH[Authentication]
    LOGIN[Login]
    REGISTER[Register]
    MAIN[Main]
    TABS[BottomTabNavigator]
    HOME[Home]
    FAV[Favourites]
    PROFILE[Profile]
    DETAILS[Recipe Details]
    INGREDIENTS[Cook with ingredients]
    PLANNER[Weekly meal planner]
    SHOPPING[Shopping list]
    EDIT[Edit Profile]
    COOK[Cooking Mode modal]

    ROOT -->|No authenticated user| AUTH
    AUTH --> LOGIN
    AUTH --> REGISTER
    ROOT -->|Authenticated user| MAIN
    MAIN --> TABS
    TABS --> HOME
    TABS --> FAV
    TABS --> PROFILE
    MAIN --> DETAILS
    MAIN --> INGREDIENTS
    MAIN --> PLANNER
    MAIN --> SHOPPING
    MAIN --> EDIT
    DETAILS --> COOK
```

The root stack chooses the authentication or main stack after session
restoration. Protected main routes are only mounted when an authenticated user
exists. Route parameters are typed in `src/navigation/types.ts`; recipe details
require `recipeId`, and profile editing requires no parameters.

Cooking Mode is a modal controlled by the Recipe Details screen rather than an
independent React Navigation route. Ingredient search, the meal planner and
the shopping list are typed stack routes available from Home quick actions.

## API integration

### TheMealDB

| Endpoint | Method | Purpose |
|---|---|---|
| `/categories.php` | GET | Load meal categories |
| `/list.php?a=list` | GET | Load cuisine/area choices |
| `/list.php?i=list` | GET | Load ingredient choices |
| `/search.php?s=<term>` | GET | Search recipes by name |
| `/filter.php?c=<category>` | GET | Filter recipes by category |
| `/filter.php?a=<area>` | GET | Filter recipes by cuisine |
| `/filter.php?i=<ingredient>` | GET | Filter recipes by one ingredient |
| `/random.php` | GET | Featured or random recipe |
| `/lookup.php?i=<id>` | GET | Load recipe details by ID |

Requests use Zod response schemas, loading/error states and deduplicated
arrays. Duplicate recipe IDs, categories and cuisine values are normalised
before rendering and caching. Category plus cuisine filters and multiple
ingredient searches intersect results locally by recipe ID; requests for
multiple ingredients are performed sequentially rather than using unsupported
premium API parameters. Unsupported areas and empty results are represented as
empty lists.

### DummyJSON

| Endpoint | Method | Purpose |
|---|---|---|
| `/auth/login` | POST | Verify public sample credentials |
| `/users/add` | POST | Simulated registration request |
| `/auth/me` | GET | Restore and refresh the current user |
| `/auth/refresh` | POST | Refresh authentication tokens |

The optional DummyJSON simulated registration request has a five-second
deadline; local account creation remains the source of truth if that request
times out or is unavailable. Firebase Auth calls are used only for existing
Email/Password accounts. API responses are parsed and validated before they
enter Redux state.

## State management

Redux Toolkit is used to share user, profile, recipe and preference state across
navigators and screens.

| Slice/API state | Responsibility |
|---|---|
| `auth` | User, session status, authentication errors and logout |
| `profile` | Per-user profile data and persistence status |
| `favourites` | Per-user favourites, saving/loading state and timestamps |
| `recentlyViewed` | Per-user recipe history |
| `mealPlanner` | Per-user locally saved weekly meal entries |
| `shoppingList` | Per-user locally saved shopping items and purchase state |
| `recipeSync` | Last recipe-cache synchronisation metadata |
| `theme` | Light/Dark mode and hydration state |
| `network` | Offline/online state |
| `app` | General application state |
| `mealApi` | RTK Query server state and normalised API cache |

Application state is a short-lived or Redux-held UI/state representation,
server state belongs to RTK Query, and persistent storage belongs to
AsyncStorage/SecureStore. Favourites, profiles, meal plans and shopping lists
are scoped by the current account's stable storage ID. Recipe of the day is
cached locally by calendar date. Firestore is used only for basic Firebase
account information; it is not the source of truth for recipe or preference
data.

## Authentication and security

- Username logins use the existing DummyJSON/local account flow; email logins
  support existing Firebase Email/Password accounts. A matching local account
  is checked first; a bad local password fails locally instead of being sent
  to another provider.
- New username/password registrations are saved locally with salted
  PBKDF2-SHA256 password hashes. DummyJSON `/users/add` is a registration
  simulation and receives profile fields only, never the local password.
- Firebase Email/Password authentication remains available for existing
  accounts. Firestore synchronization is best-effort and limited to basic
  metadata for Firebase-authenticated users. Local and DummyJSON identities do
  not authorize Firestore writes.
- Native Firebase sessions use in-memory persistence. Web Firebase sessions
  use browser `sessionStorage` persistence.
- DummyJSON access/refresh tokens use Expo SecureStore on native and browser
  session storage on Web. Auth tokens are not stored in AsyncStorage or MMKV.
- Passwords, password hashes, salts, authentication tokens, preferences and
  recipe information are never saved in Firestore.
- Firestore rules restrict account documents to the matching authenticated
  Firebase UID and validate their allowed fields. Review and publish
  [firestore.rules](firestore.rules) manually; the application does not deploy
  rules.
- Firebase local data uses `firebase:{uid}` keys. Local and DummyJSON users
  retain their previous numeric IDs; reads also recognize the former
  provider-prefixed keys without deleting existing data.
- Full security and persistence details are in
  [AUTHENTICATION_SECURITY.md](AUTHENTICATION_SECURITY.md).

## Crave AI cooking assistant

The Crave AI screen is available from the Home card and the **Ask Crave AI**
action in Recipe Details. Its system prompt focuses on cooking and food
questions, labels generated recipes as AI suggestions rather than verified
TheMealDB results, and avoids medical or allergen-safety guarantees. The app
passes no account name, email, password, token or profile to the backend.
When opened from a recipe, it passes only that recipe's available name,
category, ingredients and a bounded portion of its instructions.

Only the local Node server reads `GROQ_API_KEY`; the React Native/Web client
uses only `EXPO_PUBLIC_CHAT_API_URL`. Groq model selection is server-side via
`GROQ_MODEL` (default `openai/gpt-oss-20b`). Conversation context is limited
to the latest ten turns, user input is limited to 1,000 characters, and
responses are capped at 650 completion tokens. Chat history stays in
AsyncStorage, keyed by the authenticated user's existing storage identity,
and is never written to Firestore. Logout clears the active in-memory Redux
conversation but retains that account's local history; users may clear it
from the chatbot with confirmation.

The Express backend is deliberately development-only. It checks private
source IPs, applies restricted browser CORS, JSON size and schema validation,
rate and concurrency limits, and upstream/client timeouts. Its private-LAN
HTTP connection is not encrypted or authenticated, so use only a trusted
network and never expose or port-forward it. See **Crave AI local backend**
above for exact PowerShell setup and Groq free-quota notes.

## Offline-first implementation

```mermaid
flowchart TD
    START[Screen requests recipe data]
    ONLINE{Network available?}
    FETCH[Fetch from TheMealDB]
    VALID{Response valid and non-empty?}
    SAVE[Schema validate and deduplicate]
    CACHE[Write AsyncStorage cache]
    DISPLAY[Display online data]
    FAILED[Network or server failure]
    READ[Read matching cache entry]
    CACHED{Cache entry exists?}
    OFFLINE[Display cached data]
    ERROR[Display network error]
    RECONNECT[NetInfo detects reconnection]
    INVALIDATE[Invalidate RTK meal/category tags]
    REFRESH[Refetch and replace current cache entries]

    START --> ONLINE
    ONLINE -->|Yes| FETCH
    FETCH --> VALID
    VALID -->|Yes| SAVE --> CACHE --> DISPLAY
    VALID -->|No| FAILED
    ONLINE -->|No| READ
    FAILED --> READ
    READ --> CACHED
    CACHED -->|Yes| OFFLINE
    CACHED -->|No| ERROR
    RECONNECT --> INVALIDATE --> REFRESH
```

Recipe responses are schema validated, deduplicated and cached in
AsyncStorage. Cached entries remain visible if a fetch fails or the network
state is offline. Cache refreshes do not replace existing data with empty API
responses.

NetInfo updates Redux network state. When the app transitions from offline to
online, it invalidates RTK Query meal and category tags so active queries
refresh automatically.

The cache stores 60 most recently used entries. Favourites, profiles,
recently viewed recipes, ingredient checklists, meal plans and shopping lists
are separately persisted. The daily recipe remains available offline after it
has been saved. Ingredient filters and cuisine results use the existing
per-query recipe cache. Cooking Mode can continue working offline if the recipe
data and instructions were previously loaded.

Offline images are not explicitly downloaded or pre-managed by the app. React
Native image networking/platform caches may retain previously loaded images,
but this is best-effort. Unseen images require internet access.

Expo Go also requires the JavaScript development bundle to be delivered over
Metro; a true offline cold start cannot be guaranteed before Expo Go has loaded
the application.

### Testing offline behaviour

1. Open CraveApp on an emulator or physical device with internet access.
2. Browse several recipe categories and open several recipe details.
3. Save at least one recipe as a favourite.
4. Enable airplane mode or disable Wi-Fi/mobile data.
5. Confirm the offline banner appears and cached lists/details remain usable.
6. Check that favourites, ingredient progress, meal plans and shopping items
   remain available.
7. Restore connectivity.
8. Confirm RTK Query refreshes and cached data is updated.

## Persistent Dark Mode

The `theme` Redux slice loads the saved appearance preference during app
bootstrap. Theme preference is persisted in local storage and restored before
the application becomes visible. The profile switch dispatches `setThemeMode`,
and shared components consume centralised theme tokens for:

- Colours.
- Typography.
- Spacing and borders.
- React Navigation.
- StatusBar and Android system navigation.
- Cards, controls and loading states.

### Demonstration

1. Open the **Profile** tab.
2. Change the appearance switch from Light to Dark.
3. Navigate between the tabs and open recipe details.
4. Close and reopen the app.
5. Confirm the Dark Mode preference is restored.

## Key technical decisions

> **Drafts for personal review:** these explanations are suggested drafts based
> on the inspected source code. Rewrite them in your own words before
> submission.

### 1. Redux Toolkit

The app has several features that need to share state, including authentication,
favourites, profiles and network status. Redux Toolkit provides typed,
predictable slices and async thunks in one store. RTK Query also provides
loading/error/server caching support. The trade-off is additional state
boilerplate compared with React-only state.

### 2. SecureStore and AsyncStorage

Native access and refresh tokens can be stored in Expo SecureStore, while
non-sensitive application data can use AsyncStorage. This separates sensitive
session records from profiles, favourites and cached API responses. Browser
storage remains an explicit limitation because the web platform cannot provide
SecureStore.

### 3. Offline-first caching

Recipe discovery depends on a public internet API. AsyncStorage caching,
network-state monitoring and cache fallback allow previously loaded recipes to
remain usable when connectivity is lost. The trade-off is that unseen recipes
and uncached images require internet access.

### 4. Feature-based structure

Code is grouped by auth, recipes and profile instead of only by technical file
type. This keeps screens, services, state and tests close together and reduces
cross-feature confusion. A small app could use fewer directories, but the
structure is useful as the implementation grows.

### 5. Centralised theme tokens

Centralised colours, typography and spacing help the same visual appearance
across screens and avoid repeated hard-coded values. Redux and persistent
storage then control whether those tokens use light or dark values. The
trade-off is that every new component must use the shared theme API.

## Testing and code quality

### Latest actual results

- `npx tsc --noEmit`: **passed**.
- `npx expo lint`: **passed**.
- `npx jest --runInBand`: **39 suites and 229 tests passed**.
- `npx expo install --check`: **passed**, dependencies are compatible.
- `npx expo-doctor`: **20 of 20 checks passed**.
- `npx expo export --platform android`: **passed**.
- `npx expo export --platform web`: **passed**.
- Android and Web exports emitted the existing non-blocking
  `@noble/hashes/crypto.js` package-exports warning. No compatible dependency
  change was validated, so the hashing dependency was not upgraded or patched.
- The local backend was started successfully with `npm run chat:server`,
  answered a live cooking request using `openai/gpt-oss-20b`, and was reachable
  at both localhost and `192.168.1.170:3001`.
- Expo Go Metro was started with `npx expo start --go --lan -c` and returned
  HTTP 200 from `/status`.
- The actual Groq key was absent from both exported Android and Web bundles;
  `.env.example` contains only a placeholder.
- `git diff --check`: **passed**.
- `npx expo start --go --lan -c`: Metro returned HTTP 200 from its local
  `/status` endpoint. A physical-device authentication test was not performed.

Physical-device and emulator behaviour still requires manual verification.

### Test coverage

Jest suites cover:

- Authentication schemas/actions, Firebase account storage and registration
  recovery.
- Chat API request/response validation, timeout/cancellation, offline request
  gating, per-user history isolation, conversation reducer behaviour and
  backend input/rate/concurrency/security handling.
- DummyJSON login, registration, session restoration and refresh.
- Native and web authentication storage.
- Legacy local-account credential compatibility and session restoration.
- Profile types, storage and state.
- Favourites storage, migration, persistence and state.
- Recently viewed recipe state.
- Recipe API integration and offline fallback.
- Cuisine and ingredient filtering, duplicate/empty API data and result
  intersections.
- Daily recipe persistence and offline fallback.
- Meal planner add, replace, remove and account isolation.
- Shopping list add, duplicate handling, measurements, purchase state, delete
  and account isolation.
- Recipe cache and cache synchronisation storage.
- Ingredient checklist persistence.
- Duplicate category/cuisine and recipe normalisation.
- Recipe detail/instruction parsing.
- Cooking progress and timer behaviour.
- Light/Dark theme state and persistence.
- General application and network state.

### Run validation

```powershell
npx tsc --noEmit
npx expo lint
npx jest --runInBand
npx expo install --check
npx expo-doctor
npx expo export --platform android
npx expo export --platform web
git diff --check
```

## Known limitations

- DummyJSON `/users/add` simulates registration and does not create a remotely
  reusable account.
- Crave AI requires a running local backend and network access. The Groq
  model, free quotas, rate limits and availability are controlled by Groq and
  may change; AI answers are generated suggestions, not verified recipes or
  medical/allergen advice.
- Firebase sessions on native end when the app process ends and require
  signing in again.
- Local and DummyJSON accounts cannot securely synchronize account metadata to
  Firestore without an additional trusted identity bridge. That bridge is not
  included; the app remains on Firebase Spark.
- A recipe, category or detail not already cached requires internet access.
- Offline images are best-effort and are not guaranteed to remain available.
- Web authentication uses browser storage rather than native SecureStore.
- The Cooking Mode countdown is in-app and does not install background
  push/local notifications.
- Automated checks do not prove physical Android or iOS behaviour.
- Expo Go may depend on Metro connectivity for a cold JavaScript bundle launch.

## Demonstration video

**Video link:** `[Add the narrated demonstration video link here]`

The final demonstration must not exceed three minutes.

## Android APK

**APK download:** `[Pending — build and upload a verified Android release]`

Only add a download link after an actual APK/AAB release exists and has been
tested.

## Credits and acknowledgements

- [TheMealDB](https://www.themealdb.com/) for public recipe data.
- [DummyJSON](https://dummyjson.com/) for sample authentication endpoints.
- [Expo](https://expo.dev/) and [React Native](https://reactnative.dev/) for
  application tooling and runtime.
- The open-source libraries listed in [package.json](package.json).
- Authentication food photographs are bundled locally in
  `assets/auth/` and were sourced from the Unsplash image IDs recorded below:
  - `login-food.jpg`: Unsplash photo
    [1512621776951-a57141f2eefd](https://unsplash.com/photos/1512621776951-a57141f2eefd)
  - `register-food.jpg`: Unsplash photo
    [1473093295043-cdd812d0e601](https://unsplash.com/photos/1473093295043-cdd812d0e601)
  - Both are used under the [Unsplash License](https://unsplash.com/license).
- Expo-generated icon, splash and adaptive icon assets are located in
  `assets/`. Their individual commercial/licensing provenance was not recorded
  in the repository and should be confirmed before distribution.
