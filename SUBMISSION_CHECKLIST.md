# CraveApp Submission Checklist

## Assignment evidence

- [x] DummyJSON sample authentication, registration validation and local account
  handling are implemented.
- [x] Native DummyJSON tokens use Expo SecureStore; auth navigation is separate
  and navigation parameters are typed.
- [x] Home, Recipe Details and Favourites screens are present.
- [x] TheMealDB integration, loading/error/retry/empty states, Redux Toolkit and
  persistent favourites are implemented.
- [x] Offline banner, bounded recipe cache and reconnection refresh are
  implemented.
- [x] Shared theme tokens, Feather icons, responsive layouts and persistent
  Dark Mode are implemented.
- [x] TypeScript, feature-based structure and automated tests are present.
- [x] Cuisine discovery, ingredient search, daily recipes, Cooking Mode,
  ingredient checklists, meal planning, shopping list, profile management and
  the Groq chatbot are represented in the implementation.

## Required screenshots

- [x] Login — `docs/screenshots/login.jpeg`
- [x] Home — `docs/screenshots/recipe-discovery.jpeg`
- [x] Recipe Details — `docs/screenshots/recipe-details.jpeg`
- [x] Favourites — `docs/screenshots/favourites.jpeg`
- [x] Offline mode — `docs/screenshots/offline-mode.jpeg`

All five paths were checked and exist. Additional screenshots are included in
`docs/screenshots/`; no unrequested registration-success, edit-profile or
active-timer screenshot is treated as a submission blocker.

## Automated validation

Validated on 2026-12-12:

- [x] `npx tsc --noEmit`
- [x] `npx expo lint`
- [x] `npx jest --runInBand` — 39 suites and 229 tests passed.
- [x] `npx expo install --check`
- [x] `npx expo-doctor` — 20/20 checks passed.
- [x] `npx expo export --platform android`
- [x] `npx expo export --platform web`
- [x] `git diff --check`

Both exports completed with a non-blocking `@noble/hashes/crypto.js` package
exports warning; Metro fell back to file-based resolution.

The compatible dependency security update removed the critical `cross-spawn`
advisory. `npm audit` still reports 22 moderate advisories in transitive
Expo/Jest-related dependencies; the suggested full remediation requires
breaking changes and was not applied.

## Security review

- [x] `.env` and `.env.local` are ignored and not tracked.
- [x] `node_modules`, `.expo` and `dist` are ignored.
- [x] The critical transitive Windows `cross-spawn` advisory was patched
  without force-upgrading the Expo/Jest stack.
- [x] No high-confidence secret patterns were found in tracked files or the
  last 30 commits; no outgoing commits are ahead of `origin/main`.
- [x] Native auth token storage uses Expo SecureStore rather than AsyncStorage.
- [x] `firestore.rules` restricts account access to the matching authenticated
  UID and validates allowed account fields.
- [ ] Confirm/publish Firestore rules in the Firebase project; remote deployment
  was not verified during this audit.

## Author confirmation before submission

- [ ] Complete the first-person contribution and genuine AI-correction example
  in `AI_USAGE.md`; repository evidence cannot establish personal authorship or
  what an AI tool originally suggested.
- [ ] Confirm the AI tools listed in `AI_USAGE.md` match the tools actually
  used.
- [x] The author reports the demonstration video has been recorded.
- [ ] Add a shareable video link if required. The recording's contents and
  duration were not inspected during this audit.
- [ ] Perform any required physical-device/emulator checks; this audit ran
  automated tests and exports, not a manual device session.
- [x] APK generation is optional and deployment is not required.
