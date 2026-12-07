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
- Native Expo SecureStore session storage.
- Automatic authentication-session restoration.
- Local device account registration with duplicate username/email checks.
- Logout with confirmation.

### Recipe discovery

- Time-of-day personalised greeting.
- Featured and random recipe discovery.
- Debounced recipe text search.
- Category and cuisine filtering.
- Recently viewed recipes.
- Pull-to-refresh and back-to-top navigation.
- Responsive one, two or three-column recipe layouts.

### Recipe details

- Recipe image and metadata.
- Ingredient and measurement parsing.
- Persistent per-user ingredient checklists.
- Step-by-step preparation instructions.
- Full-screen Cooking Mode.
- Step navigation and progress indicators.
- Cooking countdowns when an instruction contains supported time durations.
- YouTube tutorial opening with YouTube URL validation.
- Share, copy-link and favourite actions.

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

- Cached categories, cuisines, search results, lists and recipe details.
- Bounded cache containing the 60 most recently used recipe entries.
- Offline favourites and recently viewed recipes.
- Cached ingredient checklists and profiles.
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
| Expo | ~58.1.0 | Cross-platform build and runtime tooling |
| React Native | 0.88.1 | Native mobile UI framework |
| React / React DOM | 19.3.0 | Component rendering and web support |
| TypeScript | ~6.0.3 | Static typing |
| React Navigation | 7.5.2 / 7.22.0 | Native stacks and bottom tabs |
| Redux Toolkit | ^2.15.0 | Application state and async actions |
| React Redux | ^9.3.1 | Typed Redux integration |
| RTK Query | included in Redux Toolkit | Meal API server state and caching |
| React Hook Form | ^7.92.0 | Controlled forms |
| Zod | ^4.6.7 | Schema and form validation |
| Expo SecureStore | ~58.0.3 | Native authentication token storage |
| AsyncStorage | 2.2.0 | Non-sensitive local persistence |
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

For a LAN-only physical-device launch:

```powershell
npx expo start --go --lan
```

For web:

```powershell
npx expo start --web
```

For Android:

```powershell
npx expo start --android
```

The phone and development computer must be able to reach one another.
Development tunnels may help on restricted networks. No required environment
variables are currently defined or read by the source code.

## Sample login credentials

Use this public DummyJSON test account:

- Username: `emilys`
- Password: `emilyspass`

Registration has two parts:

1. A local account is validated and saved on the current device with a
   PBKDF2-SHA256 salted password hash.
2. The app also sends `POST https://dummyjson.com/users/add`; DummyJSON uses
   this as a simulated registration endpoint.

DummyJSON does not persist newly registered accounts for later login. Locally
registered accounts are device-specific and cannot be used on another device
or after local app data is cleared.

The local account is saved before the optional simulated request. If
DummyJSON is unreachable or times out, the success screen explains that the
account is available locally and can still be used to sign in.

## Application architecture

```mermaid
flowchart LR
    UI[Screens and reusable components]
    NAV[Typed React Navigation]
    Redux[Redux Toolkit store]
    RTK[RTK Query mealApi]
    MEAL[TheMealDB]
    DUMMY[DummyJSON]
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
```

- **Presentation layer:** feature screens and shared components.
- **Navigation layer:** typed React Navigation root, auth, stack and tab
  navigators.
- **State management:** Redux Toolkit slices plus RTK Query server state.
- **API/service layer:** TheMealDB RTK Query and DummyJSON fetch functions.
- **Local persistence:** AsyncStorage for app data and Expo SecureStore for
  native authentication tokens.
- **Authentication:** DummyJSON for sample login, local registration storage,
  validation and session restoration.

## Project folder structure

```text
App.tsx
app.json
assets/
docs/screenshots/
src/
  app/                     App providers and splash handling
  features/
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
    MAIN --> EDIT
    DETAILS --> COOK
```

The root stack chooses the authentication or main stack after session
restoration. Protected main routes are only mounted when an authenticated user
exists. Route parameters are typed in `src/navigation/types.ts`; recipe details
require `recipeId`, and profile editing requires no parameters.

Cooking Mode is a modal controlled by the Recipe Details screen rather than an
independent React Navigation route.

## API integration

### TheMealDB

| Endpoint | Method | Purpose |
|---|---|---|
| `/categories.php` | GET | Load meal categories |
| `/list.php?a=list` | GET | Load cuisine/area choices |
| `/search.php?s=<term>` | GET | Search recipes by name |
| `/filter.php?c=<category>` | GET | Filter recipes by category |
| `/filter.php?a=<area>` | GET | Filter recipes by cuisine |
| `/random.php` | GET | Featured or random recipe |
| `/lookup.php?i=<id>` | GET | Load recipe details by ID |

Requests use Zod response schemas, loading/error states and deduplicated
arrays. Duplicate recipe IDs, categories and cuisine values are normalised
before rendering and caching.

### DummyJSON

| Endpoint | Method | Purpose |
|---|---|---|
| `/auth/login` | POST | Verify public sample credentials |
| `/users/add` | POST | Simulated registration request |
| `/auth/me` | GET | Restore and refresh the current user |
| `/auth/refresh` | POST | Refresh authentication tokens |

The simulated registration request has a five-second deadline; the request is
aborted and the application also settles its timeout independently. Other
authentication requests have a 15-second deadline. Responses are parsed and
validated before they enter Redux state.

## State management

Redux Toolkit is used to share user, profile, recipe and preference state across
navigators and screens.

| Slice/API state | Responsibility |
|---|---|
| `auth` | User, session status, authentication errors and logout |
| `profile` | Per-user profile data and persistence status |
| `favourites` | Per-user favourites, saving/loading state and timestamps |
| `recentlyViewed` | Per-user recipe history |
| `recipeSync` | Last recipe-cache synchronisation metadata |
| `theme` | Light/Dark mode and hydration state |
| `network` | Offline/online state |
| `app` | General application state |
| `mealApi` | RTK Query server state and normalised API cache |

Application state is a short-lived or Redux-held UI/state representation,
server state belongs to RTK Query, and persistent storage belongs to
AsyncStorage/SecureStore. Favourites are loaded and toggled per user ID, keeping
saved recipes separated between accounts.

## Authentication and security

- DummyJSON `/auth/login` validates the public sample account.
- Registration also creates a local account with a random 16-byte salt and
  600,000-iteration PBKDF2-SHA256 password hash.
- Password records are stored in AsyncStorage; plaintext passwords are not saved.
- Native authentication access/refresh tokens are stored in Expo SecureStore.
- On session restoration, the app validates `/auth/me` and attempts token refresh
  when needed.
- Logout removes saved authentication records.
- Per-user favourites, profiles, recent history and checklists use the user ID
  as a storage scope.

On web, Expo SecureStore is unavailable, so authentication tokens use browser
`sessionStorage` and local session IDs use `localStorage`. Browser storage is
readable by JavaScript and is not equivalent to native Keychain/Keystore
security. It must not be described as production-grade authentication.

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
recently viewed recipes and ingredient checklists are separately persisted.
Cooking Mode can continue working offline if the recipe data and instructions
were previously loaded.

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
6. Check that favourites and ingredient progress remain available.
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

Run at:

- `npx tsc --noEmit`: **passed**, exit code 0.
- `npx expo lint`: **passed**, exit code 0.
- `npx jest --runInBand`: **25 suites passed, 134 tests passed**.
- `npx expo install --check`: **failed compatibility check**; Expo reports
  `@expo/metro-runtime` should be `~58.0.18` instead of `58.0.17`, and Expo
  should be `~58.1.1` instead of `58.1.0`.
- `npx expo-doctor`: **19 of 20 checks passed**; only the same two package patch
  version mismatches failed.

No successful physical-device, emulator or Android Studio export result is
claimed. The Expo compatibility mismatches should be resolved or documented
before submission.

### Test coverage

The 24 Jest suites cover:

- Authentication schemas and actions.
- DummyJSON login, registration, session restoration and refresh.
- Native and web authentication storage.
- Local PBKDF2 account registration and login.
- Profile types, storage and state.
- Favourites storage, migration, persistence and state.
- Recently viewed recipe state.
- Recipe API integration and offline fallback.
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
```

## Known limitations

- DummyJSON `/users/add` simulates registration and does not create a remotely
  reusable account.
- Local registration accounts are device-specific.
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
